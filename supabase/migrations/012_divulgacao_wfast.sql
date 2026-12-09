-- Link de divulgação do site do wFAST (bkservicoss.com.br/wfast/).
-- O wFAST é subárea da BK: a linha fica em equipe.divulgacao com modulo = 'wfast', mas quem edita é quem tem
-- Comunicação no módulo BK. equipe.divulgacao_dono() diz de qual módulo é cada site.

create or replace function equipe.divulgacao_dono(p_site text) returns text
language sql immutable set search_path = equipe, public as $$
  select case p_site when 'wfast' then 'bk' else p_site end
$$;

alter table equipe.divulgacao drop constraint if exists divulgacao_modulo_check;
alter table equipe.divulgacao add constraint divulgacao_modulo_check
  check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta', 'wfast'));

drop policy if exists divulgacao_incluir on equipe.divulgacao;
create policy divulgacao_incluir on equipe.divulgacao for insert to authenticated
  with check (equipe.pode('comunicacao', equipe.divulgacao_dono(modulo)));
drop policy if exists divulgacao_mudar on equipe.divulgacao;
create policy divulgacao_mudar on equipe.divulgacao for update to authenticated
  using (equipe.pode('comunicacao', equipe.divulgacao_dono(modulo)))
  with check (equipe.pode('comunicacao', equipe.divulgacao_dono(modulo)));

drop policy if exists equipe_divulgacao_enviar on storage.objects;
create policy equipe_divulgacao_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'equipe-site' and (storage.foldername(name))[1] = 'divulgacao'
    and equipe.pode('comunicacao', equipe.divulgacao_dono((storage.foldername(name))[2])));

insert into equipe.divulgacao (modulo, titulo, texto, mensagem, imagem_url, imagem_alt) values
  ('wfast', 'wFAST · Respostas rápidas no WhatsApp (em desenvolvimento)',
   'Bot de atendimento automático para WhatsApp, pela API oficial da Meta. Em desenvolvimento pela BK Serviços & Sistemas.',
   'Conheça o wFAST, o bot de respostas rápidas para WhatsApp que a nossa equipe está desenvolvendo. Ainda em testes: fale com a gente para ser avisado.',
   'https://bkservicoss.com.br/wfast/assets/og-wfast.jpg',
   'Logo do wFAST com a frase: Atendimento automático no seu WhatsApp')
on conflict (modulo) do nothing;
