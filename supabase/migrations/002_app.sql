-- App da BK Serviços & Sistemas: usuários e níveis, clientes, referências (pseudônimos), textos,
-- financeiro, Designer (caminhos e textos editáveis) e configuração da IA.
-- Escritas sensíveis (usuários, volumes, fichas, textos gerados, chaves) passam pelas
-- Edge Functions com a service_role; o site só faz o que as políticas abaixo permitem.

-- ---------- níveis ----------
create table if not exists public.perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  login text not null unique,
  nivel text not null check (nivel in ('administrador', 'escritor', 'treinador', 'financeiro')),
  ativo boolean not null default true,
  cliente_id bigint,
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now()
);

create or replace function public.nivel_atual() returns text
language sql stable security definer set search_path = public as $$
  select nivel from public.perfis where user_id = auth.uid() and ativo
$$;

create or replace function public.tem_nivel(variadic niveis text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.nivel_atual() = any (niveis), false)
$$;

revoke all on function public.nivel_atual() from public, anon;
revoke all on function public.tem_nivel(text[]) from public, anon;
grant execute on function public.nivel_atual() to authenticated;
grant execute on function public.tem_nivel(text[]) to authenticated;

-- ---------- clientes cadastrados ----------
create table if not exists public.cad_clientes (
  id bigserial primary key,
  nome text not null,
  discord text,
  servidor text,
  jogo text,
  contato text,
  observacoes text,
  criado_em timestamptz not null default now()
);
alter table public.perfis add constraint perfis_cliente_fk foreign key (cliente_id) references public.cad_clientes (id) on delete set null;

-- ---------- referências ----------
create table if not exists public.pseudonimos (
  id bigserial primary key,
  nome text not null,
  foco text,                         -- o que aprender com ele
  ficha jsonb,                       -- ficha de RPG gerada pela IA
  ficha_em timestamptz,
  criado_em timestamptz not null default now()
);

create table if not exists public.volumes (
  id bigserial primary key,
  pseudonimo_id bigint not null references public.pseudonimos (id) on delete cascade,
  numero int not null,
  paginas int,
  tecnicas text,                     -- só o que a IA aprendeu; nunca o texto do PDF
  contribuicao text check (contribuicao in ('alta', 'media', 'baixa')),
  status text not null default 'estudando' check (status in ('estudando', 'pronto', 'erro')),
  criado_em timestamptz not null default now(),
  unique (pseudonimo_id, numero)
);

-- ---------- textos ----------
create table if not exists public.textos (
  id bigserial primary key,
  autor_id uuid references auth.users (id) on delete set null,
  cliente_id bigint references public.cad_clientes (id) on delete set null,
  pseudonimo_id bigint references public.pseudonimos (id) on delete set null,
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
create table if not exists public.lancamentos (
  id bigserial primary key,
  tipo text not null check (tipo in ('venda', 'entrada', 'retirada', 'despesa')),
  data date not null default current_date,
  descricao text not null,
  categoria text,
  cliente_id bigint references public.cad_clientes (id) on delete set null,
  valor numeric(10, 2) not null check (valor >= 0),
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists public.fechamentos (
  data date primary key,
  esperado numeric(10, 2) not null,
  informado numeric(10, 2) not null,
  observacao text,
  criado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now()
);

-- ---------- Designer ----------
create table if not exists public.caminhos (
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

create table if not exists public.textos_ui (
  chave text primary key,
  valor text not null
);

-- ---------- configuração da IA (só as Edge Functions leem) ----------
create table if not exists public.segredos (
  chave text primary key,
  valor text not null,
  atualizado_em timestamptz not null default now()
);

-- ---------- RLS ----------
alter table public.perfis enable row level security;
alter table public.cad_clientes enable row level security;
alter table public.pseudonimos enable row level security;
alter table public.volumes enable row level security;
alter table public.textos enable row level security;
alter table public.lancamentos enable row level security;
alter table public.fechamentos enable row level security;
alter table public.caminhos enable row level security;
alter table public.textos_ui enable row level security;
alter table public.segredos enable row level security;

create policy perfis_ler on public.perfis for select to authenticated
  using (user_id = auth.uid() or public.tem_nivel('administrador'));

create policy clientes_ler on public.cad_clientes for select to authenticated
  using (public.tem_nivel('administrador', 'escritor', 'treinador', 'financeiro'));
create policy clientes_admin on public.cad_clientes for all to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));

create policy pseudonimos_ler on public.pseudonimos for select to authenticated
  using (public.tem_nivel('administrador', 'escritor', 'treinador'));
create policy pseudonimos_editar on public.pseudonimos for all to authenticated
  using (public.tem_nivel('administrador', 'treinador')) with check (public.tem_nivel('administrador', 'treinador'));

create policy volumes_ler on public.volumes for select to authenticated
  using (public.tem_nivel('administrador', 'treinador'));
create policy volumes_apagar on public.volumes for delete to authenticated
  using (public.tem_nivel('administrador', 'treinador'));

create policy textos_ler on public.textos for select to authenticated
  using (autor_id = auth.uid() or public.tem_nivel('administrador'));
create policy textos_status on public.textos for update to authenticated
  using (autor_id = auth.uid() or public.tem_nivel('administrador'))
  with check (autor_id = auth.uid() or public.tem_nivel('administrador'));

create policy lancamentos_fin on public.lancamentos for all to authenticated
  using (public.tem_nivel('administrador', 'financeiro')) with check (public.tem_nivel('administrador', 'financeiro'));
create policy fechamentos_fin on public.fechamentos for all to authenticated
  using (public.tem_nivel('administrador', 'financeiro')) with check (public.tem_nivel('administrador', 'financeiro'));

-- vendas do bot da loja (tabela pedidos, da migração 001)
create policy pedidos_fin on public.pedidos for select to authenticated
  using (public.tem_nivel('administrador', 'financeiro'));

create policy caminhos_ler on public.caminhos for select to authenticated using (true);
create policy caminhos_admin on public.caminhos for all to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));
create policy textos_ui_ler on public.textos_ui for select to anon, authenticated using (true);
create policy textos_ui_admin on public.textos_ui for all to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));
-- segredos: sem políticas (só service_role)

-- ---------- conteúdo inicial do Designer ----------
insert into public.caminhos (titulo, descricao, icone, cor, destino, niveis, ordem, sistema) values
  ('Redator', 'Gere textos a partir do prompt, do cliente e da referência escolhida.', 'pena', '#E47800', 'redator', array['administrador','escritor','treinador'], 10, true),
  ('Referências', 'Treine a IA com PDFs organizados por pseudônimo e veja a ficha de cada um.', 'livro', '#23415E', 'referencias', array['administrador','treinador'], 20, true),
  ('Financeiro', 'Painel de gestão, vendas, caixa, despesas e resultado do mês.', 'moeda', '#2F6B45', 'financeiro', array['administrador','financeiro'], 30, true),
  ('Administrativo', 'Clientes, acessos com login e senha, níveis de usuário e IA.', 'chave', '#1A1A1A', 'administrativo', array['administrador'], 40, true),
  ('Designer', 'Botões, ícones e textos do início e do login.', 'pincel', '#A85400', 'designer', array['administrador'], 50, true)
on conflict do nothing;

insert into public.textos_ui (chave, valor) values
  ('login_titulo', 'ÁREA DA EQUIPE'),
  ('login_subtitulo', 'Entre com seu usuário e senha.'),
  ('login_rodape', 'Acesso liberado pela administração da BK Serviços & Sistemas.'),
  ('inicio_titulo', 'ÁREA DA EQUIPE'),
  ('inicio_subtitulo', 'Escolha uma área para começar.'),
  ('rodape', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas')
on conflict (chave) do nothing;

insert into public.segredos (chave, valor) values ('ia_provedor', 'gemini') on conflict (chave) do nothing;
