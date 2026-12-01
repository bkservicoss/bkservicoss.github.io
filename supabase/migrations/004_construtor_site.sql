-- Construtor de Sites: conteúdo editável da landing page.
-- site_publicado: o que o público vê (leitura aberta). site_rascunho e site_versoes: só administrador.
-- Linhas usadas: slug 'inicio' (html + css da página) e slug 'pacotes' (dados = categorias, pacotes e adicionais).

create table if not exists public.site_publicado (
  slug text primary key,
  html text,
  css text,
  dados jsonb,
  publicado_em timestamptz not null default now(),
  publicado_por uuid references auth.users (id) on delete set null
);

create table if not exists public.site_rascunho (
  slug text primary key,
  html text,
  css text,
  dados jsonb,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references auth.users (id) on delete set null
);

create table if not exists public.site_versoes (
  id bigserial primary key,
  slug text not null,
  html text,
  css text,
  dados jsonb,
  nota text,
  criado_em timestamptz not null default now(),
  criado_por uuid references auth.users (id) on delete set null
);
create index if not exists site_versoes_slug_idx on public.site_versoes (slug, criado_em desc);

alter table public.site_publicado enable row level security;
alter table public.site_rascunho enable row level security;
alter table public.site_versoes enable row level security;

create policy site_publicado_ler on public.site_publicado for select to anon, authenticated using (true);
create policy site_publicado_admin on public.site_publicado for all to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));

create policy site_rascunho_admin on public.site_rascunho for all to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));

create policy site_versoes_admin on public.site_versoes for all to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));

-- Imagens enviadas pelo Construtor (bucket público "site"; só o administrador envia ou apaga). SVG fica de fora por segurança.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 3145728, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do nothing;

create policy site_imagens_admin_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and public.tem_nivel('administrador'));
create policy site_imagens_admin_mudar on storage.objects for update to authenticated
  using (bucket_id = 'site' and public.tem_nivel('administrador'));
create policy site_imagens_admin_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'site' and public.tem_nivel('administrador'));
create policy site_imagens_admin_listar on storage.objects for select to authenticated
  using (bucket_id = 'site' and public.tem_nivel('administrador'));
