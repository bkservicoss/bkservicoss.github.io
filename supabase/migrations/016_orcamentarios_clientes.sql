-- 016 · Orçamentários e Clientes
-- O CRM (equipe.clientes) passa a ter duas bases: Orçamentários (status 'lead': pediram orçamento e ainda não
-- contrataram) e Clientes (status 'ativo'/'inativo': contrataram um serviço). Um orçamentário vira cliente ao contratar.
-- Ao delegar uma tarefa na Empresa de IA (ex.: proposta da Redatora de propostas), os dados do orçamentário ficam salvos aqui e a
-- tarefa guarda o vínculo (ia_tarefas.cliente_id).

alter table equipe.clientes
  add column if not exists contato text check (char_length(contato) <= 120),
  add column if not exists momento text check (char_length(momento) <= 200),
  add column if not exists objetivo text check (char_length(objetivo) <= 500),
  add column if not exists servico_contratado text check (char_length(servico_contratado) <= 200),
  add column if not exists contratado_em date;

alter table equipe.ia_tarefas add column if not exists cliente_id bigint references equipe.clientes(id) on delete set null;
create index if not exists ia_tarefas_cliente on equipe.ia_tarefas (cliente_id);

-- Lista curta para o formulário de delegar (quem usa a Empresa de IA nem sempre tem a área Clientes).
create or replace function equipe.ia_lista_clientes()
returns table (id bigint, nome text, contato text, status text)
language sql stable security definer set search_path = equipe, public as $$
  select c.id, c.nome, c.contato, c.status from equipe.clientes c
   where equipe.pode('empresa', 'bk') and c.modulo = 'bk'
   order by c.status = 'lead' desc, c.nome
$$;
revoke all on function equipe.ia_lista_clientes() from public, anon;
grant execute on function equipe.ia_lista_clientes() to authenticated;

-- Delegar com cliente: cria ou atualiza o orçamentário/cliente (módulo BK) e a tarefa, numa transação.
-- p_cliente (jsonb, opcional): nome, contato, telefone, email, segmento, cidade, uf, momento, objetivo, origem.
create or replace function equipe.ia_delegar_cliente(
  p_funcionario text, p_titulo text, p_pedido text, p_prioridade text default 'normal',
  p_cliente_id bigint default null, p_cliente jsonb default null)
returns uuid language plpgsql security definer set search_path = equipe, public as $$
declare
  v_cli bigint := p_cliente_id;
  v_id uuid;
  txt text;
  f text;
begin
  if not equipe.pode('empresa', 'bk') then raise exception 'Sem acesso à Empresa de IA.'; end if;
  if v_cli is not null and not exists (select 1 from equipe.clientes where id = v_cli and modulo = 'bk') then
    raise exception 'Cliente não encontrado.';
  end if;
  if p_cliente is not null and coalesce(trim(p_cliente->>'nome'), '') <> '' then
    if v_cli is null then
      insert into equipe.clientes (modulo, tipo, nome, status, criado_por, responsavel)
      values ('bk', 'PJ', left(trim(p_cliente->>'nome'), 120), 'lead', auth.uid(), auth.uid())
      returning id into v_cli;
    end if;
    -- Atualiza só os campos enviados (não apaga o que já existe).
    foreach f in array array['nome', 'contato', 'telefone', 'email', 'segmento', 'cidade', 'uf', 'momento', 'objetivo', 'origem'] loop
      txt := nullif(trim(p_cliente->>f), '');
      if txt is not null then
        execute format('update equipe.clientes set %I = $1, atualizado_em = now() where id = $2', f)
          using left(case when f = 'email' then lower(txt) when f = 'uf' then upper(txt) else txt end,
                     case f when 'objetivo' then 500 when 'momento' then 200 when 'uf' then 2 else 120 end), v_cli;
      end if;
    end loop;
  end if;
  v_id := equipe.ia_delegar(p_funcionario, p_titulo, p_pedido, p_prioridade);
  if v_cli is not null then update equipe.ia_tarefas set cliente_id = v_cli where id = v_id; end if;
  return v_id;
end $$;
revoke all on function equipe.ia_delegar_cliente(text, text, text, text, bigint, jsonb) from public, anon;
grant execute on function equipe.ia_delegar_cliente(text, text, text, text, bigint, jsonb) to authenticated;

-- Primeiro cliente: LucasCell (site institucional), contato Iranildo Lopes.
insert into equipe.clientes (modulo, tipo, nome, empresa, contato, segmento, cidade, uf, status, servico_contratado, observacoes)
select 'bk', 'PJ', 'LucasCell', 'LucasCell', 'Iranildo Lopes', 'Assistência técnica de celulares e tablets', 'Vitória', 'ES', 'ativo',
       'Site institucional', 'Lojas em Jardim Camburi (Vitória) e Jardim Carapina (Serra). Site: https://lucascell.com.br/'
where not exists (select 1 from equipe.clientes where lower(nome) = 'lucascell' and modulo = 'bk');

-- A Redatora de propostas passa a se chamar Marina Couto.
update equipe.ia_funcionarios set nome = 'Marina Couto' where id = 'propostas';
