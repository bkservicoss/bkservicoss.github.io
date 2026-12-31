-- 027: Prospecção separa as empresas pela situação do site.
-- Sem site / site em dia / desatualizado há mais de 6 meses / desatualizado há mais de 1 ano / data a conferir.
-- A situação é calculada na hora (pela data de hoje), a partir de site_atualizado_em: a coluna guarda a
-- última atualização percebida no site, e site_evidencia diz de onde a data saiu (último post, "© 2023" no rodapé etc.).

alter table equipe.prospects
  add column if not exists site_atualizado_em date,
  add column if not exists site_conferido_em date,
  add column if not exists site_evidencia text;

do $$ begin
  alter table equipe.prospects add constraint prospects_site_evidencia_tam check (char_length(site_evidencia) <= 300);
exception when duplicate_object then null; end $$;

create index if not exists prospects_site_atualizado_idx on equipe.prospects (site_atualizado_em);

-- Situação do site de um prospect, para relatórios e para a rotina do Prospector.
create or replace function equipe.prospect_situacao_site(p equipe.prospects)
returns text language sql stable set search_path = '' as $$
  select case
    when p.tem_site is false or (p.tem_site is null and p.site is null) then 'sem_site'
    when p.site_atualizado_em is null then 'a_conferir'
    when p.site_atualizado_em < current_date - interval '1 year' then 'desatualizado_1a'
    when p.site_atualizado_em < current_date - interval '6 months' then 'desatualizado_6m'
    else 'em_dia'
  end
$$;

comment on column equipe.prospects.site_atualizado_em is 'Última atualização percebida no site da empresa (data de post, notícia, copyright, cardápio datado).';
comment on column equipe.prospects.site_evidencia is 'De onde saiu a data de site_atualizado_em (ex.: "último post do blog em 03/2025").';
comment on function equipe.prospect_situacao_site(equipe.prospects) is 'sem_site | a_conferir | em_dia | desatualizado_6m | desatualizado_1a';
