-- 022: Raio-X da concorrência. FuncionArIo do 2º andar (Conteúdo e redes) que estuda concorrentes e referências
-- só por dados públicos e ranqueia as estratégias de melhor desempenho. Método no Claude Doc "Raio-X da concorrência · BK".
insert into equipe.ia_funcionarios (id, nome, cargo, setor, andar, cor, bio, fluxo, ordem, ativo, modelo_pedido, modelo_padrao)
values ('concorrencia', 'Bruno Azevedo', 'Analista de mercado e concorrência', 'conteudo', 2, '#6B4FA0',
  'Estuda o que concorrentes e referências publicam (só dados públicos), ranqueia as estratégias de melhor desempenho e transforma isso em ajustes de pauta, ideia de anúncio e melhoria no site. Inspiração, nunca cópia.',
  'Raio-X da concorrência', 25, true,
  E'Marca*: [BK ou nome do cliente]\nConcorrentes: [nomes ou perfis, se quiser indicar]\nRegião: [+ Serra / Vitória / Vila Velha / Grande Vitória / Brasil]\nRedes: [+ Instagram / TikTok / YouTube / site / anúncios da Meta]\nPeríodo: [últimos 30 dias / últimos 60 dias / últimos 90 dias]\nObjetivo: [+ engajamento / pedidos de orçamento / seguidores / visitas ao site]\nPreciso de: raio-X seguindo o doc "Raio-X da concorrência · BK": ranking das 5 estratégias de melhor desempenho observado com links, 3 ajustes na pauta, 1 ideia de anúncio, 1 melhoria no site e as lacunas que ninguém ocupa. Só dados públicos, nada copiado, nada de número inventado.',
  E'Marca*: [BK ou nome do cliente]\nConcorrentes: [nomes ou perfis, se quiser indicar]\nRegião: [+ Serra / Vitória / Vila Velha / Grande Vitória / Brasil]\nRedes: [+ Instagram / TikTok / YouTube / site / anúncios da Meta]\nPeríodo: [últimos 30 dias / últimos 60 dias / últimos 90 dias]\nObjetivo: [+ engajamento / pedidos de orçamento / seguidores / visitas ao site]\nPreciso de: raio-X seguindo o doc "Raio-X da concorrência · BK": ranking das 5 estratégias de melhor desempenho observado com links, 3 ajustes na pauta, 1 ideia de anúncio, 1 melhoria no site e as lacunas que ninguém ocupa. Só dados públicos, nada copiado, nada de número inventado.')
on conflict (id) do update set nome = excluded.nome, cargo = excluded.cargo, bio = excluded.bio, fluxo = excluded.fluxo, modelo_padrao = excluded.modelo_padrao;

-- O raio-X não entra no Calendário Editorial (021).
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
