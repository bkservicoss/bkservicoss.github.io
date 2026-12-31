<p align="center"><img src="assets/logo_bk_completo.png" alt="BK Serviços &amp; Sistemas" width="360"></p>

<p align="center"><b>Site oficial da BK Serviços &amp; Sistemas: Serviços, Sistemas e Soluções Tecnológicas desde 2009.</b><br>
HTML, CSS e JavaScript puros no GitHub Pages, com Área da Equipe (Supabase) para editar o site e gerir o trabalho.</p>

<p align="center">
  <img src="https://img.shields.io/badge/status-no%20ar-E47800" alt="Status: no ar">
  <img src="https://img.shields.io/badge/plataforma-GitHub%20Pages-1A1A1A" alt="Plataforma: GitHub Pages">
  <img src="https://img.shields.io/badge/linguagem-HTML%20%7C%20CSS%20%7C%20JS-A85400" alt="Linguagem: HTML, CSS e JS">
  <img src="https://img.shields.io/badge/banco-Supabase-B09060" alt="Banco: Supabase">
  <img src="https://img.shields.io/badge/uso-privado-F0A83C" alt="Uso privado">
</p>

---

## Sumário

1. [Visão geral](#visão-geral)
2. [Estado do projeto](#estado-do-projeto)
3. [Seções do site](#seções-do-site)
4. [Área da Equipe](#área-da-equipe)
5. [Identidade visual](#identidade-visual)
6. [Como atualizar o conteúdo](#como-atualizar-o-conteúdo)
7. [Publicação e domínio](#publicação-e-domínio)
8. [Ligar o banco da Área da Equipe](#ligar-o-banco-da-área-da-equipe)
9. [Estrutura do repositório](#estrutura-do-repositório)
10. [Banco integrado da BK Serviços & Sistemas](#banco-integrado-da-bk-serviços--sistemas)
11. [Segurança](#segurança)
12. [Pendências](#pendências)

## Visão geral

| Item | Definição |
|---|---|
| Endereço | https://bkservicoss.com.br (antes https://bkservicoss.github.io, que passa a redirecionar) |
| Nome | **BK Serviços &amp; Sistemas** (antes BK Serviços, Produção &amp; Comunicação) |
| Slogan | Serviços, Sistemas e Soluções Tecnológicas |
| Objetivo | Apresentar a BK, seus serviços, sistemas e eventos, e levar o visitante ao WhatsApp ou ao pedido de orçamento |
| Inspiração | Site do Moenda Café: montagem na rolagem, faixa em loop, contadores e chamadas constantes |
| Tecnologia | `index.html` + `landing.css` + `landing.js`, sem etapa de compilação |
| Contato principal | WhatsApp (27) 99807-5772, com mensagem pronta |

## Estado do projeto

| Parte | Estado |
|---|---|
| Página completa (hero até rodapé) e versão para celular | Pronta |
| Serviços sob orçamento e formulário de pedido | Prontos, gravando na área `equipe` do banco integrado (função `equipe-orcamento`) |
| Área da Equipe (`/equipe/`) | Ligada ao banco integrado; falta expor a área `equipe` na Data API e criar o primeiro administrador |
| Domínio `bkservicoss.com.br` | DNS apontado e domínio ligado no Pages (arquivo `CNAME`); falta só ativar o HTTPS quando o certificado sair |
| Banco Supabase | Banco integrado *BK Serviços & Sistemas* (`nmrxdymgxqlgrgeizgso`), área `equipe` |

## Seções do site

| Seção | Conteúdo |
|---|---|
| Hero | "Serviços, sistemas e soluções tecnológicas." e um vídeo que se monta com a rolagem, numa moldura de cinema: duas películas (`.pelicula` com `.fita` e `.rolo`) rolando da direita para a esquerda, em preto e branco (fita grafite, palavras e furinhos brancos); só os quadros ímpares mostram palavra, os pares ficam lisos para a faixa não cansar a vista. No Construtor, a película fica parada e é uma grade (*Película*): dá para editar, adicionar ou remover quadros (cada palavra aparece duas vezes para o rolo emendar sem corte) |
| Faixa | Veículos e marcos em loop: Record News ES, BandNews FM ES, RedeTV ES, TV Faesa, Prêmio 2014 |
| Sobre a BK | Apresentação institucional e os cinco diferenciais |
| Quatro frentes | Audiovisual, eventos e ao vivo, comunicação e jornalismo, sistemas e tecnologia |
| Como funciona | Processo em quatro passos |
| Sistemas | iLerta, BK WebBuilder, BK Storyworks, dFAST, wFAST, BK Game Party e BK Eventos (premiado na Semana de C&T). Todos os cartões são clicáveis e abrem o site do sistema em nova aba (Storyworks em bkstoryworks.com.br; WebBuilder, iLerta, dFAST, wFAST, BK Game Party e BK Eventos em bkservicoss.com.br/bkwebbuilder/, /ilerta/, /dfast/, /wfast/, /bkgameparty/ e /bkeventos/). Etiqueta vermelha `.tag-dev` "Em desenvolvimento" no iLerta e no wFAST (o BK Game Party está finalizado, sem a etiqueta desde 15/12/2026). O cartão do BK Game Party também foi incluído na página publicada e no rascunho do Construtor (banco) |
| Números | Contadores animados |
| Eventos | Headscon XP 2026, Pokémon Arena 2026, Anime Dark e Semanas de C&T |
| Serviços sob orçamento (`#pacotes`) | Abas por frente e cartões de serviço, **sem preços** (editáveis no Construtor) |
| Pedido de orçamento (`#orcamento`) | Formulário que vai para a Área da Equipe e por e-mail |
| Fotos dos serviços | Cada cartão de *O que a gente faz* tem uma imagem no topo (`.frente-foto`, `assets/servicos/`). As de agora são ilustrações provisórias da marca: troque pelas fotos reais no Construtor (clique duplo na imagem → enviar) |
| Trabalhos em destaque | Seção `#trabalhos` (no menu como *Trabalhos*), inspirada no portfólio: cartões com imagem, categoria, título, texto e link (portfólio de vídeos ou eventos), mais o botão *Ver todos os trabalhos*. Grade *Trabalhos em destaque* no Construtor, com + Cartão e ⇅ Ordenar |
| Clientes | Seção `#clientes` (no menu como *Clientes*), depois dos eventos: cartões dos sites feitos para clientes, com a imagem de divulgação do próprio site, cidade, texto e link *Visitar o site*. Primeiro cliente: [LucasCell](https://lucascell.com.br/). Usa a grade de sistemas (`.apps`) no Construtor, com + Cartão para incluir novos clientes |
| Voz de equipe | Todos os textos falam da BK como um time especializado e alinhado ("uma equipe alinhada do começo ao fim", "Quatro frentes, uma só equipe", "quem te atende já faz parte da equipe que vai tocar o seu projeto") |
| Contato e rodapé | Um único encerramento na seção `#contato`: "Tem um projeto pra tirar do papel?", botão de WhatsApp e *Ver serviços*, e a ficha (WhatsApp, e-mail, Instagram, portfólio, atendimento presencial em todo o Espírito Santo e remoto em todo o Brasil). O rodapé (`footer.rodape`, logo centralizado e links) fica dentro de `#pagina`, então é editável no Construtor: trocar, mover ou apagar o logo, editar o texto e os links (grade *Links do rodapé*, com + Cartão) |
| Convite interativo (`/convite/`) | Endereço curto para a bio: **bkservicoss.com.br/show** (pasta `show/`, redireciona para o convite já com o código). Página fora do menu, aberta só pelo QR Code (`convite/qr-convite.png` e `.svg`): sem o código do QR mostra "Este convite abre pelo QR Code". Roda sozinha como um espetáculo em atos, sem precisar tocar em nada: leitura do QR (o próprio QR Code do convite, com a logo da BK), boas-vindas com o logo (proporção certa no celular e no computador), cortinas, Audiovisual, Comunicação e jornalismo, Eventos e ao vivo, BK WebBuilder, BK Storyworks, Sistemas e IA, e o grande final com fogos e o botão de orçamento no WhatsApp. Trilha original: remix techno de uma marchinha de picadeiro composta para o convite (128 BPM, bumbo quatro por quatro, chimbal no contratempo, palmas, baixo rolando com sidechain, melodia de circo em synth com eco, quebra com arpejo e subida) em loop infinito de 24 compassos: sem introdução nem final, a virada do último compasso cai no prato do início e a música entra com volume subindo devagar; começa junto com a leitura do QR, sem efeito sonoro de scanner; tocada pelo próprio navegador com Web Audio, sem arquivo de áudio nem música de terceiros: o som já vem ligado e começa sozinho quando o navegador deixa; no iPhone e no Android, que só tocam som depois de um toque, o QR Code fica na tela "pronto para ler" (*Toque no QR Code para ler*) e o toque é a própria leitura, já com som (mesmo com o iPhone na chave de silencioso); botão 🔊/🔇 para silenciar; pausa junto com o espetáculo. Cada ato fica cerca de 11 segundos na tela, com botões *Voltar* (quadro anterior), pausa e *Pular*; respeita `prefers-reduced-motion`. Os números ficam em *Comunicação → Convite QR* (escanearam, até que quadro assistiram, viram até o final, chamaram no WhatsApp, últimos 30 dias, QR para baixar; migrações 025 e 026) |

## Área da Equipe

O **ERP central** da BK Serviços & Sistemas, no visual da BK (laranja e grafite). Funções inspiradas em Omie, Odoo, Conta Azul e Zoho/HubSpot. Todo registro leva a etiqueta do módulo (BK, Storyworks, WebBuilder, iLerta) e cada pessoa vê só os módulos das equipes de que participa.

| Área | O que tem | Quem usa |
|---|---|---|
| **Empresa de IA** | Abre na **Agenda da semana**: calendário visual com cor e ícone por tipo (rotinas automáticas, posts da pauta, follow-ups da prospecção, tarefas do CRM, contas a receber e a pagar, domínios e contratos), linha do "agora", destaque grande da próxima ação, filtro por tipo e lista por dia no celular. Depois, o **FuncIonArios · O Escritório Virtual da BK Serviços**: um prédio em pixel art, um andar por setor, em que cada FuncionArIo com tarefa fica à mesa (digitando quando está trabalhando, com papéis quando há fila), quem está livre anda pela sala e um balão mostra **!** (pronto para aprovar) ou **?** (precisa de ajuda); clicar abre a ficha com as tarefas e o botão de delegar, e o prédio se atualiza a cada minuto. O motor fica em `equipe/funcionarios/escritorio.js`, sem banco e sem nada da BK fixo, para ser oferecido depois a clientes. A aba **📋 Tarefas** é visual: fluxo das etapas com contadores (toque para filtrar), gráfico de tarefas em aberto por andar e quadro de cartões por etapa; cada tarefa abre com linha do tempo, resumo, números da entrega, pendências, links em cartões e o resultado em **slides** (tabelas viram cartões e mensagens viram balões com botão de copiar), com o texto completo em "Ler tudo". A aba **🧭 Como funciona** mostra o caminho da tarefa e o organograma. Abaixo do prédio ficam os cartões dos **FuncionArIos**: personas internas por andar (Gestão, Comercial, Conteúdo e redes, Audiovisual, Sites e sistemas, Qualidade). Você **delega** uma tarefa, ela entra na fila, uma tarefa agendada do Claude executa com a skill `bk-empresa-ia` de hora em hora e devolve o resultado (texto e links). Você **aprova**, **devolve com comentário** (nova rodada) ou **cancela**. O pedido é um **formulário**: cada FuncionArIo tem um padrão (migrações 015 e 019) que vira caixas, botões de escolha (uma ou várias), calendário e números, com campos obrigatórios; os dados do cliente escolhido preenchem sozinhos os campos de mesmo nome e o título; dá para trocar para texto livre. O administrador edita os padrões na aba *Padrões dos pedidos*, com a prévia do formulário ao lado e a explicação da sintaxe. Uma proposta com cliente e valores, ao ser **aprovada**, vira sozinha um orçamento (rascunho) em *Vendas → Propostas* (migração 018) | Todos os membros da BK |
| Vendas | **Prospecção** (empresas recém-abertas achadas pelo Prospector B2B, começando pela Serra e abrindo em anéis pela Grande Vitória: pontuação, presença digital e **dossiê** completo de cada empresa, com resumo, mercado e concorrência, dores, o que oferecer, melhor canal e horário, frase de abertura, roteiro, perguntas, objeções com respostas e fontes; a equipe faz o contato e **relata** o resultado em botões (canal, como foi, o que aconteceu, retorno combinado); o relato atualiza a base na hora pela função `prospect_relatar` (retorno agendado, descarte, "não contatar" ou orçamentário com tarefa no CRM) e vai para o Prospector refinar o dossiê; migração 020; filtro por **situação do site**: sem site, desatualizado há mais de 1 ano, desatualizado há mais de 6 meses, site em dia e data a conferir, calculada pela data da última atualização percebida no site e pela evidência registrada; migração 027), funil em kanban (arrastar entre etapas, probabilidade, previsão ponderada, motivo de perda; proposta recusada exige o motivo: preço, prazo, concorrência, escopo, sem orçamento, sem resposta, adiado ou outro, com o resumo dos motivos na aba de propostas), propostas comerciais com itens e impressão em PDF, pedidos de orçamento dos sites (viram oportunidade), catálogo interno de serviços com preço de referência, metas por vendedor com comissão | Administrador e Vendedor |
| Clientes | Ficha do cliente em cartões (Cadastro, Negócio, Visão 360° com indicadores agrupados em Receita, Comercial e Relacionamento, tabelas de contratos, orçamentos e domínios com valores alinhados à direita, Registrar contato, Tarefas e Histórico), num grid de 8 px e com uma única ação principal. CRM em duas bases: **Clientes** (contrataram um serviço; ativo ou inativo, com serviço contratado e data) e **Orçamentários** (pediram orçamento e ainda não contrataram). Um orçamentário vira cliente pelo botão **Virou cliente** ou quando a oportunidade é ganha em Vendas. Aba **Contratos** (nº automático CT-AAAA-NNN, objeto, modalidade: projeto, recorrente, manutenção ou suporte, valor total e mensal, vigência, aviso prévio, renovação automática, link do contrato assinado; indicadores de vigentes, a vencer, vencidos e MRR). Na ficha, a **Visão 360° do cliente**: serviços contratados, valor total contratado (TCV), faturamento realizado (LTV), ticket médio, MRR, orçamentos emitidos, valor orçado, taxa de conversão, a receber e em atraso, cliente desde, contrato vigente com vigência e dias para o vencimento, lista de contratos e de orçamentos (propostas comerciais) com itens e valores. Um contrato vigente converte o orçamentário em cliente (migração 017). No contrato, **Gerar cobranças** cria as parcelas em *Financeiro → Contas a receber* pela periodicidade e vigência, sem duplicar, e **Documento do contrato** abre o contrato pronto para imprimir ou salvar em PDF e assinar pelo gov.br (migração 018). Aba **Domínios**: registro de cada domínio (Registro.br ou outro registrador), titular, expiração, renovação automática e situação, para os clientes e os domínios da própria BK, com aviso no celular a 6 meses, 1 mês, 7 dias e 1 dia do vencimento. Campo **Aquisição** (paga, cortesia ou permuta, controle interno, migração 019): cortesia e permuta aparecem com selo na ficha e não contam como contrato nem receita. Cadastro com razão social e endereço completo (CEP, logradouro, número, complemento, bairro). Cadastro PF/PJ com contato (quem decide), momento e objetivo, ficha com histórico, tarefas e as tarefas da Empresa de IA ligadas a ele, follow-ups, exportação em CSV e a lista de **todos os módulos** (só o administrador da BK) | Administrador, Vendedor e Financeiro |
| Financeiro | Painel com previsão de 7, 30 e 90 dias, contas a receber e a pagar (parcelas, recorrência mensal, baixa, cancelamento, estorno), fluxo de caixa de 12 meses, DRE gerencial por mês e plano de contas. Soma as vendas da loja da Storyworks e as cobranças pagas do WebBuilder | Administrador e Financeiro |
| Comunicação | **Convite QR** (painel do convite interativo: quantos escanearam, funil de até onde assistiram, quantos viram até o final e chamaram no WhatsApp, por período, e o QR para baixar). Calendário editorial por canal e situação, com as **peças dos andares 2 e 3 da Empresa de IA** entrando sozinhas e mudando de situação com a tarefa (em produção, aprovação, agendado; migração 021) e tudo refletido na Agenda da semana, banco de ideias, campanhas com período, orçamento e resultado, modelos de mensagem para WhatsApp e e-mail, **link de divulgação** de cada site (prévia do WhatsApp), **acessos do site** (com **links com rastreio** para cada canal; a origem da visita vai anotada no pedido de orçamento) (visitas, aparelhos diferentes, toques no WhatsApp e pedidos de orçamento por dia, semana, mês, semestre e ano, com comparação ao período anterior e gráfico de 30 dias, como no painel do LucasCell), mural de avisos | Administrador, Vendedor, Escritor, Treinador, Desenvolvedor e Modelista |
| Concorrência | Área restrita (Administrador e Vendedor; outros níveis em Administrativo → Permissões). **Raio-X** do mês com ranking visual das estratégias de melhor desempenho observado, ajustes na pauta, estratégias de venda, ideia de anúncio, melhoria no site, lacunas e fontes, mais a situação do último pedido (devolver ao Bruno, pedir um novo); **Base de concorrentes** (`equipe.concorrentes`, como Clientes e Orçamentários: ficha com empresa, presença digital, análise, ameaça e histórico, busca e filtro por grupo); **Método** editável que o FuncionArIo segue (migrações 023 e 024) | Administrador e Vendedor |
| Módulos | Um cartão por módulo (Storyworks, WebBuilder, iLerta, BK) com indicadores e atalhos para o painel e o site de cada um | Todos os membros |
| wFAST | Bots de respostas rápidas para WhatsApp (API oficial da Meta): **Conversas** (as que esperam a equipe no topo, histórico, resposta pelo número do bot, devolver ao bot, encerrar), **Bots** (textos, horário, IA, conexão com a Meta e liga/desliga) e **Respostas** (menu numerado e palavras-chave, com prévia) | Administrador, Vendedor e Desenvolvedor da equipe BK |
| Administrativo | Membros e equipes, permissões por área, **e-mail, chaves de API e domínio de cada módulo**, dados da empresa (usados nas propostas) e auditoria das mudanças | Só o administrador da BK |
| Designer | Botões do Início, textos do painel e das propostas, e o **Construtor de Sites** (GrapesJS) | Só o administrador da BK |

- **Acessos do site** (migração 018): o `landing.js` chama `equipe.site_contar` só em `bkservicoss.com.br`, uma visita por sessão, sem robôs e sem os aparelhos logados na Área. Guarda só somas por período (`equipe.site_medicao`), nada de IP, nome ou histórico, com freio de 120 chamadas por minuto. O painel lê `equipe.site_numeros('bk')` (precisa de Comunicação no módulo BK).
- **Conteúdo da semana** (tarefa agendada do Claude, quintas às 14:36): lê o doc *Linha editorial · Redes da BK* e coloca na fila da Empresa de IA as peças da semana seguinte (carrossel, card, Reels, stories e bastidores), cada uma com o FuncionArIo responsável. A rotina de hora em hora produz e tudo espera a sua aprovação.
- **Raio-X da concorrência** (tarefa agendada do Claude, dia 2 de cada mês às 10:17): coloca na fila o raio-X do mês para o Bruno Azevedo, Analista de mercado e concorrência (2º andar), que segue o Método da área **Concorrência** e grava o resultado lá: só dados públicos, ranking das 5 estratégias de melhor desempenho observado, 3 ajustes na pauta (lidos pela rotina Conteúdo da semana), 1 ideia de anúncio, 1 melhoria no site e as lacunas. Inspiração, nunca cópia (migrações 022 a 024).
- **Prospecção da semana** (tarefa agendada do Claude, segundas e quintas às 07:34): segue o doc *Playbook de prospecção · BK*, procura empresas abertas há 15 a 365 dias começando pela Serra e avançando em anéis pela Grande Vitória, pontua, monta o dossiê de cada uma e grava em *Vendas → Prospecção*. Também completa dossiês pendentes; a fila de hora em hora processa os relatos da equipe. Não envia nada: o contato é sempre da equipe. O botão **Nova busca** da tela pede uma busca na hora ao Prospector (fila da Empresa de IA).
- **Resumo da manhã** (tarefa agendada do Claude, segunda a sábado às 06:39): notificação no celular com a fila da Empresa de IA, pedidos do site, prospecção, propostas sem resposta, tarefas do dia, **analista financeiro** (atrasos, saldo previsto em 7 e 30 dias e alerta se o caixa previsto ficar negativo) e **pós-venda** (cria no CRM as tarefas de acompanhamento, pedido de avaliação no Google e oferta de manutenção).
- **Alertas diários** (tarefa agendada do Claude *BK · Alertas de domínios e contratos*, 08:41): lê `equipe.dominios` e `equipe.contratos`, avisa no celular nos marcos (domínios: 6 meses, 1 mês, 7 dias, 1 dia e vencido; contratos: 1 mês ou aviso prévio, 7 dias e vencido), grava em `equipe.alertas_enviados` para não repetir e cria a tarefa de renovação no CRM.
- **Nome por dentro:** desde a migração 014 o sistema se chama **Área da Empresa de IA** (título, tela de entrada, início e rodapé). No site público o botão continua **"Área da equipe"**.
- **Empresa de IA:** tabelas `equipe.ia_funcionarios` e `equipe.ia_tarefas` (só leitura direta; escrita pelas funções `equipe.ia_delegar` e `equipe.ia_decidir`, e pela rotina com service_role), área `empresa` em `acesso_areas` e no `meu_acesso` (migração `014_empresa_ia.sql`). Status: na fila → trabalhando → pronta para aprovar → aprovada (ou cancelada; erro pede ajuda). A rotina nunca envia, publica ou cobra nada.
- E-mail, chaves de API e domínio de todos os módulos são configurados só aqui; os painéis da Storyworks e do WebBuilder não têm mais essas abas.
- Redator e Referências saíram da Área da Equipe e continuam na Mesa da Storyworks.
- Banco: tabelas `equipe.clientes`, `interacoes`, `tarefas`, `oportunidades`, `propostas`, `servicos`, `metas`, `titulos`, `categorias_fin`, `campanhas`, `posts`, `modelos_mensagem`, `avisos`, `empresa`, `auditoria` e `acesso_areas` (migração `009_erp_central.sql`). O acesso por área e módulo é conferido no banco pela função `equipe.pode(area, modulo)`.
- O Construtor edita o conteúdo de `#pagina` do `index.html` (o cabeçalho e o rodapé ficam no código) e os serviços sob orçamento. Rascunho em `site_rascunho`, no ar em `site_publicado`, histórico em `site_versoes`. Todo HTML/CSS passa por `sanitizar.js`.
- **Construtor profissional** (modo Visual): toda a página é feita de caixas editáveis.
  | Recurso | Como usar |
  |---|---|
  | Editar textos e imagens | Clique duas vezes no texto ou na imagem (a galeria já traz os logos dos apps e as imagens enviadas) |
  | Adicionar cartão | Selecione a grade (Sistemas, Serviços, Eventos, Passos, Selos, Etiquetas, Colunas, Perguntas, Galeria, Números) e clique em **+ Cartão** na barra laranja: entra uma cópia do último cartão |
  | Remover, duplicar, mover | Barra da caixa selecionada: ▲ ▼ (mudar a ordem), seta (caixa de fora), ⠿ (arrastar), copiar e lixeira. Seções também sobem e descem |
  | Cartão como grupo | O 1º clique em qualquer parte de um cartão seleciona o **cartão inteiro** (para arrastar com ⠿, mover com ▲ ▼ ou duplicar); o 2º clique seleciona a parte (texto, imagem); clique duplo edita |
  | Ordenar | Com a grade selecionada, **⇅ Ordenar** abre a lista dos cartões: arraste ou use ▲ ▼ e clique em *Aplicar a ordem* |
  | Cores | Selecione qualquer caixa ou botão e clique em **🎨** na barra: cor do **fundo** e do **texto** (paleta da marca, verde do WhatsApp e outras, ou *Outra cor*). Em botões, a borda acompanha o fundo |
  | Cor de uma palavra | Clique duas vezes no texto, **grife** a palavra e use o **A sublinhado** da barra de texto (cor) ou o **A com fundo** (marca-texto). *Sem cor* tira a pintura |
  | Botão de rede social | Bloco *Botão de rede social* (modelo "FALE AGORA por WhatsApp"): textos editáveis com clique duplo, cores pelo 🎨 e **Rede** para trocar o ícone pelo acervo (WhatsApp, Instagram, Facebook, YouTube, TikTok, X, LinkedIn, Threads, Telegram, Discord, Spotify, Twitch, Pinterest, Gmail, Google Maps, Pix, E-mail, Telefone, Site). O link fica em *Atributos* |
  | Camadas | Aba *Camadas* lista tudo com nomes em português (Seção · Sobre a BK, Grade de sistemas, Cartão de sistema…) |
  | Pacotes | Aparecem na prévia do editor; clique duas vezes neles para abrir a aba PACOTES (criar, remover e ordenar categorias e pacotes) |
  | Salvar | **Ctrl+S** salva o rascunho; o editor também salva sozinho a cada 2 minutos quando há mudança. O site só muda ao **Publicar** |
  | Blocos | *Básicos*, *Estrutura*, *Seções prontas* (Chamada em faixa laranja, Imagem + texto, Perguntas frequentes, Galeria) e *Peças da BK* (Cartão de sistema, Grade de sistemas, Evento, Cartões de serviço, Passo a passo, Selos, Faixa em loop, Números) |
- O cabeçalho tem o botão **Área da equipe** (cadeado âmbar, ao lado de *Pedir orçamento*), como na BK Storyworks; no celular aparece só o cadeado. O rodapé também leva para `equipe/`.
- **Link de divulgação** (*Comunicação → Link de divulgação*): um por site da BK (BK Serviços, Storyworks, WebBuilder, wFAST e BK Game Party; o do wFAST e o do BK Game Party são editados por quem tem Comunicação no módulo BK, migrações `012_divulgacao_wfast.sql` e `013_divulgacao_gameparty.sql`). Edita o **título**, o **texto** e a **imagem** da prévia que o WhatsApp mostra ao colar o link, e a **mensagem** do link de divulgação (`wa.me`, abre o WhatsApp com a mensagem e o endereço prontos para enviar).

  | Peça | Como funciona |
  |---|---|
  | Imagem | Fica a logo padrão do site. *Trocar logo* monta a imagem 1200 × 630 com a logo no centro, sobre o fundo da marca; marque *a imagem já está pronta* para usar uma arte 1200 × 630 inteira. *Voltar para a logo padrão* desfaz |
  | Prévia | Ao lado, igual ao WhatsApp, mudando enquanto você digita |
  | Link | *Copiar link* e *Abrir no WhatsApp* |
  | Banco | Tabela `equipe.divulgacao` (migração `010_divulgacao.sql`, leitura pública, edição por quem tem Comunicação no módulo); imagens em `equipe-site/divulgacao/<módulo>/` |
  | No site | O WhatsApp não roda JavaScript, então a rotina **Prévia do WhatsApp** de cada site (`.github/workflows/divulgacao.yml`, a cada 30 minutos, sem token) roda `ferramentas/divulgacao.py`, grava as tags `og:`/`twitter:` no `index.html` e publica só se algo mudou. Aqui ela roda no próprio repositório; na Storyworks e na WebBuilder, no repositório público de cada site (`bkservicoss/bkstoryworks` e `bkservicoss/bkwebbuilder`) |

  O WhatsApp guarda a prévia de links já enviados por um tempo; para ver a nova na hora, mande o link com um `?v=2` no fim. Prévia padrão da BK: `assets/og-bkservicoss.jpg` (1200 × 630), sempre com endereço completo `https://bkservicoss.com.br/...`.
- **wFAST**: subárea da BK: as tabelas ficam aqui na área `equipe`, com o prefixo `wfast_` (`wfast_bots`, `wfast_respostas`, `wfast_conversas`, `wfast_mensagens` e `wfast_segredos_bot`, migração `011_wfast.sql`). O código do bot fica no repositório privado `bkservicoss/wfast-app`. Salvar o token da Meta, testar a conexão e responder conversas passam pela função `wfast-painel`, publicada pelo `wfast-app`; o token nunca chega ao navegador. A área entra em *Administrativo → Permissões* e no `equipe.meu_acesso()` só no módulo BK.
- Ações sensíveis pedem o autenticador (2FA). No aplicativo, a entrada aparece como `BK Serviços & Sistemas · Equipe`.

## Identidade visual

Segue o **Manual e Análise de Marca da BK**.

| Elemento | Valor |
|---|---|
| Laranja BK | `#E47800`, destaques, botões e títulos grandes |
| Laranja Profundo | `#A85400`, títulos sobre fundo claro e hover |
| Âmbar | `#F0A83C`, realces sobre fundo escuro |
| Dourado BK | `#B09060`, detalhes finos e a linha "SERVIÇOS &amp; SISTEMAS" da logo |
| Grafite | `#1A1A1A`, textos e fundos escuros |
| Areia | `#F5F1EB`, fundo claro |
| Títulos | Montserrat ExtraBold Itálico (Google Fonts) |
| Textos | Inter (Google Fonts) |
| Logotipo | Símbolo no cabeçalho; logo completo com "SERVIÇOS &amp; SISTEMAS" no rodapé, com 300 px ou mais |

## Como atualizar o conteúdo

Pelo navegador, sem instalar nada:

1. Abra o repositório no GitHub e clique no arquivo.
2. Clique no lápis (**Edit this file**), faça a mudança e clique em **Commit changes**. O site atualiza em 1 ou 2 minutos.

| O que mudar | Onde fica |
|---|---|
| Sistemas | Cartões no próprio HTML de `#apps` (editáveis no Construtor: troque nome, texto, logo e cor, duplique ou apague cartões; bloco *Cartão de sistema*). Para o cartão inteiro virar link, ponha dentro dele um link com a classe `app-link` (ex.: "Conhecer o site →"). `APPS` em `landing.js` só entra se a lista estiver vazia |
| Eventos | Linhas no próprio HTML de `#lista-eventos` (editáveis no Construtor; bloco *Evento (linha)*). `EVENTOS` em `landing.js` só entra se a lista estiver vazia |
| Número e mensagem do WhatsApp | `ZAP_NUMERO` e `ZAP_MENSAGEM` em `landing.js` |
| Serviços sob orçamento (padrão) | `pacotes-padrao.js`, ou pelo Construtor, aba *Pacotes* |
| Textos das seções | HTML dentro de `#pagina` no `index.html`, ou pelo Construtor |

> O que for publicado pelo Construtor tem prioridade sobre o `index.html`. Para voltar ao arquivo: *Construtor → Versões → Voltar o site para a versão original*.

## Publicação e domínio

- O GitHub Pages publica a branch `main`, pasta raiz (**Settings → Pages**, *Deploy from a branch*, `main` e `/ (root)`). O `.nojekyll` publica os arquivos como estão.
- O domínio só entra no Pages **depois** do DNS apontado; antes disso o site sairia do ar. Ao confirmar em *Custom domain*, o GitHub cria o arquivo `CNAME`.
- Pelo painel (*Administrativo → Domínios*), o token do GitHub é *fine-grained*, do dono **bkservicoss**, com o repositório do site e as permissões **Pages: Read and write** e **Administration: Read and write** (sem a segunda, o GitHub responde "Resource not accessible by personal access token").

Para ligar o domínio no **Registro.br** (*registro.br → Entrar → Domínios → bkservicoss.com.br → DNS → Editar zona*):

| Tipo | Nome | Valor |
|---|---|---|
| A | (vazio) | `185.199.108.153` |
| A | (vazio) | `185.199.109.153` |
| A | (vazio) | `185.199.110.153` |
| A | (vazio) | `185.199.111.153` |
| CNAME | `www` | `bkservicoss.github.io.` |

Depois, em **Settings → Pages → Custom domain**, confirme `bkservicoss.com.br`, espere a verificação e marque **Enforce HTTPS**.

## Ligar o banco da Área da Equipe

Feito em 01/12/2026: área `equipe` criada no banco integrado (veja a seção seguinte), `equipe/config.js` preenchido e funções `equipe-admin` e `equipe-orcamento` no ar.

1. Supabase → projeto *BK Serviços & Sistemas* → *Project Settings → Data API → Exposed schemas* → acrescentar `equipe`, `storyworks` e `webbuilder` → *Save*.
2. Publicar a função `equipe-ia` pelo workflow `funcoes.yml` (precisa do Secret `SUPABASE_ACCESS_TOKEN`).
3. Abrir `/equipe/`, escolher *Primeiro acesso* e usar o código de instalação recebido.

## Estrutura do repositório

```
bkservicoss.github.io/
├── index.html                  Site (cabeçalho, #pagina e rodapé)
├── landing.css                 Estilos do site
├── landing.js                  WhatsApp, sistemas, eventos, efeitos, serviços e pedido de orçamento
├── convite/                    Convite interativo pelo QR Code (index.html, qr-convite.png e .svg)
├── show/                       Endereço curto do convite para a bio (redireciona para /convite/?c=…)
├── pacotes-padrao.js           Serviços sob orçamento padrão (sem preços)
├── sanitizar.js                Limpa o HTML/CSS do Construtor
├── assets/
│   ├── logo_bk_completo.webp   Logo completo (SERVIÇOS & SISTEMAS) do rodapé
│   ├── logo_bk_completo.png    Logo usado neste README e na imagem de prévia
│   ├── logo_bk_servicos_sistemas_fundo_branco.png  Logo em fundo branco (2000 px)
│   ├── servicos/               Ilustrações provisórias dos serviços e trabalhos (trocar por fotos reais)
│   ├── apps/                   Logos do iLerta, WebBuilder, Storyworks, dFAST, wFAST, BK Game Party e BK Eventos (seção Sistemas)
│   ├── og-bkservicoss.jpg      Prévia do link (1200 × 630) no WhatsApp e nas redes
│   └── simbolo_bk.webp         Símbolo do cabeçalho e ícone da aba
├── bkwebbuilder-site/          Redireciona o endereço antigo da BK WebBuilder para bkservicoss.com.br/bkwebbuilder/
├── bkstoryworks-site/          Redireciona o endereço antigo da BK Storyworks para bkstoryworks.com.br
├── ferramentas/divulgacao.py   Grava a prévia do WhatsApp no index.html (cópia igual nos sites da Storyworks e da WebBuilder)
├── ferramentas/versao_equipe.py Marca a versão de cada arquivo da Área (rodar antes de todo commit em equipe/)
├── equipe/                     Área da Equipe (JS puro)
│   ├── index.html, app.js      Página e rotas
│   ├── nucleo.js, config.js    Supabase (só chave pública) e níveis de acesso
│   ├── doisfatores.js          Autenticador (2FA)
│   ├── estilo.css, icones.js   Visual da BK
│   ├── img/                    Logo, símbolo e favicon
│   ├── telas/                  tarefas-visual.js (Tarefas em painel, cartões e slides), login, inicio, vendas, clientes, financeiro, comunicacao, modulos, wfast, administrativo, designer, construtor, comum
│   ├── versao.json             versão atual da Área (gerada por ferramentas/versao_equipe.py)
│   ├── funcionarios/           escritorio.js: motor do FuncIonArios, o Escritório Virtual em pixel art (reutilizável para clientes)
│   └── vendor/grapesjs/        Editor visual (GrapesJS 0.23.9, BSD-3)
├── .github/workflows/          funcoes.yml (Edge Functions) e divulgacao.yml (Prévia do WhatsApp, a cada 30 min)
├── supabase/
│   ├── migrations/             Tabelas, regras de acesso e textos iniciais (010 = link de divulgação, 011 = wFAST, 012 = prévia do site do wFAST, 013 = prévia do BK Game Party, 014 a 016 = Empresa de IA e bases de clientes, 017 = contratos e Visão 360°, 018 = cobranças dos contratos, motivo de perda, domínios, proposta da IA vira orçamento e acessos do site, 019 = aquisição do cliente e pedidos em campos, 020 = prospecção e FuncionArIos Prospector B2B e Gestor de tráfego, 021 = peças no Calendário Editorial, 022 a 024 = Raio-X e área Concorrência, 025 e 026 = convite QR, 027 = situação do site na Prospecção)
│   └── functions/              admin, ia e orcamento (comum.ts copiado de _compartilhado/)
├── .nojekyll
├── .gitignore
├── CLAUDE.md                   Regras do projeto para o Claude
└── README.md
```

## Banco integrado da BK Serviços & Sistemas

Desde 01/12/2026, a Área da Equipe usa o banco único da BK: projeto Supabase **BK Serviços & Sistemas** (`nmrxdymgxqlgrgeizgso`, São Paulo).

| Item | Como fica |
|---|---|
| Área (schema) | `equipe`: só este sistema lê e grava nela. Storyworks, WebBuilder, iLerta e a Área da Equipe ficam cada um na sua |
| Login | Único da BK (`login@usuarios.bkservicoss.app`); só entra quem tem perfil em `equipe.perfis` |
| Edge Functions | Prefixo `equipe-` (ex.: `equipe-admin`, `equipe-orcamento`), publicadas pelo workflow `funcoes.yml` |
| Imagens | Bucket `equipe-site` |
| Código no site | `config.js` define `AREA = 'equipe'`; o `nucleo.js` usa `db: { schema: AREA }` e as chamadas REST enviam `Accept-Profile` |
| SQL aplicado | `supabase/banco_integrado/equipe.sql`, gerado por `esquematizar.py` a partir de `supabase/migrations/` |
| Membros e equipes | Cadastro central em *Administrativo → Usuários*: um login por pessoa (`login@usuarios.bkservicoss.app`) e um nível em cada equipe (BK, Storyworks, WebBuilder; iLerta depois). Tabela `equipe.pessoas` + `perfis` de cada área (migração `008_membros_equipes.sql`) |
| Nível Vendedor | Em todas as equipes: vê e cadastra clientes e cuida dos orçamentos da própria equipe; no Administrativo vê só *Orçamentos* e *Clientes* |
| Visão geral | Só a Área da Equipe da BK vê a lista de todos os clientes, com o módulo de cada um (só leitura) |
| Todos os clientes | Aba *Administrativo → Todos os clientes*, pela função `equipe.todos_clientes()` (migração `007_todos_clientes.sql`) |

Para publicar as funções: crie um token em *supabase.com → Account → Access Tokens* e salve como Secret `SUPABASE_ACCESS_TOKEN` em *Settings → Secrets and variables → Actions*; depois *Actions → Publicar Edge Functions → Run workflow*.

## Segurança

| Regra | Como é aplicada |
|---|---|
| Sem segredos no repositório | O site só terá a chave **publishable** do Supabase; chaves de IA e de e-mail ficam na tabela `segredos` (só funções do servidor leem) |
| Repositório público | A pasta `supabase/` fica visível no site publicado: só código e estrutura, nunca chaves |
| Conteúdo do Construtor | Passa por `sanitizar.js`: sem `<script>`, sem `on*=""`, sem `javascript:` |
| Dados pessoais | Tom institucional: sem história pessoal ou endereço; pedidos de orçamento ficam no banco, fora do repositório |
| Links externos | Abrem em nova aba com `rel="noopener"` |

## Pendências

- [ ] Apontar o DNS de `bkservicoss.com.br` no Registro.br e ativar o HTTPS
- [x] Banco integrado criado e Área da Equipe ligada (área `equipe`)
- [ ] Expor as áreas na Data API e criar o primeiro administrador
- [ ] Fichas dos trabalhos em vídeo (título, cliente, ano, link) para uma seção de vídeos
- [ ] Depoimentos reais de clientes
- [ ] E-mail com o domínio próprio
- [ ] Logotipo vetorial da versão SERVIÇOS &amp; SISTEMAS

---

<p align="center"><sub>Projeto privado · BK Serviços &amp; Sistemas</sub></p>
