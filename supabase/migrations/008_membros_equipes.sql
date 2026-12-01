-- Membros e equipes (banco integrado BK Serviços & Sistemas).
-- Cada pessoa tem UM login (usuario@usuarios.bkservicoss.app) e pode estar em uma ou várias equipes:
-- BK (área equipe), Storyworks (área storyworks), WebBuilder (área webbuilder) e, depois, iLerta.
-- O cadastro é central, na Área da Equipe (função equipe-admin); o nível é escolhido por equipe
-- e gravado no perfis da área correspondente. Novo nível em todas as áreas: vendedor.

-- ---------- cadastro central das pessoas ----------
create table if not exists equipe.pessoas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  login text not null unique,
  email text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table equipe.pessoas drop constraint if exists pessoas_email_formato;
alter table equipe.pessoas add constraint pessoas_email_formato check (email is null or email ~* '^[a-z0-9._%+-]+@(gmail|googlemail)\.com$');
create unique index if not exists pessoas_email_unico on equipe.pessoas (lower(email)) where email is not null;
alter table equipe.pessoas enable row level security;
create policy pessoas_admin_ler on equipe.pessoas for select to authenticated using (equipe.tem_nivel('administrador'));
-- escrita só pela função equipe-admin (service_role)

-- ---------- nível vendedor ----------
alter table equipe.perfis drop constraint if exists perfis_nivel_check;
alter table equipe.perfis add constraint perfis_nivel_check check (nivel in ('administrador', 'escritor', 'treinador', 'financeiro', 'vendedor'));
alter table storyworks.perfis drop constraint if exists perfis_nivel_check;
alter table storyworks.perfis add constraint perfis_nivel_check check (nivel in ('administrador', 'escritor', 'treinador', 'financeiro', 'vendedor'));
alter table webbuilder.perfis drop constraint if exists perfis_nivel_check;
alter table webbuilder.perfis add constraint perfis_nivel_check check (nivel in ('administrador', 'desenvolvedor', 'modelista', 'financeiro', 'vendedor'));

-- Vendedor: vê e cadastra clientes da própria equipe e cuida dos orçamentos dela.
drop policy if exists clientes_ler on equipe.cad_clientes;
create policy clientes_ler on equipe.cad_clientes for select to authenticated
  using (equipe.tem_nivel('administrador', 'escritor', 'treinador', 'financeiro', 'vendedor'));
create policy clientes_vendedor on equipe.cad_clientes for insert to authenticated with check (equipe.tem_nivel('vendedor'));
create policy clientes_vendedor_mudar on equipe.cad_clientes for update to authenticated
  using (equipe.tem_nivel('vendedor')) with check (equipe.tem_nivel('vendedor'));
create policy orcamentos_vendedor_ler on equipe.orcamentos for select to authenticated using (equipe.tem_nivel('vendedor'));
create policy orcamentos_vendedor_mudar on equipe.orcamentos for update to authenticated
  using (equipe.tem_nivel('vendedor')) with check (equipe.tem_nivel('vendedor'));

drop policy if exists clientes_ler on storyworks.cad_clientes;
create policy clientes_ler on storyworks.cad_clientes for select to authenticated
  using (storyworks.tem_nivel('administrador', 'escritor', 'treinador', 'financeiro', 'vendedor'));
create policy clientes_vendedor on storyworks.cad_clientes for insert to authenticated with check (storyworks.tem_nivel('vendedor'));
create policy clientes_vendedor_mudar on storyworks.cad_clientes for update to authenticated
  using (storyworks.tem_nivel('vendedor')) with check (storyworks.tem_nivel('vendedor'));
create policy orcamentos_vendedor_ler on storyworks.orcamentos for select to authenticated using (storyworks.tem_nivel('vendedor'));
create policy orcamentos_vendedor_mudar on storyworks.orcamentos for update to authenticated
  using (storyworks.tem_nivel('vendedor')) with check (storyworks.tem_nivel('vendedor'));

drop policy if exists clientes_ler on webbuilder.cad_clientes;
create policy clientes_ler on webbuilder.cad_clientes for select to authenticated
  using (webbuilder.tem_nivel('administrador', 'desenvolvedor', 'modelista', 'financeiro', 'vendedor'));
create policy clientes_vendedor on webbuilder.cad_clientes for insert to authenticated with check (webbuilder.tem_nivel('vendedor'));
create policy clientes_vendedor_mudar on webbuilder.cad_clientes for update to authenticated
  using (webbuilder.tem_nivel('vendedor')) with check (webbuilder.tem_nivel('vendedor'));
create policy orcamentos_vendedor_ler on webbuilder.orcamentos for select to authenticated using (webbuilder.tem_nivel('vendedor'));
create policy orcamentos_vendedor_mudar on webbuilder.orcamentos for update to authenticated
  using (webbuilder.tem_nivel('vendedor')) with check (webbuilder.tem_nivel('vendedor'));

-- O botão Administrativo aparece para o vendedor (lá ele vê só Orçamentos e Clientes).
update equipe.caminhos set niveis = array['administrador','vendedor'] where destino = 'administrativo' and sistema;
update storyworks.caminhos set niveis = array['administrador','vendedor'] where destino = 'administrativo' and sistema;
update webbuilder.caminhos set niveis = array['administrador','vendedor'] where destino = 'administrativo' and sistema;

-- ---------- lista de membros com as equipes de cada um (só o administrador da BK) ----------
create or replace function equipe.membros()
returns table (user_id uuid, nome text, login text, email text, ativo boolean, criado_em timestamptz,
               nivel_bk text, nivel_storyworks text, nivel_webbuilder text, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = equipe, public as $$
begin
  if not equipe.tem_nivel('administrador') then
    raise exception 'Somente o administrador da Área da Equipe vê os membros.' using errcode = '42501';
  end if;
  return query
    select p.user_id, p.nome, p.login, p.email, p.ativo, p.criado_em,
           e.nivel, s.nivel, w.nivel,
           greatest(e.ultimo_acesso, s.ultimo_acesso, w.ultimo_acesso)
      from equipe.pessoas p
      left join equipe.perfis e on e.user_id = p.user_id
      left join storyworks.perfis s on s.user_id = p.user_id
      left join webbuilder.perfis w on w.user_id = p.user_id
     order by p.nome;
end;
$$;
revoke all on function equipe.membros() from public, anon;
grant execute on function equipe.membros() to authenticated;

-- Os painéis da Storyworks e do WebBuilder não criam mais administradores sozinhos: o cadastro é central.
delete from storyworks.segredos where chave = 'codigo_instalacao';
delete from webbuilder.segredos where chave = 'codigo_instalacao';
