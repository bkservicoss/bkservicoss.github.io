-- 026: painel do convite QR (Comunicação → Convite QR). Mede quem escaneou (convite), até que quadro cada pessoa
-- assistiu (convite_c1 a convite_c8), quem viu até o final (convite_fim) e quem tocou no WhatsApp pelo convite
-- (convite_zap). Só somas por período, nada de quem acessou.

alter table equipe.site_medicao drop constraint if exists site_medicao_medida_check;
alter table equipe.site_medicao add constraint site_medicao_medida_check
  check (medida in ('visita', 'aparelho', 'contato', 'orcamento') or medida ~ '^convite(_c[1-8]|_fim|_zap)?$');

create or replace function equipe.site_contar(p_site text, p_tipo text, p_ultima date default null)
returns void language plpgsql security definer set search_path to 'equipe', 'public' as $function$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; agora timestamptz := date_trunc('minute', now()); v integer; p text;
begin
  if p_site is null or p_site not in ('bk') or p_tipo is null
     or not (p_tipo in ('visita', 'contato', 'orcamento') or p_tipo ~ '^convite(_c[1-8]|_fim|_zap)?$') then return; end if;
  insert into site_medicao_freio values (p_site, agora, 1)
    on conflict (site) do update set n = case when site_medicao_freio.minuto = agora then site_medicao_freio.n + 1 else 1 end, minuto = agora returning n into v;
  if v > 300 then return; end if;
  foreach p in array array['dia', 'semana', 'mes', 'semestre', 'ano'] loop
    insert into site_medicao values (p_site, p, site__inicio(p, hoje), p_tipo, 1)
      on conflict (site, periodo, inicio, medida) do update set n = site_medicao.n + 1;
    if p_tipo = 'visita' and (p_ultima is null or p_ultima < site__inicio(p, hoje)) then
      insert into site_medicao values (p_site, p, site__inicio(p, hoje), 'aparelho', 1)
        on conflict (site, periodo, inicio, medida) do update set n = site_medicao.n + 1;
    end if;
  end loop;
end $function$;

-- Números do convite para o painel (mesma regra de acesso dos acessos do site).
create or replace function equipe.convite_numeros() returns jsonb
language plpgsql stable security definer set search_path to 'equipe', 'public' as $function$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not equipe.pode('comunicacao', 'bk') then raise exception 'Sem acesso aos números do convite.'; end if;
  return jsonb_build_object(
    'desde', (select min(inicio) from site_medicao where site = 'bk' and periodo = 'dia' and medida = 'convite'),
    'periodos', (select jsonb_agg(jsonb_build_object('periodo', x.p, 'inicio', x.i,
        'atual', (select coalesce(jsonb_object_agg(medida, n), '{}'::jsonb) from site_medicao where site = 'bk' and periodo = x.p and inicio = x.i and medida like 'convite%'),
        'antes', (select coalesce(jsonb_object_agg(medida, n), '{}'::jsonb) from site_medicao where site = 'bk' and periodo = x.p and inicio = site__inicio(x.p, x.i - 1) and medida like 'convite%'))
        order by x.o)
      from (select p, o, site__inicio(p, hoje) i from unnest(array['dia', 'semana', 'mes', 'semestre', 'ano']) with ordinality u(p, o)) x),
    'dias', (select coalesce(jsonb_agg(jsonb_build_object('dia', g::date,
        'escanearam', coalesce((select n from site_medicao where site = 'bk' and periodo = 'dia' and inicio = g::date and medida = 'convite'), 0),
        'final', coalesce((select n from site_medicao where site = 'bk' and periodo = 'dia' and inicio = g::date and medida = 'convite_fim'), 0),
        'whatsapp', coalesce((select n from site_medicao where site = 'bk' and periodo = 'dia' and inicio = g::date and medida = 'convite_zap'), 0)) order by g), '[]'::jsonb)
      from generate_series(hoje - 29, hoje, interval '1 day') g));
end $function$;
revoke execute on function equipe.convite_numeros() from public, anon;
grant execute on function equipe.convite_numeros() to authenticated;
