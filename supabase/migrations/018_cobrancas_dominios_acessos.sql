-- 018 · Cobrança dos contratos, domínios, motivo de perda, cadastro completo, propostas da Empresa de IA,
-- controle de alertas e medição de acessos do site.
-- Dados de clientes (nomes de contato, documentos, endereços, domínios) entram direto no banco, nunca neste arquivo.

-- Cadastro completo (contrato formal e nota fiscal).
alter table equipe.clientes
  add column if not exists razao_social text check (char_length(razao_social) <= 160),
  add column if not exists cep text check (char_length(cep) <= 9),
  add column if not exists logradouro text check (char_length(logradouro) <= 160),
  add column if not exists numero text check (char_length(numero) <= 20),
  add column if not exists complemento text check (char_length(complemento) <= 80),
  add column if not exists bairro text check (char_length(bairro) <= 80);

-- Motivo de perda dos orçamentos recusados.
alter table equipe.propostas
  add column if not exists motivo_recusa text check (motivo_recusa in ('preco', 'prazo', 'concorrencia', 'escopo', 'sem_orcamento', 'sem_resposta', 'adiado', 'outro')),
  add column if not exists motivo_detalhe text check (char_length(motivo_detalhe) <= 500);

-- Cobrança automática: títulos a receber gerados a partir do contrato.
alter table equipe.titulos add column if not exists contrato_id bigint references equipe.contratos(id) on delete set null;
create index if not exists titulos_contrato on equipe.titulos (contrato_id);

create or replace function equipe.contrato_gerar_cobrancas(p_contrato bigint)
returns int language plpgsql security definer set search_path = equipe, public as $$
declare
  k equipe.contratos;
  passo interval; meses int; fim date; d date; n int := 0; total int; i int := 0; valor numeric(12,2);
begin
  select * into k from equipe.contratos where id = p_contrato;
  if k.id is null then raise exception 'Contrato não encontrado.'; end if;
  if not equipe.pode('financeiro', k.modulo) then raise exception 'Só o Financeiro gera cobranças.'; end if;
  if k.status <> 'vigente' then raise exception 'Só contratos vigentes geram cobranças.'; end if;
  if k.periodicidade = 'unico' then
    if k.valor_total <= 0 then raise exception 'Informe o valor total do contrato.'; end if;
    if not exists (select 1 from equipe.titulos where contrato_id = k.id) then
      insert into equipe.titulos (modulo, tipo, descricao, cliente_id, proposta_id, contrato_id, valor, vencimento, status, recorrente, parcela, criado_por)
      values (k.modulo, 'receber', left(k.numero || ' · ' || k.objeto, 200), k.cliente_id, k.proposta_id, k.id, k.valor_total, k.inicio, 'aberto', false, '1/1', auth.uid());
      n := 1;
    end if;
    return n;
  end if;
  meses := case k.periodicidade when 'mensal' then 1 when 'trimestral' then 3 when 'semestral' then 6 else 12 end;
  passo := make_interval(months => meses);
  fim := coalesce(k.fim, (k.inicio + interval '12 months' - interval '1 day')::date);
  total := greatest(1, ceil((extract(year from age(fim + 1, k.inicio)) * 12 + extract(month from age(fim + 1, k.inicio))) / meses)::int);
  valor := case when k.valor_mensal > 0 then k.valor_mensal * meses else round(k.valor_total / total, 2) end;
  if valor <= 0 then raise exception 'Informe o valor mensal ou o valor total do contrato.'; end if;
  d := k.inicio;
  while d <= fim loop
    i := i + 1;
    if not exists (select 1 from equipe.titulos where contrato_id = k.id and vencimento = d) then
      insert into equipe.titulos (modulo, tipo, descricao, cliente_id, proposta_id, contrato_id, valor, vencimento, status, recorrente, parcela, criado_por)
      values (k.modulo, 'receber', left(k.numero || ' · ' || k.objeto, 200), k.cliente_id, k.proposta_id, k.id, valor, d, 'aberto', true, i || '/' || total, auth.uid());
      n := n + 1;
    end if;
    d := (d + passo)::date;
  end loop;
  return n;
end $$;
revoke all on function equipe.contrato_gerar_cobrancas(bigint) from public, anon;
grant execute on function equipe.contrato_gerar_cobrancas(bigint) to authenticated;

-- Domínios (Registro.br) dos clientes e da própria BK (cliente_id vazio = domínio da BK).
create table if not exists equipe.dominios (
  id bigserial primary key,
  modulo text not null default 'bk' check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  cliente_id bigint references equipe.clientes(id) on delete set null,
  dominio text not null unique check (dominio ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  registrador text not null default 'Registro.br' check (char_length(registrador) <= 60),
  titular text check (char_length(titular) <= 160),
  vencimento date not null,
  renovacao_automatica boolean not null default false,
  status text not null default 'ativo' check (status in ('ativo', 'expirado', 'transferido', 'cancelado')),
  observacoes text check (char_length(observacoes) <= 1000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists dominios_venc on equipe.dominios (status, vencimento);
alter table equipe.dominios enable row level security;
drop policy if exists dominios_crm on equipe.dominios;
create policy dominios_crm on equipe.dominios for all to authenticated
  using (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo) or equipe.pode('financeiro', modulo))
  with check (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo) or equipe.pode('financeiro', modulo));
grant select, insert, update, delete on equipe.dominios to authenticated;
grant usage on sequence equipe.dominios_id_seq to authenticated;

-- Alertas já enviados pela rotina diária (para não repetir o mesmo aviso).
create table if not exists equipe.alertas_enviados (
  tipo text not null check (tipo in ('dominio', 'contrato')),
  ref_id bigint not null,
  marco text not null,
  enviado_em timestamptz not null default now(),
  primary key (tipo, ref_id, marco)
);
alter table equipe.alertas_enviados enable row level security;
revoke all on equipe.alertas_enviados from anon, authenticated;

-- Propostas feitas pela Empresa de IA viram orçamento ao serem aprovadas.
alter table equipe.ia_tarefas
  add column if not exists dados jsonb not null default '{}'::jsonb,
  add column if not exists proposta_id bigint references equipe.propostas(id) on delete set null;

create or replace function equipe.ia_decidir(p_id uuid, p_acao text, p_comentario text default null)
returns void language plpgsql security definer set search_path = equipe, public as $$
declare t equipe.ia_tarefas; o jsonb; v_prop bigint; v_total numeric;
begin
  if not equipe.pode('empresa', 'bk') then raise exception 'Sem acesso à Empresa de IA.'; end if;
  select * into t from equipe.ia_tarefas where id = p_id for update;
  if t.id is null then raise exception 'Tarefa não encontrada.'; end if;
  if p_acao = 'aprovar' and t.status = 'pronta' then
    o := t.dados->'orcamento';
    if o is not null and jsonb_typeof(o->'itens') = 'array' and jsonb_array_length(o->'itens') > 0 and t.cliente_id is not null and t.proposta_id is null then
      select coalesce(sum(greatest(coalesce((i->>'qtd')::numeric, 1), 0) * greatest(coalesce((i->>'valor')::numeric, 0), 0)), 0) into v_total
        from jsonb_array_elements(o->'itens') i;
      insert into equipe.propostas (modulo, titulo, cliente_id, itens, desconto, total, validade, condicoes, status, criado_por)
      values ('bk', left(coalesce(nullif(o->>'titulo', ''), t.titulo), 200), t.cliente_id,
              (select jsonb_agg(jsonb_build_object('descricao', left(coalesce(i->>'descricao', ''), 200), 'qtd', coalesce((i->>'qtd')::numeric, 1), 'valor', coalesce((i->>'valor')::numeric, 0))) from jsonb_array_elements(o->'itens') i),
              0, v_total, coalesce((o->>'validade')::date, current_date + 15), left(o->>'condicoes', 2000), 'rascunho', auth.uid())
      returning id into v_prop;
    end if;
    update equipe.ia_tarefas set status = 'aprovada', decidido_em = now(), proposta_id = coalesce(v_prop, proposta_id),
      historico = historico || jsonb_build_object('quando', now(), 'evento', 'aprovada', 'por', auth.uid(), 'proposta', v_prop) where id = p_id;
  elsif p_acao = 'devolver' and t.status in ('pronta', 'erro') then
    if coalesce(trim(p_comentario), '') = '' then raise exception 'Diga o que precisa mudar.'; end if;
    update equipe.ia_tarefas set status = 'na_fila', rodada = rodada + 1, comentario = trim(p_comentario),
      iniciado_em = null, concluido_em = null,
      historico = historico || jsonb_build_object('quando', now(), 'evento', 'devolvida', 'por', auth.uid(), 'comentario', trim(p_comentario)) where id = p_id;
  elsif p_acao = 'cancelar' and t.status in ('na_fila', 'pronta', 'erro') then
    update equipe.ia_tarefas set status = 'cancelada', decidido_em = now(),
      historico = historico || jsonb_build_object('quando', now(), 'evento', 'cancelada', 'por', auth.uid()) where id = p_id;
  else
    raise exception 'Essa ação não vale para uma tarefa neste estado.';
  end if;
end $$;

-- Medição de acessos dos sites da BK (como no painel do LucasCell): só somas por período, sem identificar ninguém.
--   visita = cada vez que alguém abre o site (uma por sessão) · aparelho = aparelhos diferentes no período
--   contato = toque em botão de WhatsApp · orcamento = pedido de orçamento enviado pelo formulário
create table if not exists equipe.site_medicao (
  site text not null check (site ~ '^[a-z0-9-]{2,30}$'),
  periodo text not null check (periodo in ('dia', 'semana', 'mes', 'semestre', 'ano')),
  inicio date not null,
  medida text not null check (medida in ('visita', 'aparelho', 'contato', 'orcamento')),
  n integer not null default 0,
  primary key (site, periodo, inicio, medida)
);
create table if not exists equipe.site_medicao_freio (site text primary key, minuto timestamptz not null, n integer not null);
alter table equipe.site_medicao enable row level security;
alter table equipe.site_medicao_freio enable row level security;
revoke all on equipe.site_medicao, equipe.site_medicao_freio from anon, authenticated;

create or replace function equipe.site__inicio(p text, d date) returns date language sql immutable set search_path = equipe, public
as $$ select case p when 'dia' then d when 'semana' then date_trunc('week', d)::date when 'mes' then date_trunc('month', d)::date
  when 'semestre' then make_date(extract(year from d)::int, case when extract(month from d) <= 6 then 1 else 7 end, 1)
  when 'ano' then date_trunc('year', d)::date end $$;

create or replace function equipe.site_contar(p_site text, p_tipo text, p_ultima date default null) returns void
language plpgsql security definer set search_path = equipe, public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; agora timestamptz := date_trunc('minute', now()); v integer; p text;
begin
  if p_site is null or p_site not in ('bk') or p_tipo is null or p_tipo not in ('visita', 'contato', 'orcamento') then return; end if;
  -- freio: no máximo 120 registros por minuto por site, para ninguém inflar os números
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
end $$;

create or replace function equipe.site__soma(s text, p text, i date) returns jsonb language sql stable set search_path = equipe, public
as $$ select jsonb_build_object('visitas', coalesce(sum(n) filter (where medida = 'visita'), 0), 'aparelhos', coalesce(sum(n) filter (where medida = 'aparelho'), 0),
  'contatos', coalesce(sum(n) filter (where medida = 'contato'), 0), 'orcamentos', coalesce(sum(n) filter (where medida = 'orcamento'), 0))
  from site_medicao where site = s and periodo = p and inicio = i $$;

create or replace function equipe.site_numeros(p_site text) returns jsonb language plpgsql stable security definer set search_path = equipe, public as $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if not equipe.pode('comunicacao', 'bk') then raise exception 'Sem acesso aos números do site.'; end if;
  return jsonb_build_object(
    'desde', (select min(inicio) from site_medicao where site = p_site and periodo = 'dia'),
    'periodos', (select jsonb_agg(jsonb_build_object('periodo', x.p, 'inicio', x.i, 'atual', site__soma(p_site, x.p, x.i), 'antes', site__soma(p_site, x.p, site__inicio(x.p, x.i - 1))) order by x.o)
      from (select p, o, site__inicio(p, hoje) i from unnest(array['dia', 'semana', 'mes', 'semestre', 'ano']) with ordinality u(p, o)) x),
    'dias', (select coalesce(jsonb_agg(jsonb_build_object('dia', g::date, 'visitas', coalesce((select n from site_medicao where site = p_site and periodo = 'dia' and inicio = g::date and medida = 'visita'), 0),
        'contatos', coalesce((select n from site_medicao where site = p_site and periodo = 'dia' and inicio = g::date and medida = 'contato'), 0)) order by g), '[]'::jsonb)
      from generate_series(hoje - 29, hoje, interval '1 day') g));
end $$;

revoke all on function equipe.site__inicio(text, date), equipe.site__soma(text, text, date) from public, anon, authenticated;
revoke all on function equipe.site_contar(text, text, date), equipe.site_numeros(text) from public;
grant execute on function equipe.site_contar(text, text, date) to anon, authenticated;
grant execute on function equipe.site_numeros(text) to authenticated;
revoke all on function equipe.site_numeros(text) from anon;
