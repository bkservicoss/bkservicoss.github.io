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
| Domínio `bkservicoss.com.br` | Falta apontar o DNS no Registro.br e ligar em *Settings → Pages* |
| Banco Supabase | Banco integrado *BK Serviços & Sistemas* (`nmrxdymgxqlgrgeizgso`), área `equipe` |

## Seções do site

| Seção | Conteúdo |
|---|---|
| Hero | "Serviços, sistemas e soluções tecnológicas." e um vídeo que se monta com a rolagem |
| Faixa | Veículos e marcos em loop: Record News ES, BandNews FM ES, RedeTV ES, TV Faesa, Prêmio 2014 |
| Sobre a BK | Apresentação institucional e os cinco diferenciais |
| Quatro frentes | Audiovisual, eventos e ao vivo, comunicação e jornalismo, sistemas e tecnologia |
| Como funciona | Processo em quatro passos |
| Sistemas | iLerta, BK WebBuilder, BK Storyworks, dFAST e o app premiado da Semana de C&T |
| Números | Contadores animados |
| Eventos | Headscon XP 2026, Pokémon Arena 2026, Anime Dark e Semanas de C&T |
| Serviços sob orçamento (`#pacotes`) | Abas por frente e cartões de serviço, **sem preços** (editáveis no Construtor) |
| Pedido de orçamento (`#orcamento`) | Formulário que vai para a Área da Equipe e por e-mail |
| Contato e rodapé | WhatsApp, e-mail, Instagram, portfólio e link da Área da Equipe |

## Área da Equipe

Cópia da **Mesa de Escrita da BK Storyworks**, com as mesmas telas e funções, no visual da BK (laranja e grafite) e com nomes comuns.

| Tela | O que faz |
|---|---|
| Login | Usuário e senha; primeiro acesso cria o administrador |
| Início | Atalhos para as áreas, conforme o nível de quem entrou |
| Redator | Gera rascunhos de texto com IA (provedor e chave guardados no banco) |
| Referências | Textos de referência, só com pseudônimos |
| Financeiro | Receitas, despesas e exportação |
| Administrativo | Usuários, clientes, orçamentos recebidos, chaves de IA e domínio do site |
| Designer | Botões do Início, textos do app e o **Construtor de Sites** (GrapesJS) |

| Nível | Acesso |
|---|---|
| Administrador | Tudo |
| Escritor | Redator e Referências |
| Treinador | Referências |
| Financeiro | Financeiro |

- O Construtor edita o conteúdo de `#pagina` do `index.html` (o cabeçalho e o rodapé ficam no código) e os serviços sob orçamento. Rascunho em `site_rascunho`, no ar em `site_publicado`, histórico em `site_versoes`. Todo HTML/CSS passa por `sanitizar.js`.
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
| Sistemas | `APPS` em `landing.js` |
| Eventos | `EVENTOS` em `landing.js` |
| Número e mensagem do WhatsApp | `ZAP_NUMERO` e `ZAP_MENSAGEM` em `landing.js` |
| Serviços sob orçamento (padrão) | `pacotes-padrao.js`, ou pelo Construtor, aba *Pacotes* |
| Textos das seções | HTML dentro de `#pagina` no `index.html`, ou pelo Construtor |

> O que for publicado pelo Construtor tem prioridade sobre o `index.html`. Para voltar ao arquivo: *Construtor → Versões → Voltar o site para a versão original*.

## Publicação e domínio

- O GitHub Pages publica a branch `main`, pasta raiz (**Settings → Pages**, *Deploy from a branch*, `main` e `/ (root)`). O `.nojekyll` publica os arquivos como estão.
- O domínio só entra no Pages **depois** do DNS apontado; antes disso o site sairia do ar. Ao confirmar em *Custom domain*, o GitHub cria o arquivo `CNAME`.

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
├── pacotes-padrao.js           Serviços sob orçamento padrão (sem preços)
├── sanitizar.js                Limpa o HTML/CSS do Construtor
├── assets/
│   ├── logo_bk_completo.webp   Logo completo (SERVIÇOS & SISTEMAS) do rodapé
│   ├── logo_bk_completo.png    Logo usado neste README e na prévia de compartilhamento
│   ├── logo_bk_servicos_sistemas_fundo_branco.png  Logo em fundo branco (2000 px)
│   └── simbolo_bk.webp         Símbolo do cabeçalho e ícone da aba
├── equipe/                     Área da Equipe (JS puro)
│   ├── index.html, app.js      Página e rotas
│   ├── nucleo.js, config.js    Supabase (só chave pública) e níveis de acesso
│   ├── doisfatores.js          Autenticador (2FA)
│   ├── estilo.css, icones.js   Visual da BK
│   ├── img/                    Logo, símbolo e favicon
│   ├── telas/                  login, inicio, redator, referencias, financeiro, administrativo, designer, construtor
│   └── vendor/grapesjs/        Editor visual (GrapesJS 0.23.9, BSD-3)
├── supabase/
│   ├── migrations/             Tabelas, regras de acesso e textos iniciais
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
