-- 023: área Concorrência na Área da Equipe (só módulo BK). Guarda o método, os perfis observados e os raio-X
-- mensais feitos pelo Bruno Azevedo (FuncionArIo `concorrencia`). Acesso: administrador e os níveis marcados em
-- acesso_areas (padrão: vendedor). As tarefas do Bruno na Empresa de IA também ficam restritas a quem acessa a área.

create table if not exists equipe.concorrencia_metodo (
  id int primary key default 1 check (id = 1),
  texto text not null check (char_length(texto) <= 30000),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);

create table if not exists equipe.concorrencia_perfis (
  id bigint generated always as identity primary key,
  grupo text not null default 'direto' check (grupo in ('direto', 'referencia', 'cliente_ideal')),
  nome text not null check (char_length(nome) between 2 and 120),
  url text check (url is null or url ~* '^https?://'),
  rede text check (char_length(rede) <= 40),
  cidade text check (char_length(cidade) <= 80),
  motivo text check (char_length(motivo) <= 500),
  origem text not null default 'dono' check (origem in ('dono', 'ia')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists equipe.concorrencia_raiox (
  id bigint generated always as identity primary key,
  referencia date not null unique,
  titulo text not null check (char_length(titulo) <= 160),
  resumo text check (char_length(resumo) <= 4000),
  ranking jsonb not null default '[]'::jsonb,
  ajustes_pauta jsonb not null default '[]'::jsonb,
  estrategias_venda jsonb not null default '[]'::jsonb,
  anuncio text check (char_length(anuncio) <= 2000),
  melhoria_site text check (char_length(melhoria_site) <= 2000),
  lacunas jsonb not null default '[]'::jsonb,
  numeros_bk text check (char_length(numeros_bk) <= 4000),
  fontes jsonb not null default '[]'::jsonb,
  tarefa_id uuid references equipe.ia_tarefas(id) on delete set null,
  criado_em timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['concorrencia_metodo', 'concorrencia_perfis', 'concorrencia_raiox'] loop
    execute format('alter table equipe.%s enable row level security', t);
    execute format('drop policy if exists %1$s_area on equipe.%1$s', t);
    execute format('create policy %1$s_area on equipe.%1$s for all to authenticated using (equipe.pode(''concorrencia'', ''bk'')) with check (equipe.pode(''concorrencia'', ''bk''))', t);
    execute format('revoke all on equipe.%s from anon', t);
    execute format('grant select, insert, update, delete on equipe.%s to authenticated', t);
  end loop;
end $$;

-- Quem vê a área (o administrador já passa por equipe.pode).
insert into equipe.acesso_areas (area, nivel) values ('concorrencia', 'vendedor') on conflict do nothing;

insert into equipe.caminhos (titulo, descricao, icone, cor, destino, niveis, ordem, ativo, sistema)
select 'Concorrência', 'Raio-X mensal dos concorrentes: estratégias que mais funcionam, ajustes de pauta e estratégias de venda.', 'olho', '#6B4FA0', 'concorrencia',
       array['administrador', 'vendedor'], 66, true, true
where not exists (select 1 from equipe.caminhos where destino = 'concorrencia');

-- As tarefas e o FuncionArIo do raio-X só aparecem para quem acessa a área.
drop policy if exists ia_tarefas_ler on equipe.ia_tarefas;
create policy ia_tarefas_ler on equipe.ia_tarefas for select to authenticated
  using (equipe.pode('empresa', 'bk') and (funcionario_id <> 'concorrencia' or equipe.pode('concorrencia', 'bk')));
drop policy if exists ia_func_ler on equipe.ia_funcionarios;
create policy ia_func_ler on equipe.ia_funcionarios for select to authenticated
  using (equipe.pode('empresa', 'bk') and (id <> 'concorrencia' or equipe.pode('concorrencia', 'bk')));

-- Delegar ou decidir tarefas do raio-X exige acesso à área (as rotinas do Claude rodam sem usuário e passam).
create or replace function equipe.ia_tarefas_concorrencia_guarda() returns trigger
language plpgsql security definer set search_path = equipe, public as $$
begin
  if new.funcionario_id = 'concorrencia' and auth.uid() is not null and not equipe.pode('concorrencia', 'bk') then
    raise exception 'Só quem acessa a área Concorrência pode mexer no raio-X.';
  end if;
  return new;
end $$;
revoke execute on function equipe.ia_tarefas_concorrencia_guarda() from public, anon, authenticated;
drop trigger if exists ia_tarefas_concorrencia_guarda on equipe.ia_tarefas;
create trigger ia_tarefas_concorrencia_guarda before insert or update on equipe.ia_tarefas
  for each row execute function equipe.ia_tarefas_concorrencia_guarda();

-- meu_acesso: igual à anterior, com a área concorrencia (só módulo BK).
create or replace function equipe.meu_acesso() returns jsonb
language plpgsql stable security definer set search_path to 'equipe', 'public' as $function$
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
  v_areas := v_areas || jsonb_build_object('empresa', case when equipe.pode('empresa', 'bk') then '["bk"]'::jsonb else '[]'::jsonb end);
  v_areas := v_areas || jsonb_build_object('concorrencia', case when equipe.pode('concorrencia', 'bk') then '["bk"]'::jsonb else '[]'::jsonb end);
  if v_admin then v_areas := v_areas || '{"administrativo": ["bk"], "designer": ["bk"]}'::jsonb; end if;
  return jsonb_build_object(
    'user_id', v_pessoa.user_id, 'nome', v_pessoa.nome, 'login', v_pessoa.login, 'email', v_pessoa.email,
    'admin_bk', v_admin,
    'nivel', (select p.nivel from equipe.perfis p where p.user_id = auth.uid() and p.ativo),
    'equipes', coalesce((select jsonb_agg(jsonb_build_object('modulo', modulo, 'nivel', nivel)) from equipe.minhas_equipes()), '[]'::jsonb),
    'areas', v_areas);
end;
$function$;

-- Método inicial (o mesmo do Claude Doc que deu origem à área).
insert into equipe.concorrencia_metodo (id, texto) values (1, $m$## Quem a gente observa
De 5 a 8 perfis por raio-X: concorrentes diretos na Grande Vitória (agências de marketing, produtoras de vídeo e estúdios de sites ativos na Serra, em Vitória e em Vila Velha), referências nacionais de curiosidades de tecnologia, design e comunicação, e perfis de clientes ideais (negócios locais que a BK atende com bom resultado nas redes). A lista fica em Perfis observados; a rotina acrescenta novos com o motivo e nunca apaga os que o dono incluiu.

## O que coletar e onde
Só o que qualquer pessoa vê sem login: páginas públicas, sites, anúncios na Biblioteca de Anúncios da Meta e vídeos públicos do YouTube. Nada de perfil privado, raspagem com login ou ferramenta instalada em computador.
- Dos concorrentes, nos últimos 30 a 60 dias: formatos, frequência por semana, temas, ganchos da primeira frase ou dos 3 primeiros segundos, chamadas para ação, curtidas e comentários visíveis por post, anúncios ativos e o que a página de destino promete.
- Da própria BK: os números das contas pelo conector Windsor.ai e as peças do Calendário Editorial marcadas como publicadas.
- Fontes: link de cada post ou anúncio citado.

## Como ranquear as estratégias
Cada estratégia é um formato combinado com um tipo de gancho (ex.: "Reels com gancho de dor"). Nota de 0 a 100:
- Engajamento médio por post (curtidas + comentários ÷ seguidores) comparado à média do próprio perfil: 40
- Quantos perfis observados usam a estratégia com bom resultado: 20
- Repetição (o perfil voltou a usar): 15
- Encaixe na linha editorial da BK (curiosidade, nunca tutorial): 15
- Esforço de produção para a nossa equipe (menos esforço, mais pontos): 10
Número visível de curtidas é só um indício: o raio-X diz "melhor desempenho observado", nunca "o que mais vende".

## O que vira ação
1. Ranking das 5 estratégias com exemplos (links) e por que funcionam.
2. 3 ajustes na pauta (a rotina Conteúdo da semana aplica).
3. Estratégias de venda: como os concorrentes vendem (ofertas, chamadas, provas, canais) e 2 ou 3 ideias para o Comercial e a Prospecção da BK.
4. 1 ideia de anúncio para o Gestor de tráfego montar o plano (nada é pago sem aprovação).
5. 1 melhoria no site da BK.
6. Lacunas: o que ninguém na região faz e a BK pode ocupar.

## Regras
- A gente aprende a estratégia (formato, gancho, ritmo, oferta), nunca copia texto, imagem, vídeo, marca ou bordão de ninguém.
- Nada de dado pessoal: só perfis e páginas de empresas; comentários entram só como contagem.
- Nenhuma interação com os perfis observados (curtir, seguir, comentar, mandar mensagem).
- Nada de número inventado: se não foi visto numa fonte, não entra.
- O raio-X é interno; o nome dos concorrentes nunca aparece em conteúdo da BK.$m$)
on conflict (id) do nothing;

-- @ do Instagram e site de cada perfil observado (o url fica para a fonte onde ele foi achado).
alter table equipe.concorrencia_perfis
  add column if not exists instagram text check (instagram is null or char_length(instagram) <= 120),
  add column if not exists site text check (site is null or site ~* '^https?://');
