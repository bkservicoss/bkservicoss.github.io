-- Link de divulgação do site do BK Game Party (bkservicoss.com.br/bkgameparty/). Igual a bkgameparty/supabase/004_divulgacao.sql.
-- O site é subárea da BK (como o wFAST): a linha usa modulo = 'gameparty' e quem edita é a Comunicação da BK.
create or replace function equipe.divulgacao_dono(p_site text)
 returns text language sql immutable set search_path to 'equipe', 'public'
as $$ select case when p_site in ('wfast', 'gameparty') then 'bk' else p_site end $$;

alter table equipe.divulgacao drop constraint if exists divulgacao_modulo_check;
alter table equipe.divulgacao add constraint divulgacao_modulo_check
  check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta', 'wfast', 'gameparty'));

insert into equipe.divulgacao(modulo, titulo, texto, mensagem, imagem_url, imagem_alt) values
  ('gameparty', 'BK Game Party · Brincadeiras de festa no celular',
   'Cadastro rápido e brincadeiras ao vivo no celular de cada convidado. Uma criação da BK Serviços & Sistemas.',
   'Conheça o BK Game Party: brincadeiras de festa ao vivo, direto no celular de cada convidado. Uma criação da nossa equipe na BK Serviços & Sistemas.',
   'https://bkservicoss.com.br/bkgameparty/previa.png', 'BK Game Party: brincadeiras de festa no celular')
on conflict (modulo) do nothing;
