// Construtor de Sites: edita a landing page da BK Serviços & Sistemas sem mexer no repositório.
// Visual (arrastar e soltar / WYSIWYG, com GrapesJS), HTML (código direto), Pacotes (formulário) e Versões.
// Rascunho e publicação ficam no Supabase (site_rascunho / site_publicado / site_versoes); a landing lê o publicado.
import { sb, esc, aviso, falhou } from '../nucleo.js';
import pt from '../vendor/grapesjs/pt.mjs';
import { limparHTML, limparCSS } from '../../sanitizar.js';
import { PACOTES as PACOTES_PADRAO, ADICIONAIS as ADICIONAIS_PADRAO } from '../../pacotes-padrao.js';
import { BUCKET } from '../config.js';
import { extrasBK, botaoSocialHTML } from './designer-extras.js';

const RAIZ = new URL('../', location.href).href.split('#')[0]; // endereço da landing (pasta acima de /equipe/)
const FONTES = 'https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,600;0,700;1,800&family=Inter:wght@400;500;600&family=Courier+Prime&display=swap';
const TAM_MAX_IMAGEM = 3 * 1024 * 1024;

let editor = null;          // instância do GrapesJS
let aba = 'visual';
let pacotes = null;         // { categorias, adicionais }
let htmlAtual = '', cssAtual = '';
let origem = '';            // de onde veio o conteúdo carregado
const marcarSujo = (v = true) => { window.bksConstrutorSujo = v; const s = document.getElementById('cs-estado'); if (s) s.textContent = v ? 'Alterações não salvas' : s.dataset.salvo || ''; };

// ---------- endereços: no editor as imagens precisam do endereço completo; no banco ficam relativos ----------
const absolutizar = (html) => String(html || '').replace(/(\s(?:src|href|poster)=")(?!https?:|#|mailto:|tel:|data:|\/)([^"]+)"/gi, (_, a, url) => `${a}${RAIZ}${url}"`);
const relativizar = (txt) => String(txt || '').split(RAIZ).join('');

function carregarScript(src) {
  return new Promise((ok, erro) => {
    if (window.grapesjs) return ok();
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar o editor visual.'));
    document.head.appendChild(s);
  });
}
function carregarCSS(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
}

// ---------- conteúdo: rascunho → publicado → HTML original do site ----------
async function carregarConteudo() {
  const [{ data: rasc }, { data: pub }] = await Promise.all([
    sb.from('site_rascunho').select('*').in('slug', ['inicio', 'pacotes']),
    sb.from('site_publicado').select('*').in('slug', ['inicio', 'pacotes']),
  ]);
  const pega = (lista, slug) => (lista || []).find((l) => l.slug === slug);
  const ri = pega(rasc, 'inicio'), pi = pega(pub, 'inicio');
  if (ri?.html) { htmlAtual = ri.html; cssAtual = ri.css || ''; origem = `rascunho salvo em ${new Date(ri.atualizado_em).toLocaleString('pt-BR')}`; }
  else if (pi?.html) { htmlAtual = pi.html; cssAtual = pi.css || ''; origem = 'versão publicada'; }
  else {
    const r = await fetch(`${RAIZ}index.html`, { cache: 'no-store' });
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    htmlAtual = doc.getElementById('pagina')?.innerHTML.trim() || '';
    cssAtual = '';
    origem = 'site original';
  }
  const rp = pega(rasc, 'pacotes')?.dados, pp = pega(pub, 'pacotes')?.dados;
  const base = rp?.categorias ? rp : pp?.categorias ? pp : { categorias: PACOTES_PADRAO, adicionais: ADICIONAIS_PADRAO };
  pacotes = JSON.parse(JSON.stringify(base));
}

// ---------- tela ----------
export async function mostrar(alvo) {
  alvo.innerHTML = '<div class="vazio">Abrindo o Construtor de Sites…</div>';
  try { await carregarConteudo(); } catch (e) { return falhou(e, 'carregar o site'); }
  editor = null;
  marcarSujo(false);
  alvo.innerHTML = `
  <section class="perg moldura construtor"><div class="faixa">CONSTRUTOR DE SITES · LANDING PAGE</div><div class="corpo">
    <div class="cs-barra">
      <div class="abas" role="tablist" aria-label="Modo de edição">
        ${[['visual', 'VISUAL (ARRASTAR E SOLTAR)'], ['html', 'HTML'], ['pacotes', 'PACOTES'], ['versoes', 'VERSÕES']].map(([k, n]) => `<button role="tab" data-modo="${k}" class="${k === aba ? 'ativo' : ''}" aria-selected="${k === aba}">${n}</button>`).join('')}
      </div>
      <span class="cs-estado" id="cs-estado" data-salvo="Carregado: ${esc(origem)}">Carregado: ${esc(origem)}</span>
      <div class="cs-acoes">
        <a class="btn" href="${RAIZ}" target="_blank" rel="noopener">VER SITE PUBLICADO</a>
        <button class="btn" id="cs-salvar">SALVAR RASCUNHO</button>
        <button class="btn principal" id="cs-publicar">PUBLICAR</button>
      </div>
    </div>
    <div id="cs-modo"></div>
    <p class="aviso">Lembrete da casa: o site <strong>não mostra preços</strong>; tudo é sob orçamento. O cabeçalho (menu e botão Área da equipe) continua fixo; o resto da página é editável.</p>
  </div></section>`;

  alvo.querySelectorAll('[data-modo]').forEach((b) => (b.onclick = () => trocarModo(alvo, b.dataset.modo)));
  alvo.querySelector('#cs-salvar').onclick = (ev) => comBotao(ev, () => salvarRascunho(true));
  alvo.querySelector('#cs-publicar').onclick = (ev) => comBotao(ev, () => publicar(alvo));
  addEventListener('beforeunload', avisarSaida);
  desenharModo(alvo);
}

function avisarSaida(e) { if (window.bksConstrutorSujo) { e.preventDefault(); e.returnValue = ''; } }

async function comBotao(ev, fn) {
  const b = ev.currentTarget; b.disabled = true;
  try { await fn(); } catch (e) { aviso(e.message, true); }
  b.disabled = false;
}

function sincronizarDoModo() {
  // traz para htmlAtual/cssAtual o que está no modo aberto
  if (aba === 'visual' && editor) {
    htmlAtual = relativizar(editor.getHtml().replace(/^<body[^>]*>/i, '').replace(/<\/body>\s*$/i, ''));
    cssAtual = relativizar(editor.getCss({ avoidProtected: true }) || '');
  } else if (aba === 'html') {
    const h = document.getElementById('cs-html'), c = document.getElementById('cs-css');
    if (h) htmlAtual = h.value;
    if (c) cssAtual = c.value;
  } else if (aba === 'pacotes') {
    lerPacotesDoFormulario();
  }
}

function trocarModo(alvo, novo) {
  if (novo === aba) return;
  sincronizarDoModo();
  aba = novo;
  alvo.querySelectorAll('[data-modo]').forEach((b) => { b.classList.toggle('ativo', b.dataset.modo === aba); b.setAttribute('aria-selected', b.dataset.modo === aba); });
  desenharModo(alvo);
}

function desenharModo(alvo) {
  const box = alvo.querySelector('#cs-modo');
  if (editor) { editor.destroy(); editor = null; }
  ({ visual: modoVisual, html: modoHTML, pacotes: modoPacotes, versoes: modoVersoes })[aba](box, alvo);
}

// ---------- modo visual (GrapesJS) ----------
const BLOCOS = [
  // básicos
  { id: 'titulo', label: 'Título', category: 'Básicos', content: '<h2>Um título <span>com destaque.</span></h2>' },
  { id: 'texto', label: 'Texto', category: 'Básicos', content: '<p class="lead">Escreva aqui um parágrafo. Clique duas vezes para editar.</p>' },
  { id: 'rotulo', label: 'Chapéu', category: 'Básicos', content: '<p class="chapeu">Nova seção</p>' },
  { id: 'imagem', label: 'Imagem', category: 'Básicos', content: { type: 'image', style: { 'max-width': '100%' } }, activate: true },
  { id: 'botao-laranja', label: 'Botão laranja', category: 'Básicos', content: '<a href="#orcamento" class="btn lar">Pedir orçamento</a>' },
  { id: 'botao-linha', label: 'Botão contorno', category: 'Básicos', content: '<a href="#pacotes" class="btn">Ver os serviços</a>' },
  { id: 'botao-zap', label: 'Botão do WhatsApp', category: 'Básicos', content: '<a href="#contato" class="btn lar" data-zap>Chamar no WhatsApp</a>' },
  { id: 'link', label: 'Link', category: 'Básicos', content: { type: 'link', content: 'Texto do link', attributes: { href: '#' } } },
  { id: 'video', label: 'Vídeo do YouTube', category: 'Básicos', content: '<div class="bk-video"><iframe src="https://www.youtube-nocookie.com/embed/VIDEO" title="Vídeo" allowfullscreen></iframe></div>' },
  { id: 'divisor', label: 'Divisor', category: 'Básicos', content: '<hr class="bk-divisor">' },
  // estrutura
  { id: 'duas-colunas', label: '2 colunas', category: 'Estrutura', content: '<div class="bk-colunas"><div><h3>Coluna 1</h3><p>Texto da primeira coluna.</p></div><div><h3>Coluna 2</h3><p>Texto da segunda coluna.</p></div></div>' },
  { id: 'tres-colunas', label: '3 colunas', category: 'Estrutura', content: '<div class="bk-colunas"><div><h3>Um</h3><p>Texto.</p></div><div><h3>Dois</h3><p>Texto.</p></div><div><h3>Três</h3><p>Texto.</p></div></div>' },
  { id: 'secao-escura', label: 'Seção grafite', category: 'Estrutura', content: '<section class="band escuro"><div class="wrap"><p class="chapeu">Nova seção</p><h2>Título da seção <span>em destaque.</span></h2><p class="lead">Uma frase de apoio para a seção.</p></div></section>' },
  { id: 'secao-clara', label: 'Seção areia', category: 'Estrutura', content: '<section class="band"><div class="wrap"><p class="chapeu">Nova seção</p><h2>Título da seção <span>em destaque.</span></h2><p class="lead">Uma frase de apoio para a seção.</p></div></section>' },
  { id: 'secao-branca', label: 'Seção branca', category: 'Estrutura', content: '<section class="band branco"><div class="wrap"><p class="chapeu">Nova seção</p><h2>Título da seção <span>em destaque.</span></h2><p class="lead">Uma frase de apoio para a seção.</p></div></section>' },
  // peças da BK
  { id: 'frentes', label: 'Cartões de serviço', category: 'Peças da BK', content: '<div class="frentes"><article class="frente"><h3>Serviço um</h3><ul><li>Item</li><li>Item</li></ul><p class="quem">Para quem é</p></article><article class="frente"><h3>Serviço dois</h3><ul><li>Item</li><li>Item</li></ul><p class="quem">Para quem é</p></article></div>' },
  { id: 'passos', label: 'Passo a passo', category: 'Peças da BK', content: '<ol class="passos"><li><div class="n">1</div><h3>Primeiro</h3><p>Descrição curta.</p></li><li><div class="n">2</div><h3>Segundo</h3><p>Descrição curta.</p></li><li><div class="n">3</div><h3>Terceiro</h3><p>Descrição curta.</p></li></ol>' },
  { id: 'chips', label: 'Selos (chips)', category: 'Peças da BK', content: '<div class="chips"><span>Selo um</span><span>Selo dois</span><span>Selo três</span></div>' },
  { id: 'faixa', label: 'Faixa em loop', category: 'Peças da BK', content: '<div class="faixa"><div><span>Palavra</span><span>Outra palavra</span><span>Mais uma</span><span>Palavra</span><span>Outra palavra</span><span>Mais uma</span></div></div>' },
  { id: 'app-cartao', label: 'Cartão de sistema (com logo)', category: 'Peças da BK', content: '<article class="app"><div class="vis logo" style="background:#FFFFFF"><img src="/assets/simbolo_bk.webp" alt="Logo do sistema"></div><div class="corpo"><div class="meta"><span>Tipo do sistema</span><span>2026</span></div><h3>Nome do sistema</h3><p>O que o sistema faz, em uma ou duas frases.</p><div class="tags"><span>Tecnologia</span><span>Outra</span></div></div></article>' },
  { id: 'app-grade', label: 'Grade de sistemas', category: 'Peças da BK', content: '<div class="apps"><article class="app"><div class="vis logo" style="background:#FFFFFF"><img src="/assets/simbolo_bk.webp" alt="Logo do sistema"></div><div class="corpo"><div class="meta"><span>Tipo</span><span>2026</span></div><h3>Sistema um</h3><p>Descrição curta.</p><div class="tags"><span>Tag</span></div></div></article><article class="app"><div class="vis logo" style="background:#F5F1EB"><img src="/assets/simbolo_bk.webp" alt="Logo do sistema"></div><div class="corpo"><div class="meta"><span>Tipo</span><span>2026</span></div><h3>Sistema dois</h3><p>Descrição curta.</p><div class="tags"><span>Tag</span></div></div></article></div>' },
  { id: 'evento', label: 'Evento (linha)', category: 'Peças da BK', content: '<div class="evento"><div class="quando">00/00<small>2026</small></div><div><h3>Nome do evento</h3><p>Local, cidade/UF</p></div><p class="papel">O que a BK fez no evento.</p></div>' },
  { id: 'cta', label: 'Chamada (faixa laranja)', category: 'Seções prontas', content: '<section class="band bk-cta"><div class="wrap"><h2>Vamos tirar sua ideia <span>do papel?</span></h2><p class="lead">Conte o que você precisa e a gente responde com um orçamento sob medida.</p><a href="#contato" class="btn" data-zap>Chamar no WhatsApp</a></div></section>' },
  { id: 'imagem-texto', label: 'Imagem + texto', category: 'Seções prontas', content: '<section class="band branco"><div class="wrap bk-midia"><img src="/assets/logo_bk_completo.webp" alt="Descreva a imagem"><div><p class="chapeu">Chapéu</p><h2>Título <span>em destaque.</span></h2><p class="lead">Texto de apoio. Clique duas vezes para editar.</p><a href="#orcamento" class="btn lar">Pedir orçamento</a></div></div></section>' },
  { id: 'faq', label: 'Perguntas frequentes', category: 'Seções prontas', content: '<section class="band"><div class="wrap"><p class="chapeu">Dúvidas</p><h2>Perguntas <span>frequentes.</span></h2><div class="bk-faq"><details><summary>Escreva a pergunta aqui</summary><p>Escreva a resposta aqui.</p></details><details><summary>Outra pergunta</summary><p>Outra resposta.</p></details></div></div></section>' },
  { id: 'galeria', label: 'Galeria de imagens', category: 'Seções prontas', content: '<div class="bk-galeria"><img src="/assets/simbolo_bk.webp" alt="Imagem 1"><img src="/assets/simbolo_bk.webp" alt="Imagem 2"><img src="/assets/simbolo_bk.webp" alt="Imagem 3"></div>' },
  { id: 'espaco', label: 'Espaço', category: 'Estrutura', content: '<div class="bk-espaco"></div>' },
  { id: 'numero', label: 'Números (contadores)', category: 'Peças da BK', content: '<section class="band numeros"><div class="wrap"><div><b data-n="100">0</b><span>legenda do número</span></div><div><b data-n="20">0</b><span>outra legenda</span></div></div></section>' },
];

// ---------- grades e cartões: nomes em português, + Adicionar cartão, subir/descer ----------
const GRADES = [
  { sel: '.apps', nome: 'Grade de sistemas', filho: 'Cartão de sistema', bloco: 'app-cartao' },
  { sel: '.frentes', nome: 'Grade de serviços', filho: 'Cartão de serviço' },
  { sel: '.eventos', nome: 'Lista de eventos', filho: 'Evento', bloco: 'evento' },
  { sel: '.passos', nome: 'Passo a passo', filho: 'Passo' },
  { sel: '.chips', nome: 'Selos', filho: 'Selo' },
  { sel: '.tags', nome: 'Etiquetas', filho: 'Etiqueta' },
  { sel: '.bk-colunas', nome: 'Colunas', filho: 'Coluna' },
  { sel: '.bk-faq', nome: 'Perguntas frequentes', filho: 'Pergunta' },
  { sel: '.bk-galeria', nome: 'Galeria', filho: 'Imagem da galeria' },
  { sel: '.numeros > .wrap', nome: 'Números', filho: 'Número' },
  { sel: '.rolo', nome: 'Película (faixa de cinema)', filho: 'Quadro da película' },
  { sel: '.trabalhos', nome: 'Trabalhos em destaque', filho: 'Trabalho' },
  { sel: 'footer .pe nav', nome: 'Links do rodapé', filho: 'Link do rodapé' },
];
const grade = (el) => el && el.nodeType === 1 && GRADES.find((g) => el.matches(g.sel));
const ico = (d) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle">${d}</svg>`;
const ICO = { mais: ico('<path d="M12 5v14M5 12h14"/>'), cima: ico('<path d="m6 15 6-6 6 6"/>'), baixo: ico('<path d="m6 9 6 6 6-6"/>'), pai: ico('<path d="M12 19V5M5 12l7-7 7 7"/>'), copiar: ico('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'), lixo: ico('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>') };
const BARRA_BASE = [
  { label: ICO.pai, command: 'core:component-exit', attributes: { title: 'Selecionar a caixa de fora' } },
  { label: '⠿', command: 'tlb-move', attributes: { title: 'Arrastar para outro lugar' } },
  { label: ICO.copiar, command: 'tlb-clone', attributes: { title: 'Duplicar' } },
  { label: ICO.lixo, command: 'tlb-delete', attributes: { title: 'Remover' } },
];

function tiposBK(ed) {
  const mover = (passo) => (e) => {
    const c = e.getSelected(); const p = c?.parent(); if (!p) return;
    const i = c.index(), j = i + passo;
    if (j < 0 || j >= p.components().length) return;
    p.components().remove(c, { temporary: true });
    p.components().add(c, { at: j });
    e.select(c);
  };
  ed.Commands.add('bk:subir', { run: mover(-1) });
  ed.Commands.add('bk:descer', { run: mover(1) });
  // janela para pôr os cartões da grade na ordem desejada (arrastar ou ▲ ▼)
  ed.Commands.add('bk:ordenar', { run(e) {
    const g = e.getSelected(); if (!g) return;
    const filhos = g.components().models.slice();
    if (filhos.length < 2) return aviso('Esta grade tem só um cartão.', true);
    const rotulo = (c) => {
      const el = c.getEl();
      const t = el?.querySelector('h3, h2, strong, b, summary')?.textContent || el?.querySelector('img')?.alt || el?.textContent || '';
      return t.replace(/\s+/g, ' ').trim().slice(0, 70) || 'Cartão sem título';
    };
    let ordem = filhos.map((c, i) => ({ c, i, nome: rotulo(c) }));
    const box = document.createElement('div');
    box.className = 'bk-ordenar';
    const desenhar = () => {
      box.innerHTML = `<p class="bk-ordenar-dica">Arraste os cartões ou use ▲ ▼. A primeira linha fica no começo da grade.</p>
        <ol>${ordem.map((o, k) => `<li draggable="true" data-k="${k}"><span class="pega">⠿</span><span class="n">${k + 1}</span><span class="t">${esc(o.nome)}</span>
          <button type="button" data-sobe="${k}" ${k === 0 ? 'disabled' : ''} title="Subir">▲</button><button type="button" data-desce="${k}" ${k === ordem.length - 1 ? 'disabled' : ''} title="Descer">▼</button></li>`).join('')}</ol>
        <div class="bk-ordenar-acoes"><button type="button" class="btn" data-cancelar>Cancelar</button><button type="button" class="btn primario" data-aplicar>Aplicar a ordem</button></div>`;
    };
    const trocar = (a, b) => { if (b < 0 || b >= ordem.length) return; [ordem[a], ordem[b]] = [ordem[b], ordem[a]]; desenhar(); };
    let arrastando = null;
    box.addEventListener('click', (ev) => {
      const t = ev.target;
      if (t.dataset.sobe) trocar(+t.dataset.sobe, +t.dataset.sobe - 1);
      else if (t.dataset.desce) trocar(+t.dataset.desce, +t.dataset.desce + 1);
      else if ('cancelar' in t.dataset) e.Modal.close();
      else if ('aplicar' in t.dataset) {
        const col = g.components();
        e.UndoManager.stop?.();
        ordem.forEach((o, j) => { col.remove(o.c, { temporary: true }); col.add(o.c, { at: j }); });
        e.UndoManager.start?.();
        e.Modal.close();
        e.select(g);
        marcarSujo(true);
        aviso('Ordem dos cartões atualizada. Salve o rascunho ou publique.');
      }
    });
    box.addEventListener('dragstart', (ev) => { const li = ev.target.closest('li'); if (li) { arrastando = +li.dataset.k; li.classList.add('arrastando'); } });
    box.addEventListener('dragover', (ev) => { if (arrastando !== null && ev.target.closest('li')) ev.preventDefault(); });
    box.addEventListener('drop', (ev) => {
      const li = ev.target.closest('li'); if (!li || arrastando === null) return;
      ev.preventDefault();
      const destino = +li.dataset.k; const [item] = ordem.splice(arrastando, 1); ordem.splice(destino, 0, item);
      arrastando = null; desenhar();
    });
    box.addEventListener('dragend', () => { arrastando = null; box.querySelectorAll('.arrastando').forEach((x) => x.classList.remove('arrastando')); });
    desenhar();
    e.Modal.open({ title: `Ordenar · ${g.getName()}`, content: box });
  } });
  ed.Commands.add('bk:adicionar', { run(e) {
    const g = e.getSelected(); if (!g) return;
    const filhos = g.components();
    let novo;
    if (filhos.length) novo = filhos.add(filhos.at(filhos.length - 1).clone());
    else {
      const info = GRADES.find((x) => g.getEl()?.matches(x.sel));
      const bloco = info?.bloco && e.Blocks.get(info.bloco);
      if (!bloco) return aviso('Arraste um bloco para dentro desta grade.', true);
      novo = filhos.add(bloco.get('content'));
      novo = Array.isArray(novo) ? novo[0] : novo;
    }
    e.select(novo);
    aviso('Cartão adicionado. Clique duas vezes nos textos para editar.');
  } });

  ed.DomComponents.addType('bk-grade', {
    isComponent: (el) => { const g = grade(el); return g ? { type: 'bk-grade', name: g.nome } : false; },
    model: {
      init() {
        this.set('toolbar', [{ label: `${ICO.mais} Cartão`, command: 'bk:adicionar', attributes: { title: 'Adicionar mais um cartão igual ao último', class: 'bk-tlb-texto' } }, { label: '⇅ Ordenar', command: 'bk:ordenar', attributes: { title: 'Mudar a ordem dos cartões desta grade', class: 'bk-tlb-texto bk-tlb-ordenar' } }, ...BARRA_BASE]);
      },
    },
  });
  ed.DomComponents.addType('bk-secao', {
    isComponent: (el) => {
      if (el && el.tagName === 'FOOTER') return { type: 'bk-secao', name: 'Rodapé' };
      if (!el || el.tagName !== 'SECTION') return false;
      const t = (el.querySelector('.chapeu')?.textContent || el.getAttribute('aria-label') || el.id || '').trim();
      return { type: 'bk-secao', name: `Seção${t ? ` · ${t.slice(0, 40)}` : ''}` };
    },
    model: { init() { this.set('toolbar', [{ label: ICO.cima, command: 'bk:subir', attributes: { title: 'Subir a seção' } }, { label: ICO.baixo, command: 'bk:descer', attributes: { title: 'Descer a seção' } }, ...BARRA_BASE]); } },
  });
  // cartões (filhos diretos de uma grade): ganham nome e os botões de mover, sem perder o tipo (texto, imagem…)
  // o cartão funciona como um grupo: o 1º clique seleciona o cartão inteiro (para arrastar, mover ou ordenar);
  // o 2º clique, já dentro dele, seleciona a parte (texto, imagem); clique duplo edita o texto
  const cartaoDe = (c) => { let x = c; while (x && x.parent()) { const p = x.parent(); if (grade(p.getEl()) && !grade(x.getEl())) return x; x = p; } return null; };
  let anterior = null;
  ed.on('component:selected', (c) => {
    const card = cartaoDe(c);
    const dentro = (a, b) => { let x = a; while (x) { if (x === b) return true; x = x.parent(); } return false; };
    if (card && card !== c && !(anterior && dentro(anterior, card))) { anterior = card; ed.select(card); return; }
    anterior = c;
    const pai = c.parent(); const g = pai && grade(pai.getEl());
    if (!g) return;
    if (!c.get('name')) c.set('name', g.filho);
    c.set('toolbar', [{ label: ICO.cima, command: 'bk:subir', attributes: { title: 'Mover para antes' } }, { label: ICO.baixo, command: 'bk:descer', attributes: { title: 'Mover para depois' } }, { label: '⇅', command: (e) => { e.select(pai); e.runCommand('bk:ordenar'); }, attributes: { title: 'Ordenar todos os cartões da grade' } }, ...BARRA_BASE]);
  });
  ed.on('canvas:drop', () => { anterior = null; });

}

// prévia dos pacotes dentro do editor (os pacotes se editam na aba PACOTES)
function previaPacotes(doc) {
  const cats = pacotes?.categorias || [];
  const abas = doc.getElementById('abas'), cartas = doc.getElementById('cartas');
  if (!cats.length || !abas || !cartas) return;
  abas.innerHTML = cats.map((c, i) => `<button type="button" aria-selected="${i === 0}">${esc(c.nome)}</button>`).join('');
  cartas.innerHTML = cats[0].itens.map((p) => `<article class="carta${p.destaque ? ' destaque' : ''}">${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}<h3>${esc(p.nome)}</h3>${(p.det || []).length ? `<div class="detalhes">${p.det.map((d) => `<span>${esc(d)}</span>`).join('')}</div>` : ''}<p>${esc(p.desc)}</p><span class="btn pedir">Pedir orçamento</span></article>`).join('')
    + '<p class="bk-dica-pacotes">Os cartões dos pacotes se editam na aba PACOTES (clique duas vezes aqui para abrir).</p>';
}

const CSS_EDITOR = `
  #cartas:empty::before, #abas:empty::before, #lista-adicionais:empty::before, #chk-adicionais:empty::before {
    display: block; padding: 18px; border: 2px dashed #A85400; border-radius: 10px; color: #A85400;
    font: 600 13px Inter, sans-serif; text-align: center; background: rgba(255,255,255,.4);
  }
  #cartas:empty::before { content: 'Aqui aparecem os cartões dos pacotes. Edite-os na aba PACOTES.'; }
  #abas:empty::before { content: 'Abas das categorias de pacotes (automáticas)'; }
  #lista-adicionais:empty::before, #chk-adicionais:empty::before { content: 'Adicionais (vêm da aba PACOTES)'; }
  .revelar { opacity: 1 !important; transform: none !important; }
  .rolo { animation-play-state: paused !important; }
  .app .app-link::after, .trabalho .app-link::after { display: none !important; } .trabalho:hover, .trabalho:hover > img { transform: none !important; } .app:hover { transform: none !important; }
  .bk-dica-pacotes { grid-column: 1 / -1; margin: 6px 0 0; padding: 10px 14px; border: 2px dashed #A85400; border-radius: 10px; color: #A85400; font: 600 13px Inter, sans-serif; text-align: center; background: rgba(255,255,255,.5); }
  .camada { opacity: 1 !important; transform: none !important; }
`;

async function modoVisual(box, alvoTela) {
  box.innerHTML = `
  <div class="cs-ferramentas">
    <button class="btn" data-cmd="desfazer" title="Desfazer (Ctrl+Z)">↶ Desfazer</button>
    <button class="btn" data-cmd="refazer" title="Refazer (Ctrl+Shift+Z)">↷ Refazer</button>
    <span class="cs-sep"></span>
    ${[['Computador', '🖥'], ['Tablet', '▭'], ['Celular', '📱']].map(([d, i]) => `<button class="btn" data-device="${d}" title="Ver como ${d.toLowerCase()}">${i} ${d}</button>`).join('')}
    <span class="cs-sep"></span>
    <button class="btn" data-cmd="contornos" title="Mostrar o contorno dos blocos">▢ Contornos</button>
    <button class="btn" data-cmd="previa" title="Ver sem as ferramentas">👁 Prévia</button>
    <span class="aviso" style="margin-left:auto">Arraste blocos da direita. Clique duas vezes para editar textos e imagens. Selecione uma grade e use <b>+ Cartão</b> para adicionar; <b>Ctrl+S</b> salva o rascunho.</span>
  </div>
  <div id="cs-gjs" class="cs-gjs"><div class="vazio">Carregando o editor visual…</div></div>`;
  try {
    carregarCSS('vendor/grapesjs/grapes.min.css');
    await carregarScript('vendor/grapesjs/grapes.min.js');
  } catch (e) { box.querySelector('#cs-gjs').innerHTML = `<div class="vazio ruim">${esc(e.message)}</div>`; return; }

  const alvo = box.querySelector('#cs-gjs');
  alvo.innerHTML = '';
  editor = window.grapesjs.init({
    container: alvo,
    height: '78vh',
    width: 'auto',
    fromElement: false,
    components: absolutizar(htmlAtual),
    style: absolutizar(cssAtual),
    storageManager: false,
    plugins: [tiposBK, (ed) => extrasBK(ed, { aviso, marcarSujo })],
    i18n: { locale: 'pt', detectLocale: false, messages: { pt } },
    canvas: { styles: [FONTES, `${RAIZ}landing.css`] },
    deviceManager: { devices: [
      { id: 'Computador', name: 'Computador', width: '' },
      { id: 'Tablet', name: 'Tablet', width: '820px', widthMedia: '880px' },
      { id: 'Celular', name: 'Celular', width: '390px', widthMedia: '560px' },
    ] },
    blockManager: { blocks: BLOCOS },
    assetManager: {
      upload: false,
      uploadFile: enviarImagens,
      assets: [`${RAIZ}assets/logo_bk_completo.webp`, `${RAIZ}assets/simbolo_bk.webp`, ...['ilerta', 'bkwebbuilder', 'bkstoryworks', 'dfast', 'bkeventos'].map((n) => `${RAIZ}assets/apps/${n}.webp`)],
    },
    parser: { optionsHtml: { allowScripts: false, allowUnsafeAttr: false, allowUnsafeAttrValue: false } },
  });
  editor.on('load', async () => {
    const doc = editor.Canvas.getDocument();
    doc.head.appendChild(Object.assign(doc.createElement('style'), { textContent: CSS_EDITOR }));
    // o tema padrão usa ícones que não carregamos: troca por nomes em português
    const nomes = {
      'views:open-sm': 'Estilos', 'views:open-tm': 'Atributos', 'views:open-layers': 'Camadas', 'views:open-blocks': 'Blocos',
      'options:sw-visibility': 'Contornos', 'options:preview': 'Prévia', 'options:fullscreen': 'Tela cheia', 'options:export-template': 'Ver código',
    };
    for (const [chave, rotulo] of Object.entries(nomes)) {
      const [painel, id] = chave.split(':');
      const bt = editor.Panels.getButton(painel, id);
      if (bt) { bt.set('label', rotulo); bt.set('className', 'cs-bt-texto'); bt.set('attributes', { title: rotulo }); }
    }
    editor.runCommand('core:open-blocks');
    editor.Panels.getButton('views', 'open-blocks')?.set('active', true);
    previaPacotes(doc);
    doc.addEventListener('dblclick', (ev) => { if (ev.target.closest('#cartas, #abas')) trocarModo(alvoTela, 'pacotes'); });
    marcarSujo(false);
    listarImagens();
  });
  editor.on('component:update', () => previaPacotes(editor.Canvas.getDocument()));
  // Ctrl+S salva o rascunho (no editor e no painel)
  editor.Keymaps.add('bk:salvar', '⌘+s, ctrl+s', (ed, s, opts) => { opts?.event?.preventDefault(); salvarRascunho(true).catch((e) => aviso(e.message, true)); }, { prevent: true });
  // salva sozinho a cada 2 minutos, se houver mudança
  clearInterval(window.bksAutoSalvar);
  window.bksAutoSalvar = setInterval(() => { if (window.bksConstrutorSujo && editor) salvarRascunho(false).catch(() => {}); }, 120000);
  editor.on('update', () => marcarSujo(true));

  box.querySelectorAll('[data-device]').forEach((b) => (b.onclick = () => editor.setDevice(b.dataset.device)));
  box.querySelector('[data-cmd="desfazer"]').onclick = () => editor.UndoManager.undo();
  box.querySelector('[data-cmd="refazer"]').onclick = () => editor.UndoManager.redo();
  box.querySelector('[data-cmd="contornos"]').onclick = () => {
    const c = 'core:component-outline';
    editor.Commands.isActive(c) ? editor.stopCommand(c) : editor.runCommand(c);
  };
  box.querySelector('[data-cmd="previa"]').onclick = () => editor.runCommand('core:preview');
}

async function enviarImagens(ev) {
  const arquivos = [...(ev.dataTransfer ? ev.dataTransfer.files : ev.target.files)];
  for (const arq of arquivos) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(arq.type)) { aviso(`${arq.name}: use PNG, JPG, WebP ou GIF.`, true); continue; }
    if (arq.size > TAM_MAX_IMAGEM) { aviso(`${arq.name}: a imagem passa de 3 MB.`, true); continue; }
    const nome = `img/${Date.now()}-${arq.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-')}`;
    const { error } = await sb.storage.from(BUCKET).upload(nome, arq, { contentType: arq.type, upsert: false });
    if (error) { aviso(`Não foi possível enviar ${arq.name}: ${error.message}`, true); continue; }
    const { data } = sb.storage.from(BUCKET).getPublicUrl(nome);
    editor?.AssetManager.add({ src: data.publicUrl, name: arq.name });
    aviso('Imagem enviada.');
  }
}

async function listarImagens() {
  const { data } = await sb.storage.from(BUCKET).list('img', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
  for (const f of data || []) {
    if (!f.name || f.name.startsWith('.')) continue;
    editor?.AssetManager.add({ src: sb.storage.from(BUCKET).getPublicUrl(`img/${f.name}`).data.publicUrl, name: f.name });
  }
}

// ---------- modo HTML ----------
function modoHTML(box) {
  box.innerHTML = `
  <p class="aviso">Edite o código da página (tudo abaixo do cabeçalho). Scripts e atributos como <code>onclick</code> são removidos por segurança. Mantenha os <code>id</code> <code>#abas</code>, <code>#cartas</code>, <code>#sel-servico</code> e <code>#form-orcamento</code> para os pacotes e o formulário continuarem funcionando.</p>
  <div class="cs-codigo">
    <label class="campo">HTML<textarea id="cs-html" spellcheck="false" wrap="off">${esc(htmlAtual)}</textarea></label>
    <label class="campo">CSS EXTRA <small>(somado ao estilo da landing)</small><textarea id="cs-css" spellcheck="false" wrap="off" placeholder=".minha-classe { color: #A85400; }">${esc(cssAtual)}</textarea></label>
  </div>
  <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
    <button class="btn" id="cs-formatar">ORGANIZAR CÓDIGO</button>
    <button class="btn" id="cs-original">TRAZER O HTML ORIGINAL DO SITE</button>
  </div>`;
  const h = box.querySelector('#cs-html'), c = box.querySelector('#cs-css');
  [h, c].forEach((t) => {
    t.addEventListener('input', () => marcarSujo(true));
    t.addEventListener('keydown', (e) => { // Tab insere espaços
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const i = t.selectionStart; t.setRangeText('  ', i, t.selectionEnd, 'end'); marcarSujo(true);
    });
  });
  box.querySelector('#cs-formatar').onclick = () => { h.value = formatarHTML(h.value); marcarSujo(true); };
  box.querySelector('#cs-original').onclick = async () => {
    if (!confirm('Trocar o HTML do editor pelo original do site? O que estiver aqui sem salvar se perde.')) return;
    const r = await fetch(`${RAIZ}index.html`, { cache: 'no-store' });
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    h.value = doc.getElementById('pagina')?.innerHTML.trim() || '';
    c.value = '';
    marcarSujo(true);
  };
}

function formatarHTML(html) {
  const blocos = /^(section|div|header|footer|main|article|aside|nav|ol|ul|li|form|fieldset|figure|blockquote|table|thead|tbody|tr)$/i;
  let nivel = 0;
  return html.replace(/>\s+</g, '><').replace(/</g, '\n<').split('\n').filter((l) => l.trim()).map((l) => {
    const fecha = /^<\/(\w+)/.exec(l), abre = /^<(\w+)[^>]*>/.exec(l);
    if (fecha && blocos.test(fecha[1])) nivel = Math.max(0, nivel - 1);
    const linha = '  '.repeat(nivel) + l.trim();
    if (abre && blocos.test(abre[1]) && !new RegExp(`</${abre[1]}>\\s*$`, 'i').test(l) && !/\/>$/.test(l)) nivel++;
    return linha;
  }).join('\n').replace(/\n(?!\s*<)/g, '').trim();
}

// ---------- modo pacotes (sem código) ----------
const slug = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;

function modoPacotes(box) {
  const cats = pacotes.categorias;
  box.innerHTML = `
  <p class="aviso">Cada categoria vira uma aba na seção de pacotes, e cada pacote vira um cartão com botão de orçamento. <strong>Não coloque preços.</strong></p>
  <div id="cs-cats">${cats.map((c, ci) => `
    <fieldset class="perg cs-cat" data-ci="${ci}">
      <legend>CATEGORIA ${ci + 1}</legend>
      <div class="linha" style="align-items:flex-end">
        <label class="campo" style="flex:2 1 240px">NOME DA ABA<input data-campo="nome" value="${esc(c.nome)}" maxlength="40"></label>
        <button class="btn" data-acao="cat-subir" ${ci === 0 ? 'disabled' : ''}>▲</button>
        <button class="btn" data-acao="cat-descer" ${ci === cats.length - 1 ? 'disabled' : ''}>▼</button>
        <button class="btn perigo" data-acao="cat-remover">Remover categoria</button>
      </div>
      ${c.itens.map((p, pi) => `
      <div class="cs-item" data-pi="${pi}">
        <div class="linha" style="align-items:flex-end">
          <label class="campo" style="flex:2 1 220px">NOME DO PACOTE<input data-campo="nome" value="${esc(p.nome)}" maxlength="80"></label>
          <label class="campo">ETIQUETA<input data-campo="tag" value="${esc(p.tag || '')}" maxlength="30"></label>
          <label class="chip" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-campo="destaque" ${p.destaque ? 'checked' : ''}> Destaque</label>
        </div>
        <label class="campo">DETALHES <small>(separe por vírgula: páginas, prazo, revisões)</small><input data-campo="det" value="${esc((p.det || []).join(', '))}" maxlength="200"></label>
        <label class="campo">DESCRIÇÃO<textarea data-campo="desc" rows="2" maxlength="400">${esc(p.desc || '')}</textarea></label>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button class="btn" data-acao="item-subir" ${pi === 0 ? 'disabled' : ''}>▲</button>
          <button class="btn" data-acao="item-descer" ${pi === c.itens.length - 1 ? 'disabled' : ''}>▼</button>
          <button class="btn perigo" data-acao="item-remover">Remover pacote</button>
        </div>
      </div>`).join('')}
      <button class="btn" data-acao="item-novo" style="border-style:dashed">+ NOVO PACOTE NESTA CATEGORIA</button>
    </fieldset>`).join('')}</div>
  <button class="btn" id="cs-cat-nova" style="border-style:dashed">+ NOVA CATEGORIA</button>
  <label class="campo" style="margin-top:14px">ADICIONAIS <small>(um por linha; aparecem abaixo dos pacotes e no formulário)</small>
    <textarea id="cs-adicionais" rows="5" maxlength="1000">${esc((pacotes.adicionais || []).join('\n'))}</textarea></label>
  <div style="display:flex;justify-content:flex-end"><button class="btn" id="cs-pac-padrao">VOLTAR AOS PACOTES PADRÃO</button></div>`;

  box.oninput = () => marcarSujo(true);
  box.querySelectorAll('[data-acao]').forEach((b) => (b.onclick = () => {
    lerPacotesDoFormulario();
    const ci = Number(b.closest('[data-ci]').dataset.ci), lista = pacotes.categorias, itens = lista[ci].itens;
    const pi = b.closest('[data-pi]') ? Number(b.closest('[data-pi]').dataset.pi) : -1;
    const troca = (arr, i, j) => ([arr[i], arr[j]] = [arr[j], arr[i]]);
    switch (b.dataset.acao) {
      case 'cat-subir': troca(lista, ci, ci - 1); break;
      case 'cat-descer': troca(lista, ci, ci + 1); break;
      case 'cat-remover': if (!confirm(`Remover a categoria "${lista[ci].nome}" e seus pacotes?`)) return; lista.splice(ci, 1); break;
      case 'item-subir': troca(itens, pi, pi - 1); break;
      case 'item-descer': troca(itens, pi, pi + 1); break;
      case 'item-remover': if (!confirm(`Remover o pacote "${itens[pi].nome}"?`)) return; itens.splice(pi, 1); break;
      case 'item-novo': itens.push({ nome: 'Novo pacote', tag: '', det: [], desc: '' }); break;
    }
    marcarSujo(true);
    modoPacotes(box);
  }));
  box.querySelector('#cs-cat-nova').onclick = () => { lerPacotesDoFormulario(); pacotes.categorias.push({ id: `cat-${Date.now()}`, nome: 'Nova categoria', itens: [{ nome: 'Novo pacote', tag: '', det: [], desc: '' }] }); marcarSujo(true); modoPacotes(box); };
  box.querySelector('#cs-pac-padrao').onclick = () => {
    if (!confirm('Trocar pelos pacotes padrão do site?')) return;
    pacotes = JSON.parse(JSON.stringify({ categorias: PACOTES_PADRAO, adicionais: ADICIONAIS_PADRAO }));
    marcarSujo(true); modoPacotes(box);
  };
}

function lerPacotesDoFormulario() {
  const cats = document.querySelectorAll('#cs-cats .cs-cat');
  if (!cats.length && !document.getElementById('cs-cats')) return;
  pacotes.categorias = [...cats].map((fs) => {
    const nome = fs.querySelector(':scope > .linha [data-campo="nome"]').value.trim() || 'Categoria';
    const antiga = pacotes.categorias[Number(fs.dataset.ci)];
    return {
      id: antiga?.id && !antiga.id.startsWith('cat-') ? antiga.id : slug(nome),
      nome,
      itens: [...fs.querySelectorAll('.cs-item')].map((it) => {
        const v = (c) => it.querySelector(`[data-campo="${c}"]`);
        const item = { nome: v('nome').value.trim() || 'Pacote', tag: v('tag').value.trim(), det: v('det').value.split(',').map((d) => d.trim()).filter(Boolean), desc: v('desc').value.trim() };
        if (v('destaque').checked) item.destaque = true;
        return item;
      }),
    };
  });
  const ad = document.getElementById('cs-adicionais');
  if (ad) pacotes.adicionais = ad.value.split('\n').map((a) => a.trim()).filter(Boolean);
}

// ---------- versões ----------
async function modoVersoes(box, alvo) {
  box.innerHTML = '<div class="vazio">Carregando…</div>';
  const [{ data: versoes, error }, { data: pub }] = await Promise.all([
    sb.from('site_versoes').select('id, slug, nota, criado_em').order('criado_em', { ascending: false }).limit(40),
    sb.from('site_publicado').select('slug, publicado_em'),
  ]);
  if (error) return falhou(error, 'carregar as versões');
  const pi = (pub || []).find((p) => p.slug === 'inicio');
  box.innerHTML = `
  <p>${pi ? `Página publicada pelo Construtor em <strong>${new Date(pi.publicado_em).toLocaleString('pt-BR')}</strong>.` : 'O site está mostrando a <strong>versão original</strong> (nada publicado pelo Construtor ainda).'}</p>
  <div class="tabela-caixa"><table><thead><tr><th>DATA</th><th>PARTE</th><th>NOTA</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>
  ${(versoes || []).map((v) => `<tr><td>${new Date(v.criado_em).toLocaleString('pt-BR')}</td><td>${v.slug === 'inicio' ? 'Página' : 'Pacotes'}</td><td>${esc(v.nota || '—')}</td>
    <td><button class="btn" data-restaurar="${v.id}" style="min-height:30px">Abrir no editor</button></td></tr>`).join('') || '<tr><td colspan="4" class="vazio">Nenhuma publicação ainda.</td></tr>'}
  </tbody></table></div>
  <div style="display:flex;justify-content:flex-end;margin-top:12px">
    <button class="btn perigo" id="cs-voltar-original" ${pi || (pub || []).length ? '' : 'disabled'}>VOLTAR O SITE PARA A VERSÃO ORIGINAL</button>
  </div>`;
  box.querySelectorAll('[data-restaurar]').forEach((b) => (b.onclick = async () => {
    const { data: v, error: e } = await sb.from('site_versoes').select('*').eq('id', Number(b.dataset.restaurar)).single();
    if (e) return falhou(e, 'abrir a versão');
    if (v.slug === 'inicio') { htmlAtual = v.html || ''; cssAtual = v.css || ''; } else if (v.dados?.categorias) pacotes = v.dados;
    marcarSujo(true);
    aviso('Versão aberta no editor. Salve o rascunho ou publique para usá-la.');
    trocarModo(alvo, v.slug === 'inicio' ? 'visual' : 'pacotes');
  }));
  box.querySelector('#cs-voltar-original').onclick = async () => {
    if (!confirm('O site volta a mostrar a versão original do código, e o que foi publicado pelo Construtor sai do ar (as versões continuam guardadas). Continuar?')) return;
    const { error: e } = await sb.from('site_publicado').delete().in('slug', ['inicio', 'pacotes']);
    if (e) return falhou(e, 'voltar ao original');
    aviso('O site voltou para a versão original.');
    modoVersoes(box, alvo);
  };
}

// ---------- salvar e publicar ----------
function conteudoAtual() {
  sincronizarDoModo();
  return { html: limparHTML(htmlAtual), css: limparCSS(cssAtual), dados: { categorias: pacotes.categorias, adicionais: pacotes.adicionais || [] } };
}

async function salvarRascunho(avisar) {
  const c = conteudoAtual();
  const { data: { user } } = await sb.auth.getUser();
  const agora = new Date().toISOString();
  const { error } = await sb.from('site_rascunho').upsert([
    { slug: 'inicio', html: c.html, css: c.css, dados: null, atualizado_em: agora, atualizado_por: user.id },
    { slug: 'pacotes', html: null, css: null, dados: c.dados, atualizado_em: agora, atualizado_por: user.id },
  ]);
  if (error) throw new Error(`Não foi possível salvar: ${error.message}`);
  const est = document.getElementById('cs-estado');
  if (est) est.dataset.salvo = `Rascunho salvo às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  marcarSujo(false);
  if (avisar) aviso('Rascunho salvo. O site só muda quando você publicar.');
  return c;
}

const temPreco = (txt) => /R\$\s?\d|\d+,\d{2}\s?reais/i.test(txt);

async function publicar(alvo) {
  const c = conteudoAtual();
  if (!c.html.trim()) throw new Error('A página está vazia. Nada foi publicado.');
  const tudo = c.html + JSON.stringify(c.dados);
  if (temPreco(tudo) && !confirm('Parece que há preço na página ou nos pacotes (ex.: "R$"). O site da BK Serviços & Sistemas não mostra preços. Publicar mesmo assim?')) return;
  const nota = prompt('Publicar agora? Escreva uma nota curta para esta versão (opcional):', '');
  if (nota === null) return;
  await salvarRascunho(false);
  const { data: { user } } = await sb.auth.getUser();
  const agora = new Date().toISOString();
  const { error } = await sb.from('site_publicado').upsert([
    { slug: 'inicio', html: c.html, css: c.css, dados: null, publicado_em: agora, publicado_por: user.id },
    { slug: 'pacotes', html: null, css: null, dados: c.dados, publicado_em: agora, publicado_por: user.id },
  ]);
  if (error) throw new Error(`Não foi possível publicar: ${error.message}`);
  await sb.from('site_versoes').insert([
    { slug: 'inicio', html: c.html, css: c.css, nota: nota.trim() || null, criado_por: user.id },
    { slug: 'pacotes', dados: c.dados, nota: nota.trim() || null, criado_por: user.id },
  ]);
  aviso('Site publicado! Atualize a página do site para ver.');
  if (aba === 'versoes') desenharModo(alvo);
}
