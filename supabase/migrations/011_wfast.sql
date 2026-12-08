-- wFAST: bots de respostas rápidas para WhatsApp (API oficial da Meta), como subárea da BK.
-- As tabelas ficam dentro da área (schema) equipe, com o prefixo wfast_, e valem só no módulo BK.
-- Código do bot e funções wfast-webhook e wfast-painel: repositório privado bkservicoss/wfast-app.
-- O token da Meta de cada bot fica em equipe.wfast_segredos_bot: RLS ligado e nenhuma política, só as funções leem.

-- ---------- bots ----------
create table if not exists equipe.wfast_bots (
  id uuid primary key default gen_random_uuid(),
  cliente_id bigint references equipe.clientes (id) on delete set null,
  nome text not null check (length(nome) between 1 and 80),
  telefone text,                                   -- número exibido, só para a equipe reconhecer
  phone_number_id text unique,                     -- "Identificação do número de telefone" na Meta
  waba_id text,                                    -- "Identificação da conta do WhatsApp Business"
  ativo boolean not null default false,
  boas_vindas text not null default 'Olá! Aqui é o atendimento automático. Como podemos ajudar?',
  menu_titulo text not null default 'Responda com o número da opção:',
  nao_entendi text not null default 'Não entendemos sua mensagem. Veja as opções abaixo ou digite *atendente* para falar com a equipe.',
  fora_horario text not null default 'Nosso atendimento está fora do horário agora. Deixe sua mensagem que a equipe responde assim que voltar.',
  horario jsonb not null default '{"seg":["08:00","18:00"],"ter":["08:00","18:00"],"qua":["08:00","18:00"],"qui":["08:00","18:00"],"sex":["08:00","18:00"]}'::jsonb,
  fuso text not null default 'America/Sao_Paulo',
  palavras_atendente text[] not null default array['atendente', 'humano', 'pessoa', 'falar com alguem'],
  msg_atendente text not null default 'Certo! Vamos chamar alguém da equipe para continuar com você.',
  devolver_horas int not null default 12 check (devolver_horas between 1 and 168),
  ia_ativa boolean not null default false,
  ia_contexto text not null default '',             -- informações do negócio para a IA
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------- respostas prontas (menu numerado e palavras-chave) ----------
create table if not exists equipe.wfast_respostas (
  id bigint generated always as identity primary key,
  bot_id uuid not null references equipe.wfast_bots (id) on delete cascade,
  tipo text not null default 'menu' check (tipo in ('menu', 'palavra')),
  opcao int check (opcao between 1 and 99),
  titulo text not null check (length(titulo) between 1 and 60),
  gatilhos text[] not null default '{}',
  texto text not null default '',
  acao text not null default 'responder' check (acao in ('responder', 'atendente')),
  ordem int not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists wfast_respostas_bot_idx on equipe.wfast_respostas (bot_id, ordem);
create unique index if not exists wfast_respostas_opcao_uq on equipe.wfast_respostas (bot_id, opcao) where tipo = 'menu';

-- ---------- conversas ----------
create table if not exists equipe.wfast_conversas (
  id bigint generated always as identity primary key,
  bot_id uuid not null references equipe.wfast_bots (id) on delete cascade,
  wa_id text not null,                             -- número do contato (formato da Meta, só dígitos)
  nome text,
  estado text not null default 'bot' check (estado in ('bot', 'atendente', 'encerrada')),
  responsavel uuid,
  nao_lidas int not null default 0,
  ultima_entrada_em timestamptz,                   -- abre a janela de 24 h da Meta
  ultima_em timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  unique (bot_id, wa_id)
);
create index if not exists wfast_conversas_lista_idx on equipe.wfast_conversas (bot_id, ultima_em desc);

-- ---------- mensagens ----------
create table if not exists equipe.wfast_mensagens (
  id bigint generated always as identity primary key,
  conversa_id bigint not null references equipe.wfast_conversas (id) on delete cascade,
  direcao text not null check (direcao in ('entrada', 'saida')),
  autor text not null check (autor in ('cliente', 'bot', 'ia', 'equipe')),
  user_id uuid,
  texto text not null default '',
  wamid text unique,                               -- id da mensagem na Meta (evita processar duas vezes)
  status text,                                     -- sent, delivered, read, failed
  criado_em timestamptz not null default now()
);
create index if not exists wfast_mensagens_conversa_idx on equipe.wfast_mensagens (conversa_id, criado_em);

-- ---------- token da Meta de cada bot (só as Edge Functions) ----------
create table if not exists equipe.wfast_segredos_bot (
  bot_id uuid primary key references equipe.wfast_bots (id) on delete cascade,
  access_token text not null,
  atualizado_em timestamptz not null default now()
);

-- Quais bots já têm token salvo (sem mostrar o token).
create or replace function equipe.wfast_com_token() returns setof uuid
language sql stable security definer set search_path = equipe, public as $$
  select bot_id from equipe.wfast_segredos_bot where equipe.pode('wfast', 'bk')
$$;
revoke all on function equipe.wfast_com_token() from public, anon;
grant execute on function equipe.wfast_com_token() to authenticated;

create or replace function equipe.wfast_tocar() returns trigger language plpgsql set search_path = equipe, public as $$
begin new.atualizado_em := now(); return new; end $$;
drop trigger if exists wfast_bots_tocar on equipe.wfast_bots;
create trigger wfast_bots_tocar before update on equipe.wfast_bots for each row execute function equipe.wfast_tocar();

-- ---------- acesso ----------
alter table equipe.wfast_bots enable row level security;
alter table equipe.wfast_respostas enable row level security;
alter table equipe.wfast_conversas enable row level security;
alter table equipe.wfast_mensagens enable row level security;
alter table equipe.wfast_segredos_bot enable row level security;

do $$
declare t text;
begin
  foreach t in array array['wfast_bots', 'wfast_respostas', 'wfast_conversas', 'wfast_mensagens'] loop
    execute format('drop policy if exists %1$s_equipe on equipe.%1$s', t);
    execute format('create policy %1$s_equipe on equipe.%1$s for all to authenticated using (equipe.pode(''wfast'', ''bk'')) with check (equipe.pode(''wfast'', ''bk''))', t);
    execute format('revoke all on equipe.%s from anon', t);
    execute format('grant select, insert, update, delete on equipe.%s to authenticated', t);
  end loop;
end $$;
revoke all on equipe.wfast_segredos_bot from anon, authenticated;

-- ---------- quem vê a área ----------
insert into equipe.acesso_areas (area, nivel)
select a, n from (values ('wfast', 'administrador'), ('wfast', 'vendedor'), ('wfast', 'desenvolvedor')) v(a, n)
where not exists (select 1 from equipe.acesso_areas x where x.area = v.a and x.nivel = v.n);

insert into equipe.caminhos (titulo, descricao, icone, cor, destino, niveis, ordem, ativo, sistema)
select 'wFAST', 'Bots de respostas rápidas para WhatsApp: respostas, conversas e atendimento.', 'raio', '#25D366', 'wfast',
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
