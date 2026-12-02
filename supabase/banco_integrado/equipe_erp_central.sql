-- ERP central da BK Serviços & Sistemas (Área da Equipe).
-- Áreas: Vendas, Clientes, Financeiro, Comunicação e Módulos para todos os membros;
-- Administrativo e Designer só para o administrador da BK.
-- Todo registro leva a etiqueta do módulo (bk, storyworks, webbuilder, ilerta) e cada pessoa
-- só enxerga os módulos das equipes de que participa, conforme o nível que tem em cada uma.
-- Inspirado nas funções de Omie, Odoo, Conta Azul e Zoho/HubSpot.

-- ---------------- quem é quem ----------------
create or replace function equipe.minhas_equipes()
returns table (modulo text, nivel text)
language sql stable security definer set search_path = equipe, public as $$
  select 'bk'::text, p.nivel from equipe.perfis p where p.user_id = auth.uid() and p.ativo
  union all select 'storyworks', s.nivel from storyworks.perfis s where s.user_id = auth.uid() and s.ativo
  union all select 'webbuilder', w.nivel from webbuilder.perfis w where w.user_id = auth.uid() and w.ativo
$$;

-- Quais níveis abrem cada área do ERP (em qualquer equipe).
create table if not exists equipe.acesso_areas (
  area text not null,
  nivel text not null,
  primary key (area, nivel)
);
insert into equipe.acesso_areas (area, nivel) values
  ('vendas', 'administrador'), ('vendas', 'vendedor'),
  ('clientes', 'administrador'), ('clientes', 'vendedor'), ('clientes', 'financeiro'),
  ('financeiro', 'administrador'), ('financeiro', 'financeiro'),
  ('comunicacao', 'administrador'), ('comunicacao', 'vendedor'), ('comunicacao', 'escritor'),
  ('comunicacao', 'treinador'), ('comunicacao', 'desenvolvedor'), ('comunicacao', 'modelista'),
  ('modulos', 'administrador'), ('modulos', 'vendedor'), ('modulos', 'financeiro'), ('modulos', 'escritor'),
  ('modulos', 'treinador'), ('modulos', 'desenvolvedor'), ('modulos', 'modelista')
on conflict do nothing;
alter table equipe.acesso_areas enable row level security;
create policy acesso_areas_ler on equipe.acesso_areas for select to authenticated using (true);
create policy acesso_areas_admin on equipe.acesso_areas for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));

/** A pessoa logada pode usar esta área neste módulo? O administrador da BK pode tudo. */
create or replace function equipe.pode(p_area text, p_modulo text) returns boolean
language sql stable security definer set search_path = equipe, public as $$
  select equipe.tem_nivel('administrador') or exists (
    select 1 from equipe.minhas_equipes() m
      join equipe.acesso_areas a on a.nivel = m.nivel and a.area = p_area
     where m.modulo = p_modulo)
$$;

/** Tudo o que o painel precisa saber sobre quem entrou: equipes, áreas e módulos de cada área. */
create or replace function equipe.meu_acesso() returns jsonb
language plpgsql stable security definer set search_path = equipe, public as $$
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
  if v_admin then v_areas := v_areas || '{"administrativo": ["bk"], "designer": ["bk"]}'::jsonb; end if;
  return jsonb_build_object(
    'user_id', v_pessoa.user_id, 'nome', v_pessoa.nome, 'login', v_pessoa.login, 'email', v_pessoa.email,
    'admin_bk', v_admin,
    'nivel', (select p.nivel from equipe.perfis p where p.user_id = auth.uid() and p.ativo),
    'equipes', coalesce((select jsonb_agg(jsonb_build_object('modulo', modulo, 'nivel', nivel)) from equipe.minhas_equipes()), '[]'::jsonb),
    'areas', v_areas);
end;
$$;

revoke all on function equipe.minhas_equipes() from public, anon;
revoke all on function equipe.pode(text, text) from public, anon;
revoke all on function equipe.meu_acesso() from public, anon;
grant execute on function equipe.minhas_equipes() to authenticated;
grant execute on function equipe.pode(text, text) to authenticated;
grant execute on function equipe.meu_acesso() to authenticated;

-- A pessoa lê o próprio cadastro central (nome e login no topo do painel).
create policy pessoas_propria on equipe.pessoas for select to authenticated using (user_id = auth.uid());

-- ---------------- Clientes (CRM) ----------------
create table if not exists equipe.clientes (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  tipo text not null default 'PJ' check (tipo in ('PF', 'PJ')),
  nome text not null,
  empresa text,
  documento text,
  email text,
  telefone text,
  cidade text,
  uf text,
  segmento text,
  origem text,
  tags text[] not null default '{}',
  status text not null default 'lead' check (status in ('lead', 'ativo', 'inativo')),
  responsavel uuid references auth.users (id) on delete set null,
  observacoes text,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists clientes_modulo_idx on equipe.clientes (modulo, nome);

create table if not exists equipe.interacoes (
  id bigserial primary key,
  cliente_id bigint not null references equipe.clientes (id) on delete cascade,
  modulo text not null,
  tipo text not null default 'nota' check (tipo in ('nota', 'ligacao', 'reuniao', 'email', 'whatsapp', 'visita')),
  descricao text not null,
  quando timestamptz not null default now(),
  autor uuid references auth.users (id) on delete set null
);
create index if not exists interacoes_cliente_idx on equipe.interacoes (cliente_id, quando desc);

create table if not exists equipe.tarefas (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  titulo text not null,
  tipo text not null default 'tarefa' check (tipo in ('tarefa', 'ligacao', 'reuniao', 'email', 'whatsapp', 'visita')),
  cliente_id bigint references equipe.clientes (id) on delete cascade,
  oportunidade_id bigint,
  responsavel uuid references auth.users (id) on delete set null,
  vence_em date,
  feito boolean not null default false,
  feito_em timestamptz,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists tarefas_pendentes_idx on equipe.tarefas (feito, vence_em);

-- ---------------- Vendas ----------------
create table if not exists equipe.servicos (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  nome text not null,
  categoria text,
  descricao text,
  unidade text not null default 'serviço',
  preco_referencia numeric(10, 2) check (preco_referencia >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists equipe.oportunidades (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  titulo text not null,
  cliente_id bigint references equipe.clientes (id) on delete set null,
  etapa text not null default 'novo' check (etapa in ('novo', 'qualificacao', 'proposta', 'negociacao', 'ganho', 'perdido')),
  valor numeric(12, 2) not null default 0 check (valor >= 0),
  probabilidade int not null default 10 check (probabilidade between 0 and 100),
  previsao date,
  origem text,
  responsavel uuid references auth.users (id) on delete set null,
  motivo_perda text,
  pedido_site text,
  fechado_em date,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists oportunidades_etapa_idx on equipe.oportunidades (modulo, etapa);
alter table equipe.tarefas add constraint tarefas_oportunidade_fk foreign key (oportunidade_id) references equipe.oportunidades (id) on delete cascade;

create table if not exists equipe.propostas (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  titulo text not null,
  cliente_id bigint references equipe.clientes (id) on delete set null,
  oportunidade_id bigint references equipe.oportunidades (id) on delete set null,
  itens jsonb not null default '[]',
  desconto numeric(12, 2) not null default 0 check (desconto >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  validade date,
  condicoes text,
  status text not null default 'rascunho' check (status in ('rascunho', 'enviada', 'aceita', 'recusada')),
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists equipe.metas (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  user_id uuid not null references auth.users (id) on delete cascade,
  mes date not null,
  valor_meta numeric(12, 2) not null default 0 check (valor_meta >= 0),
  comissao_pct numeric(5, 2) not null default 0 check (comissao_pct between 0 and 100),
  unique (modulo, user_id, mes)
);

-- ---------------- Financeiro ----------------
create table if not exists equipe.categorias_fin (
  id bigserial primary key,
  tipo text not null check (tipo in ('receita', 'despesa')),
  nome text not null,
  grupo text,
  unique (tipo, nome)
);
insert into equipe.categorias_fin (tipo, nome, grupo) values
  ('receita', 'Serviços prestados', 'Receita operacional'),
  ('receita', 'Projetos e implantação', 'Receita operacional'),
  ('receita', 'Mensalidades e assinaturas', 'Receita recorrente'),
  ('receita', 'Eventos e ingressos', 'Receita operacional'),
  ('receita', 'Vendas da loja (Pix)', 'Receita operacional'),
  ('receita', 'Outras receitas', 'Outras'),
  ('despesa', 'Impostos e taxas', 'Deduções'),
  ('despesa', 'Equipe e freelancers', 'Custos'),
  ('despesa', 'Ferramentas e software', 'Despesas operacionais'),
  ('despesa', 'Hospedagem e domínios', 'Despesas operacionais'),
  ('despesa', 'Marketing e anúncios', 'Despesas comerciais'),
  ('despesa', 'Comissões', 'Despesas comerciais'),
  ('despesa', 'Equipamentos', 'Investimentos'),
  ('despesa', 'Transporte e deslocamento', 'Despesas operacionais'),
  ('despesa', 'Tarifas bancárias', 'Despesas financeiras'),
  ('despesa', 'Outras despesas', 'Outras')
on conflict do nothing;

create table if not exists equipe.titulos (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  tipo text not null check (tipo in ('receber', 'pagar')),
  descricao text not null,
  categoria_id bigint references equipe.categorias_fin (id) on delete set null,
  cliente_id bigint references equipe.clientes (id) on delete set null,
  fornecedor text,
  proposta_id bigint references equipe.propostas (id) on delete set null,
  valor numeric(12, 2) not null check (valor >= 0),
  vencimento date not null default current_date,
  status text not null default 'aberto' check (status in ('aberto', 'pago', 'cancelado')),
  pago_em date,
  valor_pago numeric(12, 2),
  forma text check (forma in ('pix', 'boleto', 'cartao', 'transferencia', 'dinheiro', 'outro')),
  recorrente boolean not null default false,
  parcela text,
  observacoes text,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists titulos_venc_idx on equipe.titulos (modulo, status, vencimento);

-- ---------------- Comunicação ----------------
create table if not exists equipe.campanhas (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  nome text not null,
  objetivo text,
  inicio date,
  fim date,
  orcamento numeric(12, 2),
  canais text[] not null default '{}',
  status text not null default 'planejada' check (status in ('planejada', 'ativa', 'encerrada')),
  resultado text,
  criado_em timestamptz not null default now()
);

create table if not exists equipe.posts (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  titulo text not null,
  canal text not null default 'instagram',
  formato text,
  status text not null default 'ideia' check (status in ('ideia', 'producao', 'aprovacao', 'agendado', 'publicado')),
  publicar_em timestamptz,
  responsavel uuid references auth.users (id) on delete set null,
  campanha_id bigint references equipe.campanhas (id) on delete set null,
  texto text,
  link text,
  criado_em timestamptz not null default now()
);
create index if not exists posts_data_idx on equipe.posts (modulo, publicar_em);

create table if not exists equipe.modelos_mensagem (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  nome text not null,
  canal text not null default 'whatsapp' check (canal in ('whatsapp', 'email', 'instagram')),
  assunto text,
  corpo text not null,
  criado_em timestamptz not null default now()
);

create table if not exists equipe.avisos (
  id bigserial primary key,
  modulo text not null check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  titulo text not null,
  texto text,
  fixado boolean not null default false,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

-- ---------------- Administrativo ----------------
create table if not exists equipe.empresa (
  modulo text primary key check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  dados jsonb not null default '{}',
  atualizado_em timestamptz not null default now()
);
insert into equipe.empresa (modulo, dados) values
  ('bk', '{"nome_fantasia": "BK Serviços & Sistemas", "slogan": "Serviços, Sistemas e Soluções Tecnológicas", "atendimento": "Grande Vitória/ES, presencial e remoto", "whatsapp": "(27) 99807-5772", "email": "bkservicoss@gmail.com", "site": "https://bkservicoss.github.io"}'),
  ('storyworks', '{"nome_fantasia": "BK Storyworks", "slogan": "Histórias que movem pessoas.", "site": "https://bkstoryworks.com.br"}'),
  ('webbuilder', '{"nome_fantasia": "BK WebBuilder", "slogan": "O Construtor da BK Serviços & Sistemas", "site": "https://bkservicoss.github.io/bkwebbuilder-site/"}'),
  ('ilerta', '{"nome_fantasia": "iLerta", "slogan": "Seu alerta inteligente."}')
on conflict (modulo) do nothing;

create table if not exists equipe.auditoria (
  id bigserial primary key,
  tabela text not null,
  acao text not null,
  registro text,
  modulo text,
  user_id uuid,
  quando timestamptz not null default now(),
  resumo text
);
create index if not exists auditoria_quando_idx on equipe.auditoria (quando desc);

create or replace function equipe.registrar_auditoria() returns trigger
language plpgsql security definer set search_path = equipe, public as $$
declare
  v_linha jsonb := to_jsonb(coalesce(new, old));
begin
  insert into equipe.auditoria (tabela, acao, registro, modulo, user_id, resumo)
  values (tg_table_name, lower(tg_op), v_linha ->> 'id', v_linha ->> 'modulo', auth.uid(),
          left(coalesce(v_linha ->> 'titulo', v_linha ->> 'nome', v_linha ->> 'descricao', ''), 120));
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['clientes', 'oportunidades', 'propostas', 'titulos', 'servicos', 'metas', 'campanhas', 'posts', 'modelos_mensagem', 'avisos', 'empresa'] loop
    execute format('drop trigger if exists auditoria_%1$s on equipe.%1$s', t);
    execute format('create trigger auditoria_%1$s after insert or update or delete on equipe.%1$s for each row execute function equipe.registrar_auditoria()', t);
  end loop;
end $$;

-- ---------------- regras de acesso (RLS) ----------------
alter table equipe.clientes enable row level security;
alter table equipe.interacoes enable row level security;
alter table equipe.tarefas enable row level security;
alter table equipe.servicos enable row level security;
alter table equipe.oportunidades enable row level security;
alter table equipe.propostas enable row level security;
alter table equipe.metas enable row level security;
alter table equipe.categorias_fin enable row level security;
alter table equipe.titulos enable row level security;
alter table equipe.campanhas enable row level security;
alter table equipe.posts enable row level security;
alter table equipe.modelos_mensagem enable row level security;
alter table equipe.avisos enable row level security;
alter table equipe.empresa enable row level security;
alter table equipe.auditoria enable row level security;

create policy clientes_crm on equipe.clientes for all to authenticated
  using (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo))
  with check (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo));
create policy interacoes_crm on equipe.interacoes for all to authenticated
  using (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo))
  with check (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo));
create policy tarefas_crm on equipe.tarefas for all to authenticated
  using (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo))
  with check (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo));

create policy servicos_ler on equipe.servicos for select to authenticated using (equipe.pode('vendas', modulo));
create policy servicos_admin on equipe.servicos for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));
create policy oportunidades_vendas on equipe.oportunidades for all to authenticated
  using (equipe.pode('vendas', modulo)) with check (equipe.pode('vendas', modulo));
create policy propostas_vendas on equipe.propostas for all to authenticated
  using (equipe.pode('vendas', modulo)) with check (equipe.pode('vendas', modulo));
create policy metas_ler on equipe.metas for select to authenticated
  using (equipe.tem_nivel('administrador') or (user_id = auth.uid() and equipe.pode('vendas', modulo)));
create policy metas_admin on equipe.metas for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));

create policy categorias_ler on equipe.categorias_fin for select to authenticated using (true);
create policy categorias_admin on equipe.categorias_fin for all to authenticated
  using (equipe.tem_nivel('administrador', 'financeiro')) with check (equipe.tem_nivel('administrador', 'financeiro'));
create policy titulos_fin on equipe.titulos for all to authenticated
  using (equipe.pode('financeiro', modulo)) with check (equipe.pode('financeiro', modulo));

create policy campanhas_com on equipe.campanhas for all to authenticated
  using (equipe.pode('comunicacao', modulo)) with check (equipe.pode('comunicacao', modulo));
create policy posts_com on equipe.posts for all to authenticated
  using (equipe.pode('comunicacao', modulo)) with check (equipe.pode('comunicacao', modulo));
create policy modelos_msg_com on equipe.modelos_mensagem for all to authenticated
  using (equipe.pode('comunicacao', modulo) or equipe.pode('vendas', modulo))
  with check (equipe.pode('comunicacao', modulo));
create policy avisos_ler on equipe.avisos for select to authenticated using (equipe.pode('modulos', modulo));
create policy avisos_escrever on equipe.avisos for all to authenticated
  using (equipe.pode('comunicacao', modulo)) with check (equipe.pode('comunicacao', modulo));

create policy empresa_ler on equipe.empresa for select to authenticated using (true);
create policy empresa_admin on equipe.empresa for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));
create policy auditoria_admin on equipe.auditoria for select to authenticated using (equipe.tem_nivel('administrador'));

-- Quem pode ver os nomes da equipe (responsáveis, metas): qualquer membro logado vê nome e login.
create or replace function equipe.membros_basico()
returns table (user_id uuid, nome text, login text)
language sql stable security definer set search_path = equipe, public as $$
  select p.user_id, p.nome, p.login from equipe.pessoas p
   where p.ativo and exists (select 1 from equipe.minhas_equipes())
   order by p.nome
$$;
revoke all on function equipe.membros_basico() from public, anon;
grant execute on function equipe.membros_basico() to authenticated;

-- ---------------- pedidos de orçamento dos sites (cada módulo guarda os seus) ----------------
create or replace function equipe.pedidos_site(p_status text default null)
returns table (modulo text, id bigint, nome text, email text, whatsapp text, servico text, descricao text, prazo text, status text, criado_em timestamptz)
language sql stable security definer set search_path = equipe, public as $$
  select * from (
    select 'bk'::text as modulo, o.id, o.nome, o.email, o.whatsapp, o.servico, o.descricao, o.prazo, o.status, o.criado_em from equipe.orcamentos o where equipe.pode('vendas', 'bk')
    union all
    select 'storyworks', o.id, o.nome, o.email, o.whatsapp, o.servico, o.descricao, o.prazo, o.status, o.criado_em from storyworks.orcamentos o where equipe.pode('vendas', 'storyworks')
    union all
    select 'webbuilder', o.id, o.nome, o.email, o.whatsapp, o.servico, concat_ws(E'\n', o.descricao, nullif('Empresa: ' || coalesce(o.empresa, ''), 'Empresa: '), nullif('Modelo: ' || coalesce(o.modelo, ''), 'Modelo: ')), o.prazo, o.status, o.criado_em from webbuilder.orcamentos o where equipe.pode('vendas', 'webbuilder')
  ) x where p_status is null or x.status = p_status
  order by x.criado_em desc
$$;

create or replace function equipe.pedido_site_status(p_modulo text, p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = equipe, public as $$
begin
  if p_status not in ('novo', 'respondido', 'fechado', 'arquivado') then raise exception 'Situação inválida.'; end if;
  if not equipe.pode('vendas', p_modulo) then raise exception 'Sem acesso às vendas deste módulo.' using errcode = '42501'; end if;
  if p_modulo = 'bk' then update equipe.orcamentos set status = p_status where id = p_id;
  elsif p_modulo = 'storyworks' then update storyworks.orcamentos set status = p_status where id = p_id;
  elsif p_modulo = 'webbuilder' then update webbuilder.orcamentos set status = p_status where id = p_id;
  else raise exception 'Módulo sem pedidos de site.'; end if;
end;
$$;
revoke all on function equipe.pedidos_site(text) from public, anon;
revoke all on function equipe.pedido_site_status(text, bigint, text) from public, anon;
grant execute on function equipe.pedidos_site(text) to authenticated;
grant execute on function equipe.pedido_site_status(text, bigint, text) to authenticated;

-- ---------------- receitas que nascem nos módulos (loja da Storyworks, cobranças do WebBuilder) ----------------
create or replace function equipe.receitas_modulos(p_ini date, p_fim date)
returns table (modulo text, origem text, descricao text, valor numeric, data date)
language sql stable security definer set search_path = equipe, public as $$
  select 'storyworks'::text, 'Loja do Discord'::text, p.item_nome, p.total, (p.pago_em at time zone 'America/Sao_Paulo')::date
    from storyworks.pedidos p
   where equipe.pode('financeiro', 'storyworks') and p.status in ('pago', 'entregue')
     and (p.pago_em at time zone 'America/Sao_Paulo')::date between p_ini and p_fim
  union all
  select 'webbuilder', 'Cobranças do WebBuilder', c.descricao, c.valor, c.pago_em
    from webbuilder.cobrancas c
   where equipe.pode('financeiro', 'webbuilder') and c.status = 'paga' and c.pago_em between p_ini and p_fim
$$;
revoke all on function equipe.receitas_modulos(date, date) from public, anon;
grant execute on function equipe.receitas_modulos(date, date) to authenticated;

-- ---------------- resumo de cada módulo (área Módulos) ----------------
create or replace function equipe.resumo_modulos()
returns table (modulo text, clientes bigint, oportunidades_abertas bigint, pipeline numeric, propostas_abertas bigint,
               a_receber numeric, a_pagar numeric, pedidos_novos bigint, tarefas_atrasadas bigint)
language sql stable security definer set search_path = equipe, public as $$
  select m,
    (select count(*) from equipe.clientes c where c.modulo = m)
      + case m when 'storyworks' then (select count(*) from storyworks.cad_clientes) + (select count(*) from storyworks.clientes)
               when 'webbuilder' then (select count(*) from webbuilder.cad_clientes)
               when 'bk' then (select count(*) from equipe.cad_clientes) else 0 end,
    (select count(*) from equipe.oportunidades o where o.modulo = m and o.etapa not in ('ganho', 'perdido')),
    (select coalesce(sum(o.valor), 0) from equipe.oportunidades o where o.modulo = m and o.etapa not in ('ganho', 'perdido')),
    (select count(*) from equipe.propostas p where p.modulo = m and p.status in ('rascunho', 'enviada')),
    (select coalesce(sum(t.valor), 0) from equipe.titulos t where t.modulo = m and t.tipo = 'receber' and t.status = 'aberto'),
    (select coalesce(sum(t.valor), 0) from equipe.titulos t where t.modulo = m and t.tipo = 'pagar' and t.status = 'aberto'),
    case m when 'bk' then (select count(*) from equipe.orcamentos where status = 'novo')
           when 'storyworks' then (select count(*) from storyworks.orcamentos where status = 'novo')
           when 'webbuilder' then (select count(*) from webbuilder.orcamentos where status = 'novo') else 0 end,
    (select count(*) from equipe.tarefas t where t.modulo = m and not t.feito and t.vence_em < current_date)
  from unnest(array['bk', 'storyworks', 'webbuilder', 'ilerta']) m
  where equipe.pode('modulos', m)
$$;
revoke all on function equipe.resumo_modulos() from public, anon;
grant execute on function equipe.resumo_modulos() to authenticated;

-- ---------------- Todos os clientes: inclui o cadastro central (com o módulo de cada um) ----------------
create or replace function equipe.todos_clientes()
returns table (modulo text, origem text, id text, nome text, contato text, detalhe text, criado_em timestamptz)
language plpgsql stable security definer set search_path = equipe, public as $$
begin
  if not equipe.tem_nivel('administrador') then
    raise exception 'Somente o administrador da Área da Equipe vê todos os clientes.' using errcode = '42501';
  end if;
  return query
    select case c.modulo when 'bk' then 'BK Serviços & Sistemas' when 'storyworks' then 'BK Storyworks' when 'webbuilder' then 'BK WebBuilder' else 'iLerta' end,
           'CRM da Área da Equipe'::text, c.id::text, c.nome, concat_ws(' · ', c.email, c.telefone), concat_ws(' · ', c.empresa, c.segmento, c.cidade), c.criado_em
      from equipe.clientes c
    union all
    select 'BK Serviços & Sistemas', 'Cadastro antigo', c.id::text, c.nome, c.contato, concat_ws(' · ', c.servidor, c.jogo), c.criado_em
      from equipe.cad_clientes c
    union all
    select 'BK Storyworks', 'Mesa da Storyworks', c.id::text, c.nome, coalesce(c.contato, c.discord), concat_ws(' · ', c.servidor, c.jogo), c.criado_em
      from storyworks.cad_clientes c
    union all
    select 'BK Storyworks', 'Loja do Discord', l.discord_id, coalesce(l.nome, l.discord_id), l.discord_id, null, l.criado_em
      from storyworks.clientes l
    union all
    select 'BK WebBuilder', 'Painel do WebBuilder', c.id::text, c.nome, concat_ws(' · ', c.email, c.whatsapp), concat_ws(' · ', c.empresa, c.segmento, c.cidade), c.criado_em
      from webbuilder.cad_clientes c;
end;
$$;

-- ---------------- botões do Início ----------------
update equipe.caminhos set ativo = false where sistema and destino in ('redator', 'referencias');
update equipe.caminhos set ordem = 30, niveis = array['administrador','financeiro'],
  descricao = 'Contas a pagar e a receber, fluxo de caixa, DRE gerencial e receitas dos módulos.' where sistema and destino = 'financeiro';
update equipe.caminhos set ordem = 70, niveis = array['administrador'],
  descricao = 'Membros e equipes, permissões, e-mail, chaves de API, domínios, dados da empresa e auditoria.' where sistema and destino = 'administrativo';
update equipe.caminhos set ordem = 80, descricao = 'Botões do início, textos do painel, documentos e o construtor do site.' where sistema and destino = 'designer';
insert into equipe.caminhos (titulo, descricao, icone, cor, destino, niveis, ordem, sistema) values
  ('Vendas', 'Funil de oportunidades, propostas, pedidos dos sites, catálogo de serviços e metas.', 'grafico', '#E47800', 'vendas', array['administrador','vendedor'], 10, true),
  ('Clientes', 'Cadastro completo, histórico de contatos, tarefas e a lista de todos os módulos.', 'usuario', '#23415E', 'clientes', array['administrador','vendedor','financeiro'], 20, true),
  ('Comunicação', 'Calendário editorial, campanhas, modelos de mensagem e mural da equipe.', 'camera', '#2F6B45', 'comunicacao', array['administrador','vendedor','escritor','treinador','desenvolvedor','modelista'], 40, true),
  ('Módulos', 'Storyworks, WebBuilder e iLerta: indicadores de cada um e acesso aos painéis.', 'predio', '#8A5A00', 'modulos', array['administrador','vendedor','financeiro','escritor','treinador','desenvolvedor','modelista'], 50, true)
on conflict do nothing;
