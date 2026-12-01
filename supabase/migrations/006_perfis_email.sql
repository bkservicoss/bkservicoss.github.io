-- E-mail (Gmail) no cadastro de cada usuário da Área da Equipe.
-- O login continua sendo pelo nome de usuário; o e-mail é o contato da pessoa e fica em perfis.
alter table public.perfis add column if not exists email text;
alter table public.perfis drop constraint if exists perfis_email_formato;
alter table public.perfis add constraint perfis_email_formato check (email is null or email ~* '^[a-z0-9._%+-]+@(gmail|googlemail)\.com$');
create unique index if not exists perfis_email_unico on public.perfis (lower(email)) where email is not null;
