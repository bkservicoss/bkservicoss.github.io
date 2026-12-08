-- wFAST na Área da Equipe (área "wfast", só no módulo BK).
-- Depende da área (schema) wfast, criada pela migração 001 do repositório privado bkservicoss/wfast-app.
-- O site só fala com a área "equipe"; por isso as tabelas do wFAST aparecem aqui como visões (security_invoker):
-- quem consulta é o próprio usuário, e as regras (RLS) das tabelas wfast.* continuam valendo.
-- O token da Meta de cada bot nunca aparece: as visões só mostram se ele já foi salvo (tem_token).

-- ---------- quem vê a área ----------
insert into equipe.acesso_areas (area, nivel) values
  ('wfast', 'administrador'), ('wfast', 'vendedor'), ('wfast', 'desenvolvedor')
on conflict do nothing;

insert into equipe.caminhos (titulo, descricao, icone, cor, destino, niveis, ordem, ativo, sistema)
select 'wFAST', 'Bots de respostas rápidas para WhatsApp: respostas, conversas e atendimento.', 'raio', '#E47800', 'wfast',
       array['administrador', 'vendedor', 'desenvolvedor'], 65, true, true
where not exists (select 1 from equipe.caminhos where destino = 'wfast');

-- meu_acesso: igual à anterior, com a área wfast (só módulo BK).
create or replace function equipe.meu_acesso() returns jsonb
language plpgsql stable security definer set search_path = equipe, public as $$
declare
  v_pessoa equipe.pessoas;
  v_admin boolean := equipe.tem_nivel('administrador');
  v_todos text[] := array['bk', 'storyworks', 'webbuilder', 'ilerta'];
  v_areas jsonb := '{}'::jsonb;
  v_area text;
begin
  select * into v_pessoa from equipe.pessoas where user_id = auth.uid();
  if v_pessoa.user_id is null or not v_pessoa.ativo then return null; end if;
  if not exists (select 1 from equipe.minhas_equipes()) then return null; end if;
  foreach v_area in array array['vendas', 'clientes', 'financeiro', 'comunicacao', 'modulos'] loop
    v_areas := v_areas || jsonb_build_object(v_area, coalesce((
      select jsonb_agg(m order by array_position(v_todos, m))
        from unnest(v_todos) m where equipe.pode(v_area, m)), '[]'::jsonb));
  end loop;
  v_areas := v_areas || jsonb_build_object('wfast', case when equipe.pode('wfast', 'bk') then '["bk"]'::jsonb else '[]'::jsonb end);
  if v_admin then v_areas := v_areas || '{"administrativo": ["bk"], "designer": ["bk"]}'::jsonb; end if;
  return jsonb_build_object(
    'user_id', v_pessoa.user_id, 'nome', v_pessoa.nome, 'login', v_pessoa.login, 'email', v_pessoa.email,
    'admin_bk', v_admin,
    'nivel', (select p.nivel from equipe.perfis p where p.user_id = auth.uid() and p.ativo),
    'equipes', coalesce((select jsonb_agg(jsonb_build_object('modulo', modulo, 'nivel', nivel)) from equipe.minhas_equipes()), '[]'::jsonb),
    'areas', v_areas);
end;
$$;

-- ---------- visões do wFAST ----------
create or replace view equipe.wfast_bots with (security_invoker = true) as
  select b.*, wfast.tem_token(b.id) as tem_token from wfast.bots b;
create or replace view equipe.wfast_respostas with (security_invoker = true) as select * from wfast.respostas;
create or replace view equipe.wfast_conversas with (security_invoker = true) as select * from wfast.conversas;
create or replace view equipe.wfast_mensagens with (security_invoker = true) as select * from wfast.mensagens;

revoke all on equipe.wfast_bots, equipe.wfast_respostas, equipe.wfast_conversas, equipe.wfast_mensagens from anon;
grant select, insert, update, delete on equipe.wfast_bots, equipe.wfast_respostas, equipe.wfast_conversas, equipe.wfast_mensagens to authenticated;
