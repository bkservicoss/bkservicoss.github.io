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

-- O FuncionArIo que busca e qualifica empresas novas.
insert into equipe.ia_funcionarios (id, nome, cargo, setor, andar, cor, bio, fluxo, ordem, ativo, modelo_pedido, modelo_padrao)
values ('prospector', 'Gustavo Ramos', 'Prospector B2B', 'comercial', 1, '#A85400',
  'Busca empresas recém-abertas e inaugurações na região, confere a presença digital, pontua e deixa a primeira mensagem pronta para a equipe enviar.',
  'Prospecção ativa', 14, true,
  E'Região*: [+ Serra / Vitória / Vila Velha / Cariacica / Viana / Guarapari / Fundão]\nSegmentos: [+ alimentação / beleza e estética / saúde / pet / academias / educação / imobiliárias / moda / automotivo / construção]\nAbertas há: [até 3 meses / até 6 meses / até 12 meses]\nQuantidade: [nº de empresas]\nPerfil: [+ sem site / sem Google / Instagram parado / inauguração anunciada]\nObservações: [algo específico para esta busca]\nPreciso de: lista qualificada gravada em Vendas → Prospecção, com pontuação, motivo, serviço sugerido e abordagem pronta (WhatsApp, Instagram, e-mail e dois follow-ups), seguindo o Playbook de prospecção.',
  E'Região*: [+ Serra / Vitória / Vila Velha / Cariacica / Viana / Guarapari / Fundão]\nSegmentos: [+ alimentação / beleza e estética / saúde / pet / academias / educação / imobiliárias / moda / automotivo / construção]\nAbertas há: [até 3 meses / até 6 meses / até 12 meses]\nQuantidade: [nº de empresas]\nPerfil: [+ sem site / sem Google / Instagram parado / inauguração anunciada]\nObservações: [algo específico para esta busca]\nPreciso de: lista qualificada gravada em Vendas → Prospecção, com pontuação, motivo, serviço sugerido e abordagem pronta (WhatsApp, Instagram, e-mail e dois follow-ups), seguindo o Playbook de prospecção.')
on conflict (id) do update set nome = excluded.nome, cargo = excluded.cargo, bio = excluded.bio, fluxo = excluded.fluxo, modelo_padrao = excluded.modelo_padrao;

-- Anúncios pagos: o FuncionArIo que planeja campanhas (nada é publicado nem pago sem aprovação).
insert into equipe.ia_funcionarios (id, nome, cargo, setor, andar, cor, bio, fluxo, ordem, ativo, modelo_pedido, modelo_padrao)
values ('anuncios', 'Eduardo Prates', 'Gestor de tráfego', 'conteudo', 2, '#23415E',
  'Planeja campanhas pagas no Instagram, no Facebook e no Google: público, verba por dia, textos dos anúncios, palavras-chave e como medir. A equipe sobe e aprova.',
  'Anúncios pagos', 24, true,
  E'Marca*: [BK ou nome do cliente]\nObjetivo: [mensagens no WhatsApp / pedidos de orçamento / visitas ao site / seguidores]\nRede: [+ Instagram e Facebook / Google Pesquisa / Google Maps / YouTube]\nPúblico: [cidade, bairros, idade, interesses]\nVerba total: [valor em reais]\nPeríodo: [datas de início e fim]\nPeça: [post que já existe ou criar nova]\nPreciso de: plano da campanha com público, verba por dia, três versões de texto, palavras-chave (no Google) e como medir o resultado. Nada é publicado nem pago sem aprovação.',
  E'Marca*: [BK ou nome do cliente]\nObjetivo: [mensagens no WhatsApp / pedidos de orçamento / visitas ao site / seguidores]\nRede: [+ Instagram e Facebook / Google Pesquisa / Google Maps / YouTube]\nPúblico: [cidade, bairros, idade, interesses]\nVerba total: [valor em reais]\nPeríodo: [datas de início e fim]\nPeça: [post que já existe ou criar nova]\nPreciso de: plano da campanha com público, verba por dia, três versões de texto, palavras-chave (no Google) e como medir o resultado. Nada é publicado nem pago sem aprovação.')
on conflict (id) do update set nome = excluded.nome, cargo = excluded.cargo, bio = excluded.bio, fluxo = excluded.fluxo, modelo_padrao = excluded.modelo_padrao;
