-- 025: o convite interativo (/convite/, aberto pelo QR Code) conta quantas pessoas escanearam: medida 'convite'
-- em site_medicao, aceita por site_contar e somada por site__soma (aparece em Comunicação → Acessos do site).

alter table equipe.site_medicao drop constraint if exists site_medicao_medida_check;
alter table equipe.site_medicao add constraint site_medicao_medida_check check (medida in ('visita', 'aparelho', 'contato', 'orcamento', 'convite'));

create or replace function equipe.site_contar(p_site text, p_tipo text, p_ultima date default null)
returns void language plpgsql security definer set search_path to 'equipe', 'public' as $function$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; agora timestamptz := date_trunc('minute', now()); v integer; p text;
begin
  if p_site is null or p_site not in ('bk') or p_tipo is null or p_tipo not in ('visita', 'contato', 'orcamento', 'convite') then return; end if;
  insert into site_medicao_freio values (p_site, agora, 1)
    on conflict (site) do update set n = case when site_medicao_freio.minuto = agora then site_medicao_freio.n + 1 else 1 end, minuto = agora returning n into v;
  if v > 120 then return; end if;
  foreach p in array array['dia', 'semana', 'mes', 'semestre', 'ano'] loop
    insert into site_medicao values (p_site, p, site__inicio(p, hoje), p_tipo, 1)
      on conflict (site, periodo, inicio, medida) do update set n = site_medicao.n + 1;
    if p_tipo = 'visita' and (p_ultima is null or p_ultima < site__inicio(p, hoje)) then
      insert into site_medicao values (p_site, p, site__inicio(p, hoje), 'aparelho', 1)
        on conflict (site, periodo, inicio, medida) do update set n = site_medicao.n + 1;
    end if;
  end loop;
end $function$;

create or replace function equipe.site__soma(s text, p text, i date) returns jsonb
language sql stable set search_path to 'equipe', 'public' as $function$
  select jsonb_build_object('visitas', coalesce(sum(n) filter (where medida = 'visita'), 0), 'aparelhos', coalesce(sum(n) filter (where medida = 'aparelho'), 0),
    'contatos', coalesce(sum(n) filter (where medida = 'contato'), 0), 'orcamentos', coalesce(sum(n) filter (where medida = 'orcamento'), 0),
    'convites', coalesce(sum(n) filter (where medida = 'convite'), 0))
  from site_medicao where site = s and periodo = p and inicio = i $function$;
