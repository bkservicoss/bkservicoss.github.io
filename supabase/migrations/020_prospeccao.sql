-- 020: prospecção ativa B2B (Vendas → Prospecção) e o FuncionArIo Prospector B2B.
-- Regras no Claude Doc "Playbook de prospecção · BK". Só dados da empresa: nunca CPF, sócios ou endereço residencial.

create table if not exists equipe.prospects (
  id bigint generated always as identity primary key,
  modulo text not null default 'bk' check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  cnpj text check (cnpj ~ '^[0-9]{14}$'),
  nome text not null check (char_length(nome) between 2 and 160),
  razao_social text check (char_length(razao_social) <= 160),
  segmento text check (char_length(segmento) <= 120),
  cnae text check (char_length(cnae) <= 160),
  porte text check (porte in ('MEI', 'ME', 'EPP', 'Demais')),
  abertura date,
  inauguracao date,
  cidade text check (char_length(cidade) <= 80),
  uf text not null default 'ES' check (char_length(uf) = 2),
  bairro text check (char_length(bairro) <= 80),
  telefone text check (char_length(telefone) <= 30),
  email text check (char_length(email) <= 200),
  site text check (site is null or site ~* '^https?://'),
  instagram text check (char_length(instagram) <= 200),
  tem_site boolean,
  tem_google boolean,
  tem_instagram boolean,
  fonte text not null default 'manual' check (fonte in ('cnpj_recente', 'inauguracao', 'busca', 'indicacao', 'manual')),
  fonte_url text check (fonte_url is null or fonte_url ~* '^https?://'),
  pontuacao int not null default 0 check (pontuacao between 0 and 100),
  motivos text check (char_length(motivos) <= 1000),
  servico_sugerido text check (char_length(servico_sugerido) <= 200),
  abordagem jsonb not null default '{}'::jsonb,
  -- Curadoria feita pelos FuncionArIos (resumo, mercado, presença digital, dores, serviço, roteiro de contato, objeções, fontes).
  dossie jsonb not null default '{}'::jsonb,
  status text not null default 'novo' check (status in ('novo', 'abordado', 'respondeu', 'convertido', 'descartado', 'nao_contatar')),
  canal text check (canal in ('whatsapp', 'instagram', 'email', 'telefone', 'presencial')),
  abordado_em timestamptz,
  tentativas int not null default 0 check (tentativas between 0 and 10),
  proximo_contato date,
  respondeu_em timestamptz,
  motivo_descarte text check (char_length(motivo_descarte) <= 300),
  observacoes text check (char_length(observacoes) <= 2000),
  historico jsonb not null default '[]'::jsonb,
  cliente_id bigint references equipe.clientes(id) on delete set null,
  tarefa_id uuid references equipe.ia_tarefas(id) on delete set null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists prospects_cnpj_unico on equipe.prospects (cnpj) where cnpj is not null;
create unique index if not exists prospects_nome_cidade_unico on equipe.prospects (lower(nome), lower(coalesce(cidade, ''))) where cnpj is null;
create index if not exists prospects_status on equipe.prospects (status, pontuacao desc);

alter table equipe.prospects enable row level security;
drop policy if exists prospects_vendas on equipe.prospects;
create policy prospects_vendas on equipe.prospects for all to authenticated
  using (equipe.pode('vendas', modulo)) with check (equipe.pode('vendas', modulo));
grant select, insert, update, delete on equipe.prospects to authenticated;

create or replace function equipe.prospects_tocar() returns trigger language plpgsql set search_path = equipe, public as $$
begin
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists prospects_tocar on equipe.prospects;
create trigger prospects_tocar before update on equipe.prospects for each row execute function equipe.prospects_tocar();
revoke execute on function equipe.prospects_tocar() from public, anon, authenticated;

-- Prospect que respondeu com interesse vira orçamentário (clientes, status lead, origem Prospecção ativa).
create or replace function equipe.prospect_converter(p_id bigint) returns bigint
language plpgsql security definer set search_path = equipe, public as $$
declare p equipe.prospects; v_cliente bigint;
begin
  select * into p from equipe.prospects where id = p_id;
  if p.id is null then raise exception 'Prospect não encontrado.'; end if;
  if not equipe.pode('vendas', p.modulo) then raise exception 'Sem permissão.'; end if;
  if p.cliente_id is not null then return p.cliente_id; end if;
  if p.status = 'nao_contatar' then raise exception 'Esta empresa pediu para não ser contatada.'; end if;
  select id into v_cliente from equipe.clientes where p.cnpj is not null and regexp_replace(coalesce(documento, ''), '\D', '', 'g') = p.cnpj limit 1;
  if v_cliente is null then
    insert into equipe.clientes (modulo, tipo, nome, empresa, razao_social, documento, email, telefone, cidade, uf, bairro, segmento, origem, status, momento, observacoes, criado_por)
    values (p.modulo, 'PJ', p.nome, p.nome, p.razao_social, p.cnpj, p.email, p.telefone, p.cidade, p.uf, p.bairro, p.segmento, 'Prospecção ativa', 'lead',
            case when p.abertura is not null then 'Empresa aberta em ' || to_char(p.abertura, 'DD/MM/YYYY') end,
            concat_ws(E'\n', 'Veio da prospecção ativa (pontuação ' || p.pontuacao || ').', p.motivos, case when p.servico_sugerido is not null then 'Serviço sugerido: ' || p.servico_sugerido end),
            auth.uid())
    returning id into v_cliente;
  end if;
  update equipe.prospects set status = 'convertido', cliente_id = v_cliente,
    historico = historico || jsonb_build_object('quando', now(), 'evento', 'virou orçamentário', 'por', auth.uid())
  where id = p_id;
  return v_cliente;
end $$;
revoke execute on function equipe.prospect_converter(bigint) from public, anon;
grant execute on function equipe.prospect_converter(bigint) to authenticated;

-- A equipe faz o contato e relata o resultado; o relato atualiza a base na hora e vai para o Prospector refinar o dossiê.
create or replace function equipe.prospect_relatar(p_id bigint, p_canal text, p_resultado text, p_relato text default null, p_retorno date default null)
returns jsonb language plpgsql security definer set search_path = equipe, public as $$
declare p equipe.prospects; v_cliente bigint; v_tarefa uuid; v_status text; v_prox date;
begin
  select * into p from equipe.prospects where id = p_id for update;
  if p.id is null then raise exception 'Empresa não encontrada.'; end if;
  if not equipe.pode('vendas', p.modulo) then raise exception 'Sem permissão.'; end if;
  if p_canal not in ('whatsapp', 'instagram', 'email', 'telefone', 'presencial') then raise exception 'Canal inválido.'; end if;
  if p_resultado not in ('nao_atendeu', 'retornar', 'interessado', 'reuniao', 'sem_interesse', 'nao_contatar') then raise exception 'Resultado inválido.'; end if;
  v_status := case p_resultado when 'nao_atendeu' then 'abordado' when 'retornar' then 'abordado' when 'sem_interesse' then 'descartado' when 'nao_contatar' then 'nao_contatar' else 'respondeu' end;
  v_prox := case p_resultado
    when 'nao_atendeu' then coalesce(p_retorno, case when p.tentativas >= 2 then null else current_date + 3 end)
    when 'retornar' then coalesce(p_retorno, current_date + 7)
    when 'reuniao' then p_retorno
    else null end;
  update equipe.prospects set
    status = v_status, canal = p_canal, abordado_em = coalesce(abordado_em, now()),
    tentativas = least(10, tentativas + 1), proximo_contato = v_prox,
    respondeu_em = case when v_status = 'respondeu' then now() else respondeu_em end,
    motivo_descarte = case when p_resultado in ('sem_interesse', 'nao_contatar') then left(coalesce(nullif(trim(p_relato), ''), motivo_descarte), 300) else motivo_descarte end,
    historico = historico || jsonb_build_object('quando', now(), 'evento', 'relato', 'canal', p_canal, 'resultado', p_resultado, 'texto', left(coalesce(trim(p_relato), ''), 2000), 'retorno', p_retorno, 'por', auth.uid())
  where id = p_id;
  -- Interesse ou reunião marcada: vira orçamentário e, se houver data, tarefa no CRM.
  if p_resultado in ('interessado', 'reuniao') then
    v_cliente := equipe.prospect_converter(p_id);
    update equipe.prospects set status = 'convertido', proximo_contato = v_prox where id = p_id;
    insert into equipe.interacoes (cliente_id, modulo, tipo, descricao, autor)
    values (v_cliente, p.modulo, case p_canal when 'telefone' then 'ligacao' when 'presencial' then 'visita' when 'instagram' then 'nota' else p_canal end,
            left(concat_ws(' ', 'Prospecção ativa:', case p_resultado when 'reuniao' then 'reunião marcada.' else 'demonstrou interesse.' end, nullif(trim(p_relato), '')), 1000), auth.uid());
    if p_retorno is not null then
      insert into equipe.tarefas (modulo, cliente_id, titulo, tipo, vence_em, responsavel, criado_por)
      values (p.modulo, v_cliente, left(case p_resultado when 'reuniao' then 'Reunião com ' else 'Retomar contato com ' end || p.nome, 200),
              case p_resultado when 'reuniao' then 'reuniao' else 'tarefa' end, p_retorno, auth.uid(), auth.uid());
    end if;
  end if;
  -- O Prospector lê o relato, atualiza o dossiê e sugere o próximo passo.
  if p_resultado <> 'nao_contatar' then
    insert into equipe.ia_tarefas (funcionario_id, titulo, pedido, prioridade, criado_por, cliente_id, dados, historico)
    values ('prospector', left('Relato · ' || p.nome, 140),
      left(concat_ws(E'\n', 'Empresa: ' || p.nome || coalesce(' (CNPJ ' || p.cnpj || ')', ''), 'Prospect nº ' || p.id,
        'Canal: ' || p_canal, 'Resultado: ' || p_resultado, case when p_retorno is not null then 'Retorno combinado: ' || to_char(p_retorno, 'DD/MM/YYYY') end,
        'Relato da equipe: ' || coalesce(nullif(trim(p_relato), ''), '(sem texto)'),
        'Preciso de: atualizar o dossiê desta empresa com o que o relato trouxe (equipe.prospects.dossie: aprendizados, objeções ouvidas e o campo proximo_passo com a próxima abordagem sugerida), seguindo o Playbook de prospecção. Não enviar nada à empresa.'), 8000),
      case when p_resultado in ('interessado', 'reuniao') then 'urgente' else 'normal' end, auth.uid(), v_cliente,
      jsonb_build_object('prospect_id', p.id),
      jsonb_build_array(jsonb_build_object('quando', now(), 'evento', 'delegada', 'por', auth.uid())))
    returning id into v_tarefa;
  end if;
  return jsonb_build_object('status', (select status from equipe.prospects where id = p_id), 'cliente_id', v_cliente, 'tarefa_id', v_tarefa, 'proximo_contato', v_prox);
end $$;
revoke execute on function equipe.prospect_relatar(bigint, text, text, text, date) from public, anon;
grant execute on function equipe.prospect_relatar(bigint, text, text, text, date) to authenticated;

-- O FuncionArIo que busca e qualifica empresas novas.
insert into equipe.ia_funcionarios (id, nome, cargo, setor, andar, cor, bio, fluxo, ordem, ativo, modelo_pedido, modelo_padrao)
values ('prospector', 'Gustavo Ramos', 'Prospector B2B', 'comercial', 1, '#A85400',
  'Busca empresas recém-abertas e inaugurações na região, confere a presença digital, pontua e monta o dossiê de cada empresa: mercado, presença digital, dores, serviço indicado e roteiro de contato. Depois processa os relatos da equipe.',
  'Prospecção ativa', 14, true,
  E'Região*: [+ Serra / Vitória / Vila Velha / Cariacica / Viana / Guarapari / Fundão]\nSegmentos: [+ alimentação / beleza e estética / saúde / pet / academias / educação / imobiliárias / moda / automotivo / construção]\nAbertas há: [até 3 meses / até 6 meses / até 12 meses]\nQuantidade: [nº de empresas]\nPerfil: [+ sem site / sem Google / Instagram parado / inauguração anunciada]\nObservações: [algo específico para esta busca]\nPreciso de: lista qualificada gravada em Vendas → Prospecção, com pontuação, contato da empresa e dossiê completo (resumo, análise de mercado, presença digital, dores prováveis, serviço indicado, roteiro de contato, perguntas, objeções com respostas e fontes), seguindo o Playbook de prospecção.',
  E'Região*: [+ Serra / Vitória / Vila Velha / Cariacica / Viana / Guarapari / Fundão]\nSegmentos: [+ alimentação / beleza e estética / saúde / pet / academias / educação / imobiliárias / moda / automotivo / construção]\nAbertas há: [até 3 meses / até 6 meses / até 12 meses]\nQuantidade: [nº de empresas]\nPerfil: [+ sem site / sem Google / Instagram parado / inauguração anunciada]\nObservações: [algo específico para esta busca]\nPreciso de: lista qualificada gravada em Vendas → Prospecção, com pontuação, contato da empresa e dossiê completo (resumo, análise de mercado, presença digital, dores prováveis, serviço indicado, roteiro de contato, perguntas, objeções com respostas e fontes), seguindo o Playbook de prospecção.')
on conflict (id) do update set nome = excluded.nome, cargo = excluded.cargo, bio = excluded.bio, fluxo = excluded.fluxo, modelo_padrao = excluded.modelo_padrao;

-- Anúncios pagos: o FuncionArIo que planeja campanhas (nada é publicado nem pago sem aprovação).
insert into equipe.ia_funcionarios (id, nome, cargo, setor, andar, cor, bio, fluxo, ordem, ativo, modelo_pedido, modelo_padrao)
values ('anuncios', 'Eduardo Prates', 'Gestor de tráfego', 'conteudo', 2, '#23415E',
  'Planeja campanhas pagas no Instagram, no Facebook e no Google: público, verba por dia, textos dos anúncios, palavras-chave e como medir. A equipe sobe e aprova.',
  'Anúncios pagos', 24, true,
  E'Marca*: [BK ou nome do cliente]\nObjetivo: [mensagens no WhatsApp / pedidos de orçamento / visitas ao site / seguidores]\nRede: [+ Instagram e Facebook / Google Pesquisa / Google Maps / YouTube]\nPúblico: [cidade, bairros, idade, interesses]\nVerba total: [valor em reais]\nPeríodo: [datas de início e fim]\nPeça: [post que já existe ou criar nova]\nPreciso de: plano da campanha com público, verba por dia, três versões de texto, palavras-chave (no Google) e como medir o resultado. Nada é publicado nem pago sem aprovação.',
  E'Marca*: [BK ou nome do cliente]\nObjetivo: [mensagens no WhatsApp / pedidos de orçamento / visitas ao site / seguidores]\nRede: [+ Instagram e Facebook / Google Pesquisa / Google Maps / YouTube]\nPúblico: [cidade, bairros, idade, interesses]\nVerba total: [valor em reais]\nPeríodo: [datas de início e fim]\nPeça: [post que já existe ou criar nova]\nPreciso de: plano da campanha com público, verba por dia, três versões de texto, palavras-chave (no Google) e como medir o resultado. Nada é publicado nem pago sem aprovação.')
on conflict (id) do update set nome = excluded.nome, cargo = excluded.cargo, bio = excluded.bio, fluxo = excluded.fluxo, modelo_padrao = excluded.modelo_padrao;
