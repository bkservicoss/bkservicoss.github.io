-- 021: as peças dos andares 2 (Conteúdo e redes) e 3 (Audiovisual) da Empresa de IA entram sozinhas no
-- Calendário Editorial de Comunicação (equipe.posts) e acompanham a tarefa: na fila ou em produção → "Em produção",
-- pronta → "Aprovação", aprovada → "Agendado". A Agenda da semana lê o mesmo calendário.

alter table equipe.posts add column if not exists ia_tarefa_id uuid references equipe.ia_tarefas(id) on delete set null;
create unique index if not exists posts_ia_tarefa_unico on equipe.posts (ia_tarefa_id) where ia_tarefa_id is not null;

create or replace function equipe.ia_peca_para_post(p_id uuid) returns void
language plpgsql security definer set search_path = equipe, public as $$
declare
  t equipe.ia_tarefas; v_andar int; v_func text; v_m text[]; v_data date; v_quando timestamptz;
  v_formato text; v_titulo text; v_status text; v_link text; v_cliente text;
begin
  select * into t from equipe.ia_tarefas where id = p_id;
  if t.id is null then return; end if;
  select andar, id into v_andar, v_func from equipe.ia_funcionarios where id = t.funcionario_id;
  if v_andar is null or v_andar not in (2, 3) then return; end if;
  -- Planejamento da semana não é peça.
  if t.titulo ilike '%Visão da semana%' then return; end if;
  -- Análises (raio-X da concorrência) não são peças para publicar.
  if v_func = 'concorrencia' then return; end if;
  if t.status = 'cancelada' then
    delete from equipe.posts where ia_tarefa_id = t.id and status <> 'publicado';
    return;
  end if;

  -- Data de publicação: dados.publicar_em, ou o "Seg dd/mm" do título das peças da pauta.
  if coalesce(t.dados->>'publicar_em', '') ~ '^\d{4}-\d{2}-\d{2}' then
    v_quando := (t.dados->>'publicar_em')::timestamptz;
  else
    v_m := regexp_match(t.titulo, '(Seg|Ter|Qua|Qui|Sex|Sáb|Dom) (\d{2})/(\d{2})');
    if v_m is not null then
      v_data := make_date(extract(year from t.criado_em)::int, v_m[3]::int, v_m[2]::int);
      if v_data < (t.criado_em at time zone 'America/Sao_Paulo')::date - 60 then v_data := v_data + interval '1 year'; end if;
      v_quando := (v_data + time '10:00') at time zone 'America/Sao_Paulo';
    end if;
  end if;

  v_m := regexp_match(t.titulo, '^Conteúdo · [^·]+ · ([^·]+?) · (.+)$');
  if v_m is not null then
    v_titulo := v_m[2];
    v_formato := case trim(v_m[1]) when 'Carrossel' then 'Carrossel' when 'Reels' then 'Reels' when 'Stories' then 'Stories' else 'Post' end;
  else
    v_titulo := regexp_replace(t.titulo, '^Conteúdo · ', '');
    v_formato := case v_func when 'roteirista' then 'Vídeo' when 'decupagem' then 'Vídeo' when 'cortes' then 'Reels' when 'anuncios' then 'Anúncio' else 'Post' end;
  end if;
  if t.cliente_id is not null then
    select nome into v_cliente from equipe.clientes where id = t.cliente_id;
    if v_cliente is not null then v_titulo := v_cliente || ' · ' || v_titulo; end if;
  end if;
  v_status := case t.status when 'pronta' then 'aprovacao' when 'aprovada' then 'agendado' else 'producao' end;
  v_link := t.links->0->>'url';
  if v_link is not null and v_link !~* '^https?://' then v_link := null; end if;

  insert into equipe.posts (modulo, titulo, canal, formato, status, publicar_em, texto, link, ia_tarefa_id)
  values ('bk', left(v_titulo, 160), case when v_formato = 'Vídeo' then 'youtube' else 'instagram' end, v_formato, v_status, v_quando,
          left(t.resultado, 5000), v_link, t.id)
  on conflict (ia_tarefa_id) where ia_tarefa_id is not null do update set
    titulo = excluded.titulo, formato = excluded.formato,
    status = case when equipe.posts.status = 'publicado' then 'publicado' else excluded.status end,
    publicar_em = coalesce(equipe.posts.publicar_em, excluded.publicar_em),
    texto = coalesce(excluded.texto, equipe.posts.texto), link = coalesce(excluded.link, equipe.posts.link);
end $$;
revoke execute on function equipe.ia_peca_para_post(uuid) from public, anon, authenticated;

create or replace function equipe.ia_tarefas_para_post() returns trigger
language plpgsql security definer set search_path = equipe, public as $$
begin
  perform equipe.ia_peca_para_post(new.id);
  return new;
end $$;
revoke execute on function equipe.ia_tarefas_para_post() from public, anon, authenticated;
drop trigger if exists ia_tarefas_para_post on equipe.ia_tarefas;
create trigger ia_tarefas_para_post after insert or update of status, titulo, resultado, links, dados on equipe.ia_tarefas
  for each row execute function equipe.ia_tarefas_para_post();

-- Peças que já estavam na fila.
select equipe.ia_peca_para_post(t.id) from equipe.ia_tarefas t join equipe.ia_funcionarios f on f.id = t.funcionario_id where f.andar in (2, 3);
