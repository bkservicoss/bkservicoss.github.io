-- Visão "Todos os clientes" da Área da Equipe (banco integrado BK Serviços & Sistemas).
-- Cada sistema guarda os próprios clientes na sua área e não enxerga os outros.
-- Só o administrador da Área da Equipe lista todos, com a etiqueta do módulo de origem (só leitura).
-- Esta migração usa os schemas pelo nome (equipe, storyworks, webbuilder); o iLerta entra quando a área dele existir.

create or replace function equipe.todos_clientes()
returns table (modulo text, origem text, id text, nome text, contato text, detalhe text, criado_em timestamptz)
language plpgsql stable security definer set search_path = equipe, public as $$
begin
  if not equipe.tem_nivel('administrador') then
    raise exception 'Somente o administrador da Área da Equipe vê todos os clientes.' using errcode = '42501';
  end if;
  return query
    select 'BK Serviços & Sistemas'::text, 'Cadastro'::text, c.id::text, c.nome, c.contato, concat_ws(' · ', c.servidor, c.jogo), c.criado_em
      from equipe.cad_clientes c
    union all
    select 'BK Storyworks', 'Cadastro', c.id::text, c.nome, coalesce(c.contato, c.discord), concat_ws(' · ', c.servidor, c.jogo), c.criado_em
      from storyworks.cad_clientes c
    union all
    select 'BK Storyworks', 'Loja do Discord', l.discord_id, coalesce(l.nome, l.discord_id), l.discord_id, null, l.criado_em
      from storyworks.clientes l
    union all
    select 'BK WebBuilder', 'Cadastro', c.id::text, c.nome, concat_ws(' · ', c.email, c.whatsapp), concat_ws(' · ', c.empresa, c.segmento, c.cidade), c.criado_em
      from webbuilder.cad_clientes c;
end;
$$;

revoke all on function equipe.todos_clientes() from public, anon;
grant execute on function equipe.todos_clientes() to authenticated;
