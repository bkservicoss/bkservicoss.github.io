-- 024: base de concorrentes (como clientes e orçamentários): a lista de perfis observados vira equipe.concorrentes,
-- com ficha completa da empresa (dados públicos), presença digital, análise e histórico. Mesmo acesso da área Concorrência.

alter table if exists equipe.concorrencia_perfis rename to concorrentes;
alter policy concorrencia_perfis_area on equipe.concorrentes rename to concorrentes_area;

alter table equipe.concorrentes
  add column if not exists cnpj text check (cnpj is null or cnpj ~ '^[0-9]{14}$'),
  add column if not exists razao_social text check (char_length(razao_social) <= 160),
  add column if not exists segmento text check (char_length(segmento) <= 120),
  add column if not exists servicos text check (char_length(servicos) <= 1000),
  add column if not exists bairro text check (char_length(bairro) <= 80),
  add column if not exists uf text default 'ES' check (uf is null or char_length(uf) = 2),
  add column if not exists porte text check (porte is null or porte in ('MEI', 'ME', 'EPP', 'Demais')),
  add column if not exists abertura date,
  add column if not exists telefone text check (char_length(telefone) <= 30),
  add column if not exists email text check (char_length(email) <= 200),
  add column if not exists tiktok text check (char_length(tiktok) <= 120),
  add column if not exists youtube text check (youtube is null or youtube ~* '^https?://'),
  add column if not exists linkedin text check (linkedin is null or linkedin ~* '^https?://'),
  add column if not exists tem_google boolean,
  add column if not exists seguidores int check (seguidores is null or seguidores >= 0),
  add column if not exists publico text check (char_length(publico) <= 500),
  add column if not exists pontos_fortes text check (char_length(pontos_fortes) <= 1500),
  add column if not exists pontos_fracos text check (char_length(pontos_fracos) <= 1500),
  add column if not exists como_vende text check (char_length(como_vende) <= 1500),
  add column if not exists ameaca text check (ameaca is null or ameaca in ('alta', 'media', 'baixa')),
  add column if not exists observacoes text check (char_length(observacoes) <= 2000),
  add column if not exists historico jsonb not null default '[]'::jsonb,
  add column if not exists ultima_analise date,
  add column if not exists atualizado_em timestamptz not null default now();
create unique index if not exists concorrentes_cnpj_unico on equipe.concorrentes (cnpj) where cnpj is not null;

create or replace function equipe.concorrentes_tocar() returns trigger language plpgsql set search_path = equipe, public as $$
begin new.atualizado_em := now(); return new; end $$;
revoke execute on function equipe.concorrentes_tocar() from public, anon, authenticated;
drop trigger if exists concorrentes_tocar on equipe.concorrentes;
create trigger concorrentes_tocar before update on equipe.concorrentes for each row execute function equipe.concorrentes_tocar();
