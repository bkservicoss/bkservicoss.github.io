-- Pedidos de orçamento enviados pela landing page.
-- O site grava pela Edge Function "orcamento" (service_role); só o administrador lê e atualiza.

create table if not exists public.orcamentos (
  id bigserial primary key,
  nome text not null,
  email text not null,
  discord text,
  whatsapp text,
  servico text not null,
  cenario text,
  servidor text,
  prazo text,
  adicionais text[] not null default '{}',
  descricao text not null,
  status text not null default 'novo' check (status in ('novo', 'respondido', 'fechado', 'arquivado')),
  email_enviado boolean not null default false,
  erro_email text,
  origem text,                       -- hash do IP (para limitar abusos), nunca o IP
  criado_em timestamptz not null default now()
);

create index if not exists orcamentos_criado_idx on public.orcamentos (criado_em desc);
create index if not exists orcamentos_origem_idx on public.orcamentos (origem, criado_em);

alter table public.orcamentos enable row level security;

create policy orcamentos_admin_ler on public.orcamentos for select to authenticated
  using (public.tem_nivel('administrador'));
create policy orcamentos_admin_mudar on public.orcamentos for update to authenticated
  using (public.tem_nivel('administrador')) with check (public.tem_nivel('administrador'));
create policy orcamentos_admin_apagar on public.orcamentos for delete to authenticated
  using (public.tem_nivel('administrador'));

-- Para onde vai o aviso de orçamento (trocado em Administrativo → Orçamentos).
insert into public.segredos (chave, valor) values
  ('orcamento_email', 'bkservicoss@gmail.com'),
  ('email_provedor', 'brevo'),
  ('email_remetente', 'bkservicoss@gmail.com')
on conflict (chave) do nothing;
