-- 017 · Contratos e Visão 360° do cliente
-- Contratos (projeto, recorrente, manutenção, suporte) com vigência, valor e renovação; um contrato vigente
-- converte o orçamentário em cliente. Os orçamentos são as propostas comerciais (equipe.propostas).
-- equipe.cliente_resumo(id) devolve os indicadores do cliente para quem tem Clientes, Vendas ou Financeiro.

create table if not exists equipe.contratos (
  id bigserial primary key,
  modulo text not null default 'bk' check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  numero text unique,
  cliente_id bigint not null references equipe.clientes(id) on delete restrict,
  proposta_id bigint references equipe.propostas(id) on delete set null,
  objeto text not null check (char_length(objeto) between 3 and 200),
  tipo text not null default 'projeto' check (tipo in ('projeto', 'recorrente', 'manutencao', 'suporte')),
  valor_total numeric(12,2) not null default 0 check (valor_total >= 0),
  valor_mensal numeric(12,2) not null default 0 check (valor_mensal >= 0),
  periodicidade text not null default 'unico' check (periodicidade in ('unico', 'mensal', 'trimestral', 'semestral', 'anual')),
  inicio date not null,
  fim date,
  renovacao_automatica boolean not null default false,
  aviso_previo_dias int not null default 30 check (aviso_previo_dias between 0 and 365),
  status text not null default 'vigente' check (status in ('rascunho', 'vigente', 'suspenso', 'encerrado', 'cancelado')),
  documento_url text check (documento_url is null or documento_url ~ '^https://'),
  observacoes text check (char_length(observacoes) <= 2000),
  criado_por uuid default auth.uid() references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  check (fim is null or fim >= inicio)
);
create index if not exists contratos_cliente on equipe.contratos (cliente_id, status);
create index if not exists contratos_fim on equipe.contratos (status, fim);

alter table equipe.contratos enable row level security;
drop policy if exists contratos_crm on equipe.contratos;
create policy contratos_crm on equipe.contratos for all to authenticated
  using (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo) or equipe.pode('financeiro', modulo))
  with check (equipe.pode('clientes', modulo) or equipe.pode('vendas', modulo) or equipe.pode('financeiro', modulo));
grant select, insert, update, delete on equipe.contratos to authenticated;
grant usage on sequence equipe.contratos_id_seq to authenticated;

-- Número sequencial por ano (CT-2026-001) e conversão do orçamentário em cliente.
create or replace function equipe.contratos_antes() returns trigger language plpgsql security definer set search_path = equipe, public as $$
declare v_ano text := to_char(coalesce(new.inicio, current_date), 'YYYY'); v_n int;
begin
  if new.numero is null or new.numero = '' then
    select coalesce(max(nullif(split_part(numero, '-', 3), '')::int), 0) + 1 into v_n
      from equipe.contratos where numero like 'CT-' || v_ano || '-%';
    new.numero := 'CT-' || v_ano || '-' || lpad(v_n::text, 3, '0');
  end if;
  new.atualizado_em := now();
  if new.status = 'vigente' then
    update equipe.clientes set status = 'ativo', contratado_em = coalesce(contratado_em, new.inicio),
           servico_contratado = coalesce(servico_contratado, new.objeto), atualizado_em = now()
     where id = new.cliente_id and status = 'lead';
  end if;
  return new;
end $$;
drop trigger if exists contratos_antes on equipe.contratos;
create trigger contratos_antes before insert or update on equipe.contratos for each row execute function equipe.contratos_antes();

-- Visão 360° do cliente.
create or replace function equipe.cliente_resumo(p_cliente bigint)
returns jsonb language plpgsql stable security definer set search_path = equipe, public as $$
declare c equipe.clientes; r jsonb;
begin
  select * into c from equipe.clientes where id = p_cliente;
  if c.id is null then return null; end if;
  if not (equipe.pode('clientes', c.modulo) or equipe.pode('vendas', c.modulo) or equipe.pode('financeiro', c.modulo)) then
    raise exception 'Sem acesso a este cliente.';
  end if;
  select jsonb_build_object(
    'orcamentos_emitidos', (select count(*) from equipe.propostas where cliente_id = c.id),
    'orcamentos_aceitos', (select count(*) from equipe.propostas where cliente_id = c.id and status = 'aceita'),
    'valor_orcado', (select coalesce(sum(total), 0) from equipe.propostas where cliente_id = c.id),
    'valor_orcado_aceito', (select coalesce(sum(total), 0) from equipe.propostas where cliente_id = c.id and status = 'aceita'),
    'contratos', (select count(*) from equipe.contratos where cliente_id = c.id and status <> 'cancelado' and status <> 'rascunho'),
    'valor_contratado', (select coalesce(sum(valor_total), 0) from equipe.contratos where cliente_id = c.id and status not in ('cancelado', 'rascunho')),
    'receita_recorrente_mensal', (select coalesce(sum(valor_mensal), 0) from equipe.contratos where cliente_id = c.id and status = 'vigente' and (fim is null or fim >= current_date)),
    'receita_realizada', (select coalesce(sum(coalesce(valor_pago, valor)), 0) from equipe.titulos where cliente_id = c.id and tipo = 'receber' and status = 'pago'),
    'a_receber', (select coalesce(sum(valor), 0) from equipe.titulos where cliente_id = c.id and tipo = 'receber' and status = 'aberto'),
    'em_atraso', (select coalesce(sum(valor), 0) from equipe.titulos where cliente_id = c.id and tipo = 'receber' and status = 'aberto' and vencimento < current_date),
    'cliente_desde', coalesce(c.contratado_em, (select min(inicio) from equipe.contratos where cliente_id = c.id and status not in ('cancelado', 'rascunho'))),
    'orcamentos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'titulo', p.titulo, 'total', p.total, 'status', p.status, 'criado_em', p.criado_em, 'validade', p.validade,
        'itens', (select string_agg(coalesce(i->>'descricao', i->>'nome', ''), ' · ') from jsonb_array_elements(coalesce(p.itens, '[]'::jsonb)) i)) order by p.criado_em desc)
        from equipe.propostas p where p.cliente_id = c.id), '[]'::jsonb),
    'lista_contratos', coalesce((select jsonb_agg(to_jsonb(k) - 'criado_por' order by k.inicio desc) from equipe.contratos k where k.cliente_id = c.id), '[]'::jsonb)
  ) into r;
  return r;
end $$;
revoke all on function equipe.cliente_resumo(bigint) from public, anon;
grant execute on function equipe.cliente_resumo(bigint) to authenticated;

-- Funções de gatilho não ficam expostas na API.
revoke all on function equipe.contratos_antes() from public, anon, authenticated;
revoke all on function equipe.ia_tocar() from public, anon, authenticated;
