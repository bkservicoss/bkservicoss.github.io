-- 014 · Área da Empresa de IA
-- A Área da Equipe passa a funcionar como a Empresa de IA da BK: FuncionArIos (personas internas, um por função)
-- recebem tarefas delegadas pela equipe. Uma tarefa agendada do Claude passa pela fila a cada hora, executa com a
-- skill bk-empresa-ia e grava o resultado aqui. Nada sai para cliente sem aprovação.
-- Só leitura direta para quem tem a área 'empresa'; escrita só pelas funções abaixo (e pela rotina, com service_role).

create table if not exists equipe.ia_funcionarios (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  nome text not null check (char_length(nome) between 2 and 60),
  cargo text not null check (char_length(cargo) between 2 and 60),
  setor text not null check (setor in ('gestao', 'comercial', 'conteudo', 'audiovisual', 'sites', 'qualidade')),
  andar int not null check (andar between 0 and 9),
  cor text not null default '#E47800' check (cor ~ '^#[0-9A-Fa-f]{6}$'),
  bio text not null default '' check (char_length(bio) <= 400),
  fluxo text not null default '' check (char_length(fluxo) <= 200),
  ordem int not null default 0,
  ativo boolean not null default true
);

create table if not exists equipe.ia_tarefas (
  id uuid primary key default gen_random_uuid(),
  funcionario_id text not null references equipe.ia_funcionarios(id),
  titulo text not null check (char_length(titulo) between 3 and 140),
  pedido text not null check (char_length(pedido) between 3 and 8000),
  prioridade text not null default 'normal' check (prioridade in ('baixa', 'normal', 'urgente')),
  status text not null default 'na_fila' check (status in ('na_fila', 'em_andamento', 'pronta', 'aprovada', 'cancelada', 'erro')),
  rodada int not null default 1,
  resultado text check (char_length(resultado) <= 60000),
  links jsonb not null default '[]'::jsonb,
  comentario text check (char_length(comentario) <= 2000),
  historico jsonb not null default '[]'::jsonb,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  iniciado_em timestamptz,
  concluido_em timestamptz,
  decidido_em timestamptz
);
create index if not exists ia_tarefas_fila on equipe.ia_tarefas (status, prioridade, criado_em);
create index if not exists ia_tarefas_func on equipe.ia_tarefas (funcionario_id, status);

create or replace function equipe.ia_tocar() returns trigger language plpgsql set search_path = equipe, public as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists ia_tarefas_tocar on equipe.ia_tarefas;
create trigger ia_tarefas_tocar before update on equipe.ia_tarefas for each row execute function equipe.ia_tocar();

alter table equipe.ia_funcionarios enable row level security;
alter table equipe.ia_tarefas enable row level security;
drop policy if exists ia_func_ler on equipe.ia_funcionarios;
create policy ia_func_ler on equipe.ia_funcionarios for select to authenticated using (equipe.pode('empresa', 'bk'));
drop policy if exists ia_tarefas_ler on equipe.ia_tarefas;
create policy ia_tarefas_ler on equipe.ia_tarefas for select to authenticated using (equipe.pode('empresa', 'bk'));
grant select on equipe.ia_funcionarios, equipe.ia_tarefas to authenticated;

-- Quem acessa: toda a equipe da BK (o administrador já passa por equipe.pode).
insert into equipe.acesso_areas (area, nivel)
select 'empresa', n from unnest(array['vendedor', 'financeiro', 'escritor', 'treinador', 'desenvolvedor', 'modelista']) n
on conflict do nothing;

-- Delegar: cria a tarefa na fila.
create or replace function equipe.ia_delegar(p_funcionario text, p_titulo text, p_pedido text, p_prioridade text default 'normal')
returns uuid language plpgsql security definer set search_path = equipe, public as $$
declare v_id uuid;
begin
  if not equipe.pode('empresa', 'bk') then raise exception 'Sem acesso à Empresa de IA.'; end if;
  if not exists (select 1 from equipe.ia_funcionarios where id = p_funcionario and ativo) then raise exception 'FuncionArIo não encontrado.'; end if;
  insert into equipe.ia_tarefas (funcionario_id, titulo, pedido, prioridade, criado_por, historico)
  values (p_funcionario, trim(p_titulo), trim(p_pedido), coalesce(p_prioridade, 'normal'), auth.uid(),
          jsonb_build_array(jsonb_build_object('quando', now(), 'evento', 'delegada', 'por', auth.uid())))
  returning id into v_id;
  return v_id;
end $$;

-- Decidir: aprovar, devolver com comentário (volta para a fila, nova rodada) ou cancelar.
create or replace function equipe.ia_decidir(p_id uuid, p_acao text, p_comentario text default null)
returns void language plpgsql security definer set search_path = equipe, public as $$
declare t equipe.ia_tarefas;
begin
  if not equipe.pode('empresa', 'bk') then raise exception 'Sem acesso à Empresa de IA.'; end if;
  select * into t from equipe.ia_tarefas where id = p_id for update;
  if t.id is null then raise exception 'Tarefa não encontrada.'; end if;
  if p_acao = 'aprovar' and t.status = 'pronta' then
    update equipe.ia_tarefas set status = 'aprovada', decidido_em = now(),
      historico = historico || jsonb_build_object('quando', now(), 'evento', 'aprovada', 'por', auth.uid()) where id = p_id;
  elsif p_acao = 'devolver' and t.status in ('pronta', 'erro') then
    if coalesce(trim(p_comentario), '') = '' then raise exception 'Diga o que precisa mudar.'; end if;
    update equipe.ia_tarefas set status = 'na_fila', rodada = rodada + 1, comentario = trim(p_comentario),
      iniciado_em = null, concluido_em = null,
      historico = historico || jsonb_build_object('quando', now(), 'evento', 'devolvida', 'por', auth.uid(), 'comentario', trim(p_comentario)) where id = p_id;
  elsif p_acao = 'cancelar' and t.status in ('na_fila', 'pronta', 'erro') then
    update equipe.ia_tarefas set status = 'cancelada', decidido_em = now(),
      historico = historico || jsonb_build_object('quando', now(), 'evento', 'cancelada', 'por', auth.uid()) where id = p_id;
  else
    raise exception 'Essa ação não vale para uma tarefa neste estado.';
  end if;
end $$;

revoke all on function equipe.ia_delegar(text, text, text, text) from public, anon;
revoke all on function equipe.ia_decidir(uuid, text, text) from public, anon;
grant execute on function equipe.ia_delegar(text, text, text, text) to authenticated;
grant execute on function equipe.ia_decidir(uuid, text, text) to authenticated;

-- A área 'empresa' entra no meu_acesso (só no módulo BK).
create or replace function equipe.meu_acesso()
 returns jsonb language plpgsql stable security definer set search_path to 'equipe', 'public' as $function$
declare
  v_pessoa equipe.pessoas;
  v_admin boolean := equipe.tem_nivel('administrador');
  v_todos text[] := array['bk', 'storyworks', 'webbuilder', 'ilerta'];
  v_areas jsonb := '{}'::jsonb;
  v_area text;
begin
  select * into v_pessoa from equipe.pessoas where user_id = auth.uid();
  if v_pessoa.user_id is null or not v_pessoa.ativo then return null; end if;
  if not exists (select 1 from equipe.minhas_equipes()) then return null; end if;
  foreach v_area in array array['vendas', 'clientes', 'financeiro', 'comunicacao', 'modulos'] loop
    v_areas := v_areas || jsonb_build_object(v_area, coalesce((
      select jsonb_agg(m order by array_position(v_todos, m))
        from unnest(v_todos) m where equipe.pode(v_area, m)), '[]'::jsonb));
  end loop;
  v_areas := v_areas || jsonb_build_object('wfast', case when equipe.pode('wfast', 'bk') then '["bk"]'::jsonb else '[]'::jsonb end);
  v_areas := v_areas || jsonb_build_object('empresa', case when equipe.pode('empresa', 'bk') then '["bk"]'::jsonb else '[]'::jsonb end);
  if v_admin then v_areas := v_areas || '{"administrativo": ["bk"], "designer": ["bk"]}'::jsonb; end if;
  return jsonb_build_object(
    'user_id', v_pessoa.user_id, 'nome', v_pessoa.nome, 'login', v_pessoa.login, 'email', v_pessoa.email,
    'admin_bk', v_admin,
    'nivel', (select p.nivel from equipe.perfis p where p.user_id = auth.uid() and p.ativo),
    'equipes', coalesce((select jsonb_agg(jsonb_build_object('modulo', modulo, 'nivel', nivel)) from equipe.minhas_equipes()), '[]'::jsonb),
    'areas', v_areas);
end;
$function$;

-- O quadro de FuncionArIos (personas internas; nomes fictícios).
insert into equipe.ia_funcionarios (id, nome, cargo, setor, andar, cor, bio, fluxo, ordem) values
  ('gestora', 'Helena Prado', 'Gestora', 'gestao', 0, '#E47800', 'Recebe cada pedido, decide quem faz e entrega o pacote pronto para aprovação.', 'Qualquer pedido: escolhe o fluxo e os andares', 1),
  ('recepcao', 'Bia Rocha', 'Recepcionista', 'comercial', 1, '#A85400', 'Atende o primeiro contato, monta o briefing e escreve respostas rápidas de WhatsApp.', 'Briefing e respostas rápidas', 10),
  ('consultor', 'Rafael Nunes', 'Consultor', 'comercial', 1, '#A85400', 'Faz o diagnóstico do cliente e escolhe o plano certo.', 'Diagnóstico e escolha do plano', 11),
  ('orcamentista', 'Marcos Teles', 'Orçamentista', 'comercial', 1, '#A85400', 'Monta o investimento com a tabela oficial de planos e avulsos.', 'Orçamento e condições', 12),
  ('propostas', 'Júlia Campos', 'Redatora de propostas', 'comercial', 1, '#A85400', 'Escreve a proposta completa, a mensagem de envio e o follow-up.', 'Proposta para cliente (fluxo completo)', 13),
  ('pauteiro', 'Davi Lima', 'Pauteiro', 'conteudo', 2, '#2F6B45', 'Planeja temas, formatos e o calendário do mês.', 'Pauta e calendário', 20),
  ('redatora', 'Lara Mendes', 'Redatora', 'conteudo', 2, '#2F6B45', 'Escreve textos de arte, legendas e carrosséis.', 'Textos e legendas', 21),
  ('designer', 'Theo Alves', 'Designer', 'conteudo', 2, '#2F6B45', 'Monta posts, stories e capas nas cores da marca.', 'Artes para redes', 22),
  ('social', 'Nina Costa', 'Social media', 'conteudo', 2, '#2F6B45', 'Cuida de horários, respostas e do que vale impulsionar.', 'Publicação e engajamento', 23),
  ('roteirista', 'Caio Ribeiro', 'Roteirista', 'audiovisual', 3, '#23415E', 'Escreve roteiros em duas colunas, com ritmo de TV.', 'Roteiro de vídeo', 30),
  ('decupagem', 'Sofia Duarte', 'Decupadora', 'audiovisual', 3, '#23415E', 'Marca os melhores trechos de entrevistas e gravações.', 'Decupagem', 31),
  ('cortes', 'Pedro Lins', 'Editor de cortes', 'audiovisual', 3, '#23415E', 'Propõe cortes verticais com título, legenda e música.', 'Cortes para redes', 32),
  ('analista', 'André Moura', 'Analista de sites', 'sites', 4, '#8A5A00', 'Faz o briefing e o mapa de cada site.', 'Briefing e mapa do site', 40),
  ('redator-web', 'Clara Reis', 'Redatora web', 'sites', 4, '#8A5A00', 'Escreve os textos das páginas, com chamada para o WhatsApp.', 'Textos de site', 41),
  ('revisor-codigo', 'Igor Fontes', 'Revisor de código', 'sites', 4, '#8A5A00', 'Confere código, segurança, celular e README.', 'Revisão técnica', 42),
  ('revisora', 'Vera Santos', 'Revisora de qualidade', 'qualidade', 5, '#5E5850', 'Confere marca, voz de equipe, números e preços de tudo que sai.', 'Revisão final', 50)
on conflict (id) do update set nome = excluded.nome, cargo = excluded.cargo, setor = excluded.setor, andar = excluded.andar,
  cor = excluded.cor, bio = excluded.bio, fluxo = excluded.fluxo, ordem = excluded.ordem;

-- Nome por dentro: Área da Empresa de IA (o botão do site continua "Área da equipe").
update equipe.textos_ui set valor = 'ÁREA DA EMPRESA DE IA' where chave in ('login_titulo', 'inicio_titulo');
insert into equipe.caminhos (destino, titulo, descricao, icone, cor, ordem, ativo, niveis)
select 'empresa', 'Empresa de IA', 'Delegue tarefas aos FuncionArIos e aprove as entregas.', 'robo', '#E47800', 5, true,
       array['administrador', 'vendedor', 'financeiro', 'escritor', 'treinador', 'desenvolvedor', 'modelista']
where not exists (select 1 from equipe.caminhos where destino = 'empresa');
