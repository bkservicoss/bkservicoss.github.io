-- 015 · Empresa de IA: padrões textuais dos pedidos
-- Cada FuncionArIo tem um modelo de pedido (com [campos] para preencher) que aparece ao delegar.
-- O administrador da BK edita o modelo na aba "Padrões dos pedidos"; "Restaurar" volta ao padrão original.

alter table equipe.ia_funcionarios
  add column if not exists modelo_pedido text not null default '' check (char_length(modelo_pedido) <= 4000),
  add column if not exists modelo_padrao text not null default '' check (char_length(modelo_padrao) <= 4000);

create or replace function equipe.ia_salvar_modelo(p_id text, p_texto text, p_restaurar boolean default false)
returns text language plpgsql security definer set search_path = equipe, public as $$
declare v text;
begin
  if not equipe.tem_nivel('administrador') then raise exception 'Só o administrador da BK edita os padrões.'; end if;
  update equipe.ia_funcionarios
     set modelo_pedido = case when p_restaurar then modelo_padrao else left(coalesce(p_texto, ''), 4000) end
   where id = p_id
  returning modelo_pedido into v;
  if not found then raise exception 'FuncionArIo não encontrado.'; end if;
  return v;
end $$;
revoke all on function equipe.ia_salvar_modelo(text, text, boolean) from public, anon;
grant execute on function equipe.ia_salvar_modelo(text, text, boolean) to authenticated;

with m(id, t) as (values
('gestora', $t$O que precisa ser feito: [descreva o pedido]
Para quem: [cliente ou uso interno da BK]
Resultado esperado: [proposta, post, roteiro, site, texto…]
Prazo: [data]
Informações que já temos: [links, arquivos, conversas]
Observações: [tom, restrições, o que evitar]$t$),
('recepcao', $t$Cliente: [nome da empresa]
Ramo: [ex.: assistência técnica, clínica, restaurante]
Cidade e bairro: [cidade, bairro]
Momento: [acabou de abrir / já funciona / vai inaugurar em DD/MM]
Como chegou: [WhatsApp, Google, Instagram, indicação]
Mensagem do cliente: [cole aqui o que ele escreveu]
Preciso de: [briefing organizado / resposta para o WhatsApp / as duas coisas]$t$),
('consultor', $t$Cliente: [nome da empresa e ramo]
Cidade: [cidade]
Momento: [acabou de abrir / já funciona / vai inaugurar]
Objetivo: [aparecer no Google, vender mais, encher a inauguração…]
O que já tem: [Instagram, site, logo, WhatsApp Business, anúncios]
Faixa de investimento: [se o cliente disse]
Preciso de: diagnóstico curto e o plano recomendado, com o porquê.$t$),
('orcamentista', $t$Cliente: [nome da empresa]
Plano escolhido: [Largada / Inauguração / Presença / Crescimento / Destaque]
Avulsos: [ex.: landing page, vídeo institucional]
Duração: [meses]
Condição: [mensal / semestral / combo de abertura]
Desconto pedido pelo cliente: [se houver; vai como "a aprovar"]
Preciso de: tabela de investimento com total e condições.$t$),
('propostas', $t$Cliente: [nome da empresa]
Contato que decide: [nome]
Ramo e cidade: [ramo, cidade]
Momento e objetivo: [o que ele quer alcançar]
Plano: [plano escolhido ou "a equipe recomenda"]
Prazo para enviar: [data]
Informações da conversa: [cole aqui o briefing ou a conversa]
Preciso de: proposta em doc, mensagem de envio pelo WhatsApp e follow-up para 3 dias depois.$t$),
('pauteiro', $t$Marca: [BK ou nome do cliente]
Período: [semana ou mês]
Objetivo: [atrair, educar, vender, bastidores]
Datas importantes: [lançamentos, datas comemorativas]
Formatos: [arte, carrossel, Reels, stories]
Quantidade: [nº de posts]
Preciso de: calendário em tabela com data, tema, formato e objetivo.$t$),
('redatora', $t$Marca: [BK ou nome do cliente]
Tema do post: [assunto]
Formato: [arte única / carrossel de N telas / Reels]
Público: [quem vai ler]
Chamada para ação: [WhatsApp, site, comentar…]
Tom: [direto e próximo / mais formal / divertido]
Preciso de: texto da arte e legenda com hashtags.$t$),
('designer', $t$Marca: [BK ou nome do cliente]
Peça: [post de feed / story / capa / banner]
Tamanho: [1080 × 1350 / 1080 × 1920 / outro]
Texto da arte: [cole aqui]
Referência visual: [link ou descrição]
Cores e logo: [padrão da marca / outro]
Preciso de: a arte pronta, com visual autoral.$t$),
('social', $t$Marca: [BK ou nome do cliente]
Post: [link ou texto do post]
Objetivo: [alcance, mensagens, vendas]
Verba para impulsionar: [valor ou "sem verba"]
Preciso de: melhor horário, primeiro comentário, respostas para comentários e se vale impulsionar.$t$),
('roteirista', $t$Cliente: [nome]
Tipo de vídeo: [institucional / Reels / campanha / depoimento]
Duração: [segundos ou minutos]
Onde vai passar: [Instagram, YouTube, telão, TV]
Público: [quem vai assistir]
Mensagem principal: [a ideia que precisa ficar]
Entrevistados: [nomes e cargos, se houver]
Preciso de: roteiro em duas colunas (VÍDEO | ÁUDIO) com gancho e chamada final.$t$),
('decupagem', $t$Material: [nome do vídeo ou link]
Transcrição: [cole aqui, com os tempos se tiver]
Objetivo da edição: [vídeo final, cortes, matéria]
Preciso de: lista de trechos com tempo, o que é dito e se entra ou não, com as melhores falas marcadas.$t$),
('cortes', $t$Vídeo de origem: [link ou nome]
Trechos escolhidos: [tempos ou falas]
Redes: [Reels, TikTok, Shorts]
Quantidade de cortes: [3 a 5]
Preciso de: cortes verticais de 15 a 45 s com título na tela, legenda e música sugerida.$t$),
('analista', $t$Cliente: [nome da empresa]
O que a empresa faz: [resumo]
Público: [quem compra]
Páginas: [início, serviços, sobre, contato…]
Domínio: [já tem / precisa registrar]
Referências de que gosta: [links]
Preciso de: briefing e mapa do site em lista (seção · objetivo · conteúdo).$t$),
('redator-web', $t$Cliente: [nome da empresa]
Página ou seção: [qual]
Mapa do site: [cole aqui ou "seguir o mapa da tarefa anterior"]
Diferenciais reais: [o que o cliente disse]
WhatsApp de contato: [número]
Preciso de: textos curtos e escaneáveis, com chamada para o WhatsApp. Depoimentos só com [depoimento real do cliente].$t$),
('revisor-codigo', $t$Repositório: [bkservicoss/nome]
O que mudou: [descrição ou link do commit]
Pontos de atenção: [segurança, celular, desempenho]
Preciso de: revisão com lista de problemas por gravidade e o que corrigir.$t$),
('revisora', $t$O que revisar: [cole o texto ou o link]
Onde vai ser usado: [site, post, proposta, mensagem]
Para quem: [cliente ou público]
Preciso de: revisão de marca, voz de equipe, ortografia, números e preços, com a versão corrigida.$t$)
)
update equipe.ia_funcionarios f set modelo_pedido = m.t, modelo_padrao = m.t from m where f.id = m.id;
