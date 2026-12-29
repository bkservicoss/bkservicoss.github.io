-- 019: forma de aquisição do cliente (paga, cortesia, permuta) e padrões dos pedidos da Empresa de IA
-- escritos para virar formulário (Campo: [dica], [A / B] escolhe uma, [+ A / B] escolhe várias, Campo*: obrigatório).

alter table equipe.clientes add column if not exists aquisicao text not null default 'paga';
do $$ begin
  alter table equipe.clientes add constraint clientes_aquisicao_check check (aquisicao in ('paga', 'cortesia', 'permuta'));
exception when duplicate_object then null; end $$;
comment on column equipe.clientes.aquisicao is 'Controle interno: paga, cortesia (gratuita) ou permuta. Cortesia e permuta não geram contrato nem receita.';

create temporary table novos_padroes (id text primary key, txt text) on commit drop;
insert into novos_padroes values
('gestora', E'O que precisa ser feito*: [descreva o pedido]\nPara quem: [cliente ou uso interno da BK]\nResultado esperado: [+ proposta / post / roteiro / site / texto / arte / vídeo]\nPrazo: [data]\nInformações que já temos: [links, arquivos, conversas]\nObservações: [tom, restrições, o que evitar]'),
('recepcao', E'Cliente*: [nome da empresa]\nRamo: [ex.: assistência técnica, clínica, restaurante]\nCidade e bairro: [cidade, bairro]\nMomento: [acabou de abrir / já funciona / vai inaugurar]\nComo chegou: [WhatsApp / Google / Instagram / Indicação / Site]\nMensagem do cliente: [cole aqui o que ele escreveu]\nPreciso de: [briefing organizado / resposta para o WhatsApp / as duas coisas]'),
('consultor', E'Cliente*: [nome da empresa e ramo]\nCidade: [cidade]\nMomento: [acabou de abrir / já funciona / vai inaugurar]\nObjetivo: [+ aparecer no Google / vender mais / encher a inauguração / fortalecer a marca]\nO que já tem: [+ Instagram / site / logo / WhatsApp Business / anúncios]\nFaixa de investimento: [se o cliente disse]\nPreciso de: diagnóstico curto e o plano recomendado, com o porquê.'),
('orcamentista', E'Cliente*: [nome da empresa]\nPlano escolhido: [Largada / Inauguração / Presença / Crescimento / Destaque / a equipe recomenda]\nAvulsos: [+ landing page / site institucional / vídeo institucional]\nDuração: [meses]\nCondição: [mensal / semestral / combo de abertura]\nDesconto pedido pelo cliente: [se houver; vai como "a aprovar"]\nPreciso de: tabela de investimento com total e condições.'),
('propostas', E'Cliente*: [nome da empresa]\nContato que decide: [nome]\nRamo e cidade: [ramo, cidade]\nMomento e objetivo: [o que ele quer alcançar]\nPlano: [Largada / Inauguração / Presença / Crescimento / Destaque / a equipe recomenda]\nPrazo para enviar: [data]\nInformações da conversa: [cole aqui o briefing ou a conversa]\nPreciso de: proposta em doc, mensagem de envio pelo WhatsApp e follow-up para 3 dias depois.'),
('pauteiro', E'Marca*: [BK ou nome do cliente]\nPeríodo: [próxima semana / próximo mês / outro]\nObjetivo: [+ atrair / educar / vender / bastidores]\nDatas importantes: [lançamentos, datas comemorativas]\nFormatos: [+ arte / carrossel / Reels / stories]\nQuantidade: [nº de posts]\nPreciso de: calendário em tabela com data, tema, formato e objetivo.'),
('redatora', E'Marca*: [BK ou nome do cliente]\nTema do post*: [assunto]\nFormato: [arte única / carrossel / Reels]\nPúblico: [quem vai ler]\nChamada para ação: [WhatsApp / site / comentar / salvar]\nTom: [direto e próximo / mais formal / divertido]\nPreciso de: texto da arte e legenda com hashtags.'),
('designer', E'Marca*: [BK ou nome do cliente]\nPeça: [post de feed / story / capa / banner]\nTamanho: [1080 × 1350 / 1080 × 1920 / 1080 × 1080 / outro]\nTexto da arte: [cole aqui]\nReferência visual: [link ou descrição]\nCores e logo: [padrão da marca / outro]\nPreciso de: a arte pronta, com visual autoral.'),
('social', E'Marca*: [BK ou nome do cliente]\nPost: [cole aqui o link ou o texto do post]\nObjetivo: [alcance / mensagens / vendas]\nVerba para impulsionar: [valor ou "sem verba"]\nPreciso de: melhor horário, primeiro comentário, respostas para comentários e se vale impulsionar.'),
('roteirista', E'Cliente*: [nome]\nTipo de vídeo: [institucional / Reels / campanha / depoimento]\nDuração: [segundos ou minutos]\nOnde vai passar: [+ Instagram / YouTube / telão / TV]\nPúblico: [quem vai assistir]\nMensagem principal: [a ideia que precisa ficar]\nEntrevistados: [nomes e cargos, se houver]\nPreciso de: roteiro em duas colunas (VÍDEO | ÁUDIO) com gancho e chamada final.'),
('decupagem', E'Material*: [nome do vídeo ou link]\nTranscrição: [cole aqui, com os tempos se tiver]\nObjetivo da edição: [vídeo final / cortes / matéria]\nPreciso de: lista de trechos com tempo, o que é dito e se entra ou não, com as melhores falas marcadas.'),
('cortes', E'Vídeo de origem*: [link ou nome]\nTrechos escolhidos: [tempos ou falas]\nRedes: [+ Reels / TikTok / Shorts]\nQuantidade de cortes: [3 a 5]\nPreciso de: cortes verticais de 15 a 45 s com título na tela, legenda e música sugerida.'),
('analista', E'Cliente*: [nome da empresa]\nO que a empresa faz: [resumo]\nPúblico: [quem compra]\nPáginas: [+ início / serviços / sobre / contato / portfólio / blog]\nDomínio: [já tem / precisa registrar]\nReferências de que gosta: [links]\nPreciso de: briefing e mapa do site em lista (seção · objetivo · conteúdo).'),
('redator-web', E'Cliente*: [nome da empresa]\nPágina ou seção: [qual]\nMapa do site: [cole aqui ou "seguir o mapa da tarefa anterior"]\nDiferenciais reais: [o que o cliente disse]\nWhatsApp de contato: [número]\nPreciso de: textos curtos e escaneáveis, com chamada para o WhatsApp. Depoimentos só com [depoimento real do cliente].'),
('revisor-codigo', E'Repositório*: [bkservicoss/nome]\nO que mudou: [descrição ou link do commit]\nPontos de atenção: [+ segurança / celular / desempenho / acessibilidade]\nPreciso de: revisão com lista de problemas por gravidade e o que corrigir.'),
('revisora', E'O que revisar*: [cole o texto ou o link]\nOnde vai ser usado: [site / post / proposta / mensagem]\nPara quem: [cliente ou público]\nPreciso de: revisão de marca, voz de equipe, ortografia, números e preços, com a versão corrigida.');

-- Quem não personalizou ganha o padrão novo; quem personalizou mantém o seu (e "Restaurar original" traz o novo).
update equipe.ia_funcionarios f
   set modelo_pedido = case when f.modelo_pedido is null or f.modelo_pedido = f.modelo_padrao then n.txt else f.modelo_pedido end,
       modelo_padrao = n.txt
  from novos_padroes n where n.id = f.id;
