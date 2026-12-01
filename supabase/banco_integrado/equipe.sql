-- Área "equipe" do banco BK Serviços & Sistemas (gerado a partir das migrações do sistema).
create schema if not exists equipe;
grant usage on schema equipe to anon, authenticated, service_role;
alter default privileges in schema equipe grant all on tables to anon, authenticated, service_role;
alter default privileges in schema equipe grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema equipe grant all on functions to anon, authenticated, service_role;
set search_path = equipe, public, extensions;

-- ===== 002_app.sql =====
-- App da BK Serviços & Sistemas: usuários e níveis, clientes, referências (pseudônimos), textos,
-- financeiro, Designer (caminhos e textos editáveis) e configuração da IA.
-- Escritas sensíveis (usuários, volumes, fichas, textos gerados, chaves) passam pelas
-- Edge Functions com a service_role; o site só faz o que as políticas abaixo permitem.

-- ---------- níveis ----------
create table if not exists equipe.perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  login text not null unique,
  nivel text not null check (nivel in ('administrador', 'escritor', 'treinador', 'financeiro')),
  ativo boolean not null default true,
  cliente_id bigint,
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now()
);

create or replace function equipe.nivel_atual() returns text
language sql stable security definer set search_path = equipe, public as $$
  select nivel from equipe.perfis where user_id = auth.uid() and ativo
$$;

create or replace function equipe.tem_nivel(variadic niveis text[]) returns boolean
language sql stable security definer set search_path = equipe, public as $$
  select coalesce(equipe.nivel_atual() = any (niveis), false)
$$;

revoke all on function equipe.nivel_atual() from public, anon;
revoke all on function equipe.tem_nivel(text[]) from public, anon;
grant execute on function equipe.nivel_atual() to authenticated;
grant execute on function equipe.tem_nivel(text[]) to authenticated;

-- ---------- clientes cadastrados ----------
create table if not exists equipe.cad_clientes (
  id bigserial primary key,
  nome text not null,
  discord text,
  servidor text,
  jogo text,
  contato text,
  observacoes text,
  criado_em timestamptz not null default now()
);
alter table equipe.perfis add constraint perfis_cliente_fk foreign key (cliente_id) references equipe.cad_clientes (id) on delete set null;

-- ---------- referências ----------
create table if not exists equipe.pseudonimos (
  id bigserial primary key,
  nome text not null,
  foco text,                         -- o que aprender com ele
  ficha jsonb,                       -- ficha de RPG gerada pela IA
  ficha_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists equipe.volumes (
  id bigserial primary key,
  pseudonimo_id bigint not null references equipe.pseudonimos (id) on delete cascade,
  numero int not null,
  paginas int,
  tecnicas text,                     -- só o que a IA aprendeu; nunca o texto do PDF
  contribuicao text check (contribuicao in ('alta', 'media', 'baixa')),
  status text not null default 'estudando' check (status in ('estudando', 'pronto', 'erro')),
  criado_em timestamptz not null default now(),
  unique (pseudonimo_id, numero)
);

-- ---------- textos ----------
create table if not exists equipe.textos (
  id bigserial primary key,
  autor_id uuid references auth.users (id) on delete set null,
  cliente_id bigint references equipe.cad_clientes (id) on delete set null,
  pseudonimo_id bigint references equipe.pseudonimos (id) on delete set null,
  tipo text,
  palavras_pedidas int,
  palavras int,
  prompt text,
  titulo text,
  resultado text,
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovado', 'descartado')),
  criado_em timestamptz not null default now()
);

-- ---------- financeiro ----------
create table if not exists equipe.lancamentos (
  id bigserial primary key,
  tipo text not null check (tipo in ('venda', 'entrada', 'retirada', 'despesa')),
  data date not null default current_date,
  descricao text not null,
  categoria text,
  cliente_id bigint references equipe.cad_clientes (id) on delete set null,
  valor numeric(10, 2) not null check (valor >= 0),
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists equipe.fechamentos (
  data date primary key,
  esperado numeric(10, 2) not null,
  informado numeric(10, 2) not null,
  observacao text,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

-- ---------- Designer ----------
create table if not exists equipe.caminhos (
  id bigserial primary key,
  titulo text not null,
  descricao text,
  icone text not null default 'escudo',
  cor text not null default '#7A1F1F',
  destino text not null,             -- área interna (redator, referencias, financeiro, administrativo, designer) ou https://
  niveis text[] not null default array['administrador'],
  ordem int not null default 100,
  ativo boolean not null default true,
  sistema boolean not null default false
);

create table if not exists equipe.textos_ui (
  chave text primary key,
  valor text not null
);

-- ---------- configuração da IA (só as Edge Functions leem) ----------
create table if not exists equipe.segredos (
  chave text primary key,
  valor text not null,
  atualizado_em timestamptz not null default now()
);

-- ---------- RLS ----------
alter table equipe.perfis enable row level security;
alter table equipe.cad_clientes enable row level security;
alter table equipe.pseudonimos enable row level security;
alter table equipe.volumes enable row level security;
alter table equipe.textos enable row level security;
alter table equipe.lancamentos enable row level security;
alter table equipe.fechamentos enable row level security;
alter table equipe.caminhos enable row level security;
alter table equipe.textos_ui enable row level security;
alter table equipe.segredos enable row level security;

create policy perfis_ler on equipe.perfis for select to authenticated
  using (user_id = auth.uid() or equipe.tem_nivel('administrador'));

create policy clientes_ler on equipe.cad_clientes for select to authenticated
  using (equipe.tem_nivel('administrador', 'escritor', 'treinador', 'financeiro'));
create policy clientes_admin on equipe.cad_clientes for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));

create policy pseudonimos_ler on equipe.pseudonimos for select to authenticated
  using (equipe.tem_nivel('administrador', 'escritor', 'treinador'));
create policy pseudonimos_editar on equipe.pseudonimos for all to authenticated
  using (equipe.tem_nivel('administrador', 'treinador')) with check (equipe.tem_nivel('administrador', 'treinador'));

create policy volumes_ler on equipe.volumes for select to authenticated
  using (equipe.tem_nivel('administrador', 'treinador'));
create policy volumes_apagar on equipe.volumes for delete to authenticated
  using (equipe.tem_nivel('administrador', 'treinador'));

create policy textos_ler on equipe.textos for select to authenticated
  using (autor_id = auth.uid() or equipe.tem_nivel('administrador'));
create policy textos_status on equipe.textos for update to authenticated
  using (autor_id = auth.uid() or equipe.tem_nivel('administrador'))
  with check (autor_id = auth.uid() or equipe.tem_nivel('administrador'));

create policy lancamentos_fin on equipe.lancamentos for all to authenticated
  using (equipe.tem_nivel('administrador', 'financeiro')) with check (equipe.tem_nivel('administrador', 'financeiro'));
create policy fechamentos_fin on equipe.fechamentos for all to authenticated
  using (equipe.tem_nivel('administrador', 'financeiro')) with check (equipe.tem_nivel('administrador', 'financeiro'));


create policy caminhos_ler on equipe.caminhos for select to authenticated using (true);
create policy caminhos_admin on equipe.caminhos for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));
create policy textos_ui_ler on equipe.textos_ui for select to anon, authenticated using (true);
create policy textos_ui_admin on equipe.textos_ui for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));
-- segredos: sem políticas (só service_role)

-- ---------- conteúdo inicial do Designer ----------
insert into equipe.caminhos (titulo, descricao, icone, cor, destino, niveis, ordem, sistema) values
  ('Redator', 'Gere textos a partir do prompt, do cliente e da referência escolhida.', 'pena', '#E47800', 'redator', array['administrador','escritor','treinador'], 10, true),
  ('Referências', 'Treine a IA com PDFs organizados por pseudônimo e veja a ficha de cada um.', 'livro', '#23415E', 'referencias', array['administrador','treinador'], 20, true),
  ('Financeiro', 'Painel de gestão, vendas, caixa, despesas e resultado do mês.', 'moeda', '#2F6B45', 'financeiro', array['administrador','financeiro'], 30, true),
  ('Administrativo', 'Clientes, acessos com login e senha, níveis de usuário e IA.', 'chave', '#1A1A1A', 'administrativo', array['administrador'], 40, true),
  ('Designer', 'Botões, ícones e textos do início e do login.', 'pincel', '#A85400', 'designer', array['administrador'], 50, true)
on conflict do nothing;

insert into equipe.textos_ui (chave, valor) values
  ('login_titulo', 'ÁREA DA EQUIPE'),
  ('login_subtitulo', 'Entre com seu usuário e senha.'),
  ('login_rodape', 'Acesso liberado pela administração da BK Serviços & Sistemas.'),
  ('inicio_titulo', 'ÁREA DA EQUIPE'),
  ('inicio_subtitulo', 'Escolha uma área para começar.'),
  ('rodape', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas')
on conflict (chave) do nothing;

insert into equipe.segredos (chave, valor) values ('ia_provedor', 'gemini') on conflict (chave) do nothing;

-- ===== 003_orcamentos.sql =====
-- Pedidos de orçamento enviados pela landing page.
-- O site grava pela Edge Function "orcamento" (service_role); só o administrador lê e atualiza.

create table if not exists equipe.orcamentos (
  id bigserial primary key,
  nome text not null,
  email text not null,
  discord text,
  whatsapp text,
  servico text not null,
  cenario text,
  servidor text,
  prazo text,
  adicionais text[] not null default '{}',
  descricao text not null,
  status text not null default 'novo' check (status in ('novo', 'respondido', 'fechado', 'arquivado')),
  email_enviado boolean not null default false,
  erro_email text,
  origem text,                       -- hash do IP (para limitar abusos), nunca o IP
  criado_em timestamptz not null default now()
);

create index if not exists orcamentos_criado_idx on equipe.orcamentos (criado_em desc);
create index if not exists orcamentos_origem_idx on equipe.orcamentos (origem, criado_em);

alter table equipe.orcamentos enable row level security;

create policy orcamentos_admin_ler on equipe.orcamentos for select to authenticated
  using (equipe.tem_nivel('administrador'));
create policy orcamentos_admin_mudar on equipe.orcamentos for update to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));
create policy orcamentos_admin_apagar on equipe.orcamentos for delete to authenticated
  using (equipe.tem_nivel('administrador'));

-- Para onde vai o aviso de orçamento (trocado em Administrativo → Orçamentos).
insert into equipe.segredos (chave, valor) values
  ('orcamento_email', 'bkservicoss@gmail.com'),
  ('email_provedor', 'brevo'),
  ('email_remetente', 'bkservicoss@gmail.com')
on conflict (chave) do nothing;

-- ===== 004_construtor_site.sql =====
-- Construtor de Sites: conteúdo editável da landing page.
-- site_publicado: o que o público vê (leitura aberta). site_rascunho e site_versoes: só administrador.
-- Linhas usadas: slug 'inicio' (html + css da página) e slug 'pacotes' (dados = categorias, pacotes e adicionais).

create table if not exists equipe.site_publicado (
  slug text primary key,
  html text,
  css text,
  dados jsonb,
  publicado_em timestamptz not null default now(),
  publicado_por uuid references auth.users (id) on delete set null
);

create table if not exists equipe.site_rascunho (
  slug text primary key,
  html text,
  css text,
  dados jsonb,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users (id) on delete set null
);

create table if not exists equipe.site_versoes (
  id bigserial primary key,
  slug text not null,
  html text,
  css text,
  dados jsonb,
  nota text,
  criado_em timestamptz not null default now(),
  criado_por uuid references auth.users (id) on delete set null
);
create index if not exists site_versoes_slug_idx on equipe.site_versoes (slug, criado_em desc);

alter table equipe.site_publicado enable row level security;
alter table equipe.site_rascunho enable row level security;
alter table equipe.site_versoes enable row level security;

create policy site_publicado_ler on equipe.site_publicado for select to anon, authenticated using (true);
create policy site_publicado_admin on equipe.site_publicado for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));

create policy site_rascunho_admin on equipe.site_rascunho for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));

create policy site_versoes_admin on equipe.site_versoes for all to authenticated
  using (equipe.tem_nivel('administrador')) with check (equipe.tem_nivel('administrador'));

-- Imagens enviadas pelo Construtor (bucket público "site"; só o administrador envia ou apaga). SVG fica de fora por segurança.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equipe-site', 'equipe-site', true, 3145728, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do nothing;

create policy equipe_site_imagens_admin_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'equipe-site' and equipe.tem_nivel('administrador'));
create policy equipe_site_imagens_admin_mudar on storage.objects for update to authenticated
  using (bucket_id = 'equipe-site' and equipe.tem_nivel('administrador'));
create policy equipe_site_imagens_admin_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'equipe-site' and equipe.tem_nivel('administrador'));
create policy equipe_site_imagens_admin_listar on storage.objects for select to authenticated
  using (bucket_id = 'equipe-site' and equipe.tem_nivel('administrador'));

-- ===== 006_perfis_email.sql =====
-- E-mail (Gmail) no cadastro de cada usuário da Área da Equipe.
-- O login continua sendo pelo nome de usuário; o e-mail é o contato da pessoa e fica em perfis.
alter table equipe.perfis add column if not exists email text;
alter table equipe.perfis drop constraint if exists perfis_email_formato;
alter table equipe.perfis add constraint perfis_email_formato check (email is null or email ~* '^[a-z0-9._%+-]+@(gmail|googlemail)\.com$');
create unique index if not exists perfis_email_unico on equipe.perfis (lower(email)) where email is not null;
