# CLAUDE.md: site da BK Serviços & Sistemas

Site oficial da **BK Serviços & Sistemas** (antes BK Serviços, Produção & Comunicação), publicado pelo GitHub Pages (branch `main`, pasta raiz) hoje em https://bkservicoss.github.io. Domínio contratado: **bkservicoss.com.br** (Registro.br); DNS apontado e `CNAME` no ar desde 02/12/2026 (não apagar o arquivo).

## Como o dono trabalha
- **Não instala nada no computador.** Edições pelo navegador no GitHub ou por aqui; o Pages publica sozinho.
- Fala português do Brasil. Textos do site, README e commits em português.
- Dono: Paulo Victor Leite, jornalista e analista de sistemas.

## Mapa
- `bkstoryworks-site/` só redireciona o endereço antigo da Storyworks (`/bkstoryworks-site/` e `/bkstoryworks-site/mesa/`) para `https://bkstoryworks.com.br` (repositório público `bkservicoss/bkstoryworks`; código no privado `bkservicoss/bkstoryworks-app`).
- `bkwebbuilder-site/` só redireciona o endereço antigo (`/bkwebbuilder-site/...`) para `/bkwebbuilder/...`. A BK WebBuilder fica em `bkservicoss.com.br/bkwebbuilder/` (repositório público `bkservicoss/bkwebbuilder`; o código está no privado `bkservicoss/bkwebbuilder-app`).
- `index.html`: cabeçalho e `#pagina` (conteúdo editável pelo Construtor, incluindo o rodapé `footer.rodape`). Carrega `landing.css` e `landing.js` (módulo).
- `landing.css`: estilos do site. `landing.js`: WhatsApp, sistemas, eventos, montagem na rolagem, contadores, serviços sob orçamento e pedido de orçamento; lê `site_publicado` (slugs `inicio` e `pacotes`) quando o banco está configurado.
- `pacotes-padrao.js`: serviços sob orçamento padrão (sem preços). `sanitizar.js`: limpa HTML/CSS do Construtor.
- `assets/servicos/`: ilustrações provisórias (ícone da marca sobre grafite) das fotos dos serviços (`.frente-foto`) e dos cartões de `#trabalhos`; o dono troca pelas fotos reais no Construtor.
- `assets/`: `simbolo_bk.webp` (cabeçalho e ícone), `logo_bk_completo.webp`/`.png` (logo com "SERVIÇOS & SISTEMAS"), `logo_bk_servicos_sistemas_fundo_branco.png`, `og-bkservicoss.jpg` (prévia do link, 1200 × 630, usada nas tags `og:`/`twitter:` com o endereço completo `https://bkservicoss.com.br/`).
- `equipe/`: **Área da Empresa de IA** (no site público o botão continua "Área da equipe"): ERP central da BK com a área **Empresa de IA** (`telas/empresa.js`: FuncionArIos, delegar, fila, aprovar/devolver; tabelas `equipe.ia_funcionarios`/`ia_tarefas`, funções `ia_delegar`/`ia_decidir`/`ia_salvar_modelo`, padrões de pedido por FuncionArIo em `modelo_pedido`/`modelo_padrao`, migrações 014 a 016; ao delegar, a tarefa liga a um cliente ou cria um orçamentário com `ia_delegar_cliente`; a fila é trabalhada de hora em hora por uma tarefa agendada do Claude com a skill `bk-empresa-ia`). Demais áreas: ERP central da BK (Vendas, Clientes (duas bases: Clientes = status ativo/inativo, Orçamentários = status lead; orçamentário vira cliente ao contratar; `equipe.contratos` com vigência e `equipe.cliente_resumo(id)` para a Visão 360°; orçamentos = `equipe.propostas`), Financeiro, Comunicação, Módulos, Administrativo, Designer), com etiqueta de módulo em cada registro e acesso por equipe (`equipe.meu_acesso()`, `equipe.pode(area, modulo)`). `app.js` (rotas), `nucleo.js` (Supabase, níveis `ACESSO`), `config.js` (só URL e chave **pública**; vazio = tela "em preparação"), `doisfatores.js` (2FA, emissor `BK Serviços & Sistemas · Equipe`), `estilo.css`, `icones.js`, `img/`, `telas/` (login, inicio, vendas, clientes, financeiro, comunicacao, modulos, wfast, administrativo, designer, construtor e `comum.js` com as peças compartilhadas), `vendor/grapesjs/` (GrapesJS 0.23.9, BSD-3).
- `ferramentas/divulgacao.py` (arquivo **canônico**; cópias iguais em `ferramentas/` do `bkstoryworks-app` e do `bkwebbuilder-app` e em `.github/` dos repositórios públicos `bkstoryworks` e `bkwebbuilder`) e `.github/workflows/divulgacao.yml` (rotina **Prévia do WhatsApp**, a cada 30 min): leem `equipe.divulgacao` e gravam as tags `og:`/`twitter:` no `index.html`.
- `supabase/migrations/` (002 a 018; 009 = ERP central, 010 = link de divulgação, 011 = wFAST, 012 = link de divulgação do site do wFAST, 013 = link de divulgação do BK Game Party, 014 = Empresa de IA, 015 = padrões dos pedidos da Empresa de IA, 016 = Orçamentários e Clientes, 017 = Contratos e Visão 360° do cliente, 018 = cobranças geradas pelo contrato (`contrato_gerar_cobrancas`), motivo de perda nas propostas, endereço e razão social dos clientes, `equipe.dominios` + `alertas_enviados` (alertas diários pela tarefa agendada *BK · Alertas de domínios e contratos*), proposta aprovada da Empresa de IA vira orçamento (`ia_tarefas.dados.orcamento`) e acessos do site (`site_medicao`, `site_contar` chamado pelo `landing.js`, `site_numeros` no painel *Comunicação → Acessos do site*)) e `supabase/functions/` (`admin` e `orcamento`, com `comum.ts` copiado igual de `_compartilhado/`). A `equipe-admin` também guarda e-mail, chaves de API e domínio de cada módulo, na área (schema) dele.
- `.nojekyll`: publica os arquivos como estão.

Contexto que vive fora daqui:
- **Banco integrado** da BK Serviços & Sistemas: projeto Supabase `nmrxdymgxqlgrgeizgso` (São Paulo). Cada sistema numa área (schema): `equipe` (este site), `storyworks`, `webbuilder` e `ilerta`. Nenhum sistema vê a área do outro; só a Área da Equipe lista todos os clientes (`equipe.todos_clientes()`, só leitura, com o módulo). Membros: um login por pessoa (`login@usuarios.bkservicoss.app`), cadastrado só na Área da Equipe da BK (função `equipe-admin`, tabela `equipe.pessoas`), com um nível em cada equipe de que participa (gravado no `perfis` de cada área). Nível **Vendedor** em todas as equipes (clientes e orçamentos da própria equipe). Funções com prefixo da área (`equipe-admin`, `equipe-ia`, `equipe-orcamento`), publicadas pelo `.github/workflows/funcoes.yml`. SQL aplicado em `supabase/banco_integrado/`. O CFT não entra neste banco.

- **BK Game Party** (`bkservicoss.com.br/bkgameparty/`, repositório `bkservicoss/bkgameparty`): app de brincadeiras de festa. Site de subárea da BK no link de divulgação (`gameparty`, `dono: 'bk'`, migração 013). As festas e os acessos dos anfitriões são criados no painel `#equipe` do próprio app, que usa a sessão desta Área da Equipe (mesmo endereço) e exige `equipe.pode('modulos', 'bk')`.
- **wFAST** (`equipe/telas/wfast.js`): bots de WhatsApp da BK e de clientes. Subárea da BK: tabelas `equipe.wfast_*` (migração 011); o código do bot e as funções `wfast-webhook` e `wfast-painel` ficam no repositório privado `bkservicoss/wfast-app`. Área `wfast` só no módulo BK; `equipe.wfast_segredos_bot` sem política nenhuma. O token da Meta só passa pela `wfast-painel`; nunca ler nem mostrar no site.

## Conteúdo editável (em `landing.js`)
- Sistemas e eventos: os cartões (`#apps`) e a lista (`#lista-eventos`) ficam no HTML do `index.html`, para o Construtor editar caixa por caixa. `APPS` e `EVENTOS` em `landing.js` só preenchem a lista quando ela está vazia. Logos em `assets/apps/`, com endereço começando por `/` (`/assets/apps/...`) para funcionar no site e no editor.
- `ZAP_NUMERO` e `ZAP_MENSAGEM`: WhatsApp (27) 99807-5772.

## Marca (Manual e Análise de Marca da BK)
- Nome sempre **"BK Serviços & Sistemas"**. Slogan: **"Serviços, Sistemas e Soluções Tecnológicas"**.
- Cores: Laranja BK `#E47800`, Laranja Profundo `#A85400`, Âmbar `#F0A83C`, Dourado `#B09060`, Grafite `#1A1A1A`, Areia `#F5F1EB`, Branco. Proporção aproximada 60% claros, 25% grafite, 15% laranja.
- Laranja BK como texto só em títulos grandes (24 px ou mais); sobre fundo claro use Laranja Profundo. Dourado nunca em texto pequeno.
- Fontes: Montserrat ExtraBold Itálico nos títulos, Inter no texto.
- Logotipo: não esticar, não recolorir, não colocar o nome escrito em outra fonte ao lado do símbolo. Logo completo com 300 px ou mais. A linha sob o BK diz "SERVIÇOS & SISTEMAS".
- Tom de voz: de bom repórter, direto e próximo, "a gente" e "você", sem excesso de exclamação ou emoji. Mensagens de apoio: "Do roteiro à edição, uma só equipe.", "Padrão de TV, velocidade de rede social."

## Regras
- **Link de divulgação (padrão de todo site da BK):** todo site tem a prévia do WhatsApp (tags `og:`/`twitter:` com imagem 1200 × 630 de endereço completo, logo padrão do site) editável na Área da Equipe em *Comunicação → Link de divulgação* (título, texto, mensagem do link `wa.me` e logo), gravada no `index.html` pela rotina *Prévia do WhatsApp* a cada 30 min. Site novo da BK: incluir o módulo em `SITES` de `equipe/telas/comunicacao.js` (site de subárea, como o wFAST, leva `nome` e `dono: 'bk'`, e entra em `equipe.divulgacao_dono()` e no `check` da tabela), a linha em `equipe.divulgacao`, a rotina no repositório que serve o site e o `site.yml` (se houver) preservando `.github`.
- Inspiração de layout: site do Moenda Café (montagem na rolagem, faixa em loop, contadores, chamadas constantes para o WhatsApp).
- **Voz de equipe:** a BK começou com uma pessoa, mas hoje é um time especializado. Nos textos públicos, falar como equipe alinhada ("a gente", "nossa equipe"); nada de "um só responsável", "quem responde é quem faz" ou frases que deem a ideia de uma pessoa só.
- Tom institucional e profissional: sem história pessoal, trajetória individual, LinkedIn pessoal ou endereço. Atendimento: "Presencial em todo o Espírito Santo, remoto em todo o Brasil".
- Dados pessoais de clientes (CPF, endereço, telefone) só no banco: nunca em migrações, README ou commits (o repositório é público).
- Não inventar depoimentos, clientes ou números. Fatos vêm do manual, do currículo e do portfólio do dono.
- **Nunca mostrar preços**: serviços são sob orçamento. Manter `#pagina`, `#abas`, `#cartas`, `#sel-servico`, `#form-orcamento`, `#orcamento` e `#pacotes`.
- Área da Equipe: o que cada nível vê está em `equipe.acesso_areas` (editável em Administrativo → Permissões) e é conferido nas políticas RLS; Administrativo e Designer só para o administrador da BK. E-mail, API e domínio de todos os módulos são configurados só aqui. Visual e nomes normais (sem termos medievais da Storyworks).
- Construtor (modo Visual, GrapesJS): grades (`GRADES` em `equipe/telas/construtor.js`) ganham o botão **+ Cartão** (clona o último filho); filhos diretos de uma grade ganham ▲ ▼ sem perder o tipo (texto, imagem); seções têm nome pelo `.chapeu`. Conteúdo novo que for lista de cartões deve usar uma classe de `GRADES` (ou entrar nela). Nada de conteúdo gerado só por JavaScript na página: tudo no HTML, para o editor enxergar. cartão funciona como grupo (1º clique seleciona o cartão inteiro, 2º a parte), janela **⇅ Ordenar** na grade, Ctrl+S e salvamento automático do rascunho a cada 2 min.
- Designer (todos os da BK): `equipe/telas/designer-extras.js` (cores 🎨 de fundo e texto, cor e marca-texto do trecho grifado, botão de rede social `.bk-social` com o acervo `icones-redes.js`, gerado do Simple Icons, CC0). O mesmo par de arquivos fica na Storyworks (`site/mesa/telas/`) e no WebBuilder (`site/painel/telas/`): mudar nos três. Os botões de WhatsApp do site usam `.bk-social` com `data-zap`.
- Construtor: rascunho em `site_rascunho`, no ar em `site_publicado`, histórico em `site_versoes`. Todo HTML/CSS passa por `sanitizar.js` ao salvar e ao mostrar.
- O repositório é público (Pages): nunca guardar segredos, tokens ou senhas. Só a chave **publishable** do Supabase vai em `equipe/config.js`.
- Respeitar `prefers-reduced-motion` e testar em 390 px de largura.

## README
- Manter o padrão BK (logo, selos, Sumário, tabelas, estrutura, pendências, rodapé `Projeto privado · BK Serviços & Sistemas`) e atualizar a cada mudança no site.

## Repositórios novos
- Sempre que o dono criar um repositório novo, perguntar se ele quer criar o `CLAUDE.md` e se os sites do projeto entram no BK Serviços HUB.
