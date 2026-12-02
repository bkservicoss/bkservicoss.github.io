-- Link de divulgação para WhatsApp (Comunicação → Link de divulgação).
-- Uma linha por site da BK: título, texto e imagem da prévia que o WhatsApp mostra ao colar o link, e a mensagem
-- que vai junto no link de divulgação (wa.me). A leitura é pública porque a rotina de cada site (a cada 30 min)
-- busca estes dados para gravar as metatags no index.html; não há nada secreto aqui.

create table if not exists equipe.divulgacao (
  modulo text primary key check (modulo in ('bk', 'storyworks', 'webbuilder', 'ilerta')),
  titulo text not null check (char_length(titulo) between 3 and 90),
  texto text not null check (char_length(texto) between 3 and 200),
  mensagem text not null default '' check (char_length(mensagem) <= 700),
  imagem_url text not null check (imagem_url ~ '^https://'),
  imagem_alt text not null default '' check (char_length(imagem_alt) <= 200),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid()
);

alter table equipe.divulgacao enable row level security;
drop policy if exists divulgacao_ler on equipe.divulgacao;
create policy divulgacao_ler on equipe.divulgacao for select to anon, authenticated using (true);
drop policy if exists divulgacao_incluir on equipe.divulgacao;
create policy divulgacao_incluir on equipe.divulgacao for insert to authenticated with check (equipe.pode('comunicacao', modulo));
drop policy if exists divulgacao_mudar on equipe.divulgacao;
create policy divulgacao_mudar on equipe.divulgacao for update to authenticated
  using (equipe.pode('comunicacao', modulo)) with check (equipe.pode('comunicacao', modulo));
drop policy if exists divulgacao_apagar on equipe.divulgacao;
create policy divulgacao_apagar on equipe.divulgacao for delete to authenticated using (equipe.tem_nivel('administrador'));
grant select on equipe.divulgacao to anon;
grant select, insert, update, delete on equipe.divulgacao to authenticated;

create or replace function equipe.divulgacao_carimbo() returns trigger
language plpgsql set search_path = equipe, public as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists divulgacao_carimbo on equipe.divulgacao;
create trigger divulgacao_carimbo before update on equipe.divulgacao for each row execute function equipe.divulgacao_carimbo();

-- Imagens da prévia: pasta divulgacao/<módulo>/ do bucket do site da BK, gravadas por quem tem Comunicação no módulo.
drop policy if exists equipe_divulgacao_enviar on storage.objects;
create policy equipe_divulgacao_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'equipe-site' and (storage.foldername(name))[1] = 'divulgacao'
    and equipe.pode('comunicacao', (storage.foldername(name))[2]));

-- Valores iniciais: os mesmos que já estão nos sites (nada muda até alguém editar).
insert into equipe.divulgacao (modulo, titulo, texto, mensagem, imagem_url, imagem_alt) values
  ('bk', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas',
   'Comunicação, audiovisual, eventos e sistemas sob medida: vídeos, transmissões ao vivo, sites, chatbots e aplicativos, com um só responsável do começo ao fim. Grande Vitória/ES, presencial e remoto.',
   'Conheça a BK Serviços & Sistemas: comunicação, audiovisual, eventos e sistemas sob medida, com um só responsável do começo ao fim.',
   'https://bkservicoss.com.br/assets/og-bkservicoss.jpg',
   'Logo dourado da BK Serviços & Sistemas sobre fundo grafite, com o slogan Serviços, Sistemas e Soluções Tecnológicas'),
  ('storyworks', 'BK Storyworks · Histórias que movem pessoas.',
   'Roteiros audiovisuais e textos sob encomenda para entidades, associações, empresas e criadores. Escrita autoral desde 2009. Uma divisão BK Serviços.',
   'Conheça a BK Storyworks: roteiros audiovisuais e textos sob encomenda, com escrita autoral desde 2009.',
   'https://bkstoryworks.com.br/img/og-bkstoryworks.jpg',
   'Brasão dourado da BK Storyworks sobre fundo escuro'),
  ('webbuilder', 'BK WebBuilder · Seu site, bem construído.',
   'Sites, landing pages, cardápios digitais e aplicativos para empresas e pequenos comércios. O Construtor da BK Serviços & Sistemas.',
   'Conheça a BK WebBuilder, o Construtor da BK Serviços & Sistemas: sites para empresas e pequenos comércios, do primeiro rascunho ao site no ar.',
   'https://bkservicoss.com.br/bkwebbuilder/img/og-bkwebbuilder.jpg',
   'Logo da BK WebBuilder sobre fundo grafite com a frase Seu site, bem construído.')
on conflict (modulo) do nothing;
