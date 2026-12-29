// Site da BK Serviços & Sistemas: WhatsApp, sistemas, eventos, montagem na rolagem, contadores,
// serviços sob orçamento (sem preços) e pedido de orçamento.
// Se houver uma versão publicada no Construtor de Sites (Área da Equipe), ela substitui o conteúdo de #pagina.
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, AREA } from './equipe/config.js';
import { PACOTES as PACOTES_PADRAO, ADICIONAIS as ADICIONAIS_PADRAO } from './pacotes-padrao.js';
import { limparHTML, limparCSS } from './sanitizar.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const doisDigitos = (n) => String(n).padStart(2, '0');
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const configurado = !!(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA);

// ---------- conteúdo editável ----------
// WhatsApp com mensagem pronta
const ZAP_NUMERO = '5527998075772';
const ZAP_MENSAGEM = 'Olá, BK! Vim pelo site e quero um orçamento.';

// Sistemas: para incluir um novo, adicione um item nesta lista
const APPS = [
  { nome: 'iLerta', tipo: 'App mobile', ano: '2026', cor: '#FFFFFF', logo: 'assets/apps/ilerta.webp',
    txt: 'Alerta inteligente: a loja programa anúncios e o cliente recebe quando está dentro do raio escolhido, de 1 a 10 km.', tags: ['Flutter', 'Supabase', 'Android'] },
  { nome: 'BK WebBuilder', tipo: 'Construtor de sites', ano: '2026', cor: '#F5F1EB', logo: 'assets/apps/bkwebbuilder.webp',
    txt: 'Plataforma da BK para criar, publicar e manter sites de empresas e pequenos comércios, com modelos prontos e painel de gestão.', tags: ['Sites', 'Supabase', 'Sob orçamento'] },
  { nome: 'BK Storyworks', tipo: 'Roteiros e textos', ano: '2026', cor: '#20170F', logo: 'assets/apps/bkstoryworks.webp',
    txt: 'Roteiros para vídeos institucionais, áudio e textos sob encomenda para entidades, empresas e criadores. Também escreve lore de Roleplay.', tags: ['Roteiros', 'Textos', 'Lore de RP'] },
  { nome: 'dFAST', tipo: 'Bot de Discord', ano: '2026', cor: '#5865F2', logo: 'assets/apps/dfast.webp',
    txt: 'Monta um servidor completo por modelo, com cargos, canais, permissões e atendimento por tickets, com um único comando.', tags: ['Python', 'Discord'] },
  { nome: 'wFAST', tipo: 'Bot de WhatsApp', ano: '2026', cor: '#25D366', logo: 'assets/apps/wfast.webp',
    txt: 'Bot de respostas rápidas e automatizadas para o WhatsApp, na API oficial da Meta, para a BK e para empresas clientes.', tags: ['WhatsApp', 'API da Meta', 'Em desenvolvimento'] },
  { nome: 'BK Game Party', tipo: 'Brincadeiras de festa', ano: '2026', cor: '#FFF8EE', logo: 'assets/apps/bkgameparty.webp',
    txt: 'Brincadeiras ao vivo no celular de cada convidado, com palpites, verdadeiro ou falso, mímica e batata-quente, e um painel para os anfitriões conduzirem a festa.', tags: ['Festas', 'Chá de bebê'] },
  { nome: 'App de gestão da Semana de C&T', tipo: 'Gestão de eventos', ano: '2013 e 2014', premio: true,
    cor: '#FFFFFF', logo: 'assets/apps/bkeventos.webp', alt: 'Logo BK Eventos',
    txt: 'Sistema de gestão da Semana da Ciência, Tecnologia e Inovação de São Mateus. Venceu o Prêmio Inovação Tecnológica e foi apresentado no Latinoware 2014.', tags: ['Gestão de feiras', 'Latinoware 2014'] },
];

// Eventos (o item com prox:true fica em destaque)
const EVENTOS = [
  { q: '20 e 21/11', a: '2026', nome: 'Arena Card Game, Headscon XP 2026', local: 'SESI Jardim da Penha, Vitória/ES', papel: 'Torneios de Pokémon TCG, Digimon Card Game e One Piece Card Game, com a Prisma Arena.', prox: true },
  { q: '28 a 30/08', a: '2026', nome: 'Pokémon Arena, Pokémon Worlds 2026', local: 'Prisma Arena, Vitória/ES', papel: 'Três dias de oficinas TCG e VGC, torneios e transmissão do Mundial, com a Prisma Arena.' },
  { q: '2014 a 2017', a: '', nome: 'Anime Dark', local: 'Vitória/ES', papel: 'Organização do evento: equipes, atrações, cronograma, divulgação e palco.' },
  { q: '2014', a: '', nome: '2ª Semana da Ciência, Tecnologia e Inovação', local: 'São Mateus/ES', papel: 'Organização e app de gestão premiado, apresentado no Latinoware 2014.' },
  { q: '2013', a: '', nome: '1ª Semana da Ciência, Tecnologia e Inovação', local: 'São Mateus/ES', papel: 'Organização e desenvolvimento do app de gestão da feira.' },
];

let PACOTES = PACOTES_PADRAO;
let ADICIONAIS = ADICIONAIS_PADRAO;

// ---------- versão publicada no Construtor de Sites ----------
async function carregarPublicado() {
  if (!configurado) return;
  const ctrl = new AbortController();
  const limite = setTimeout(() => ctrl.abort(), 2500);
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/site_publicado?select=slug,html,css,dados&slug=in.(inicio,pacotes)`, {
      headers: { apikey: SUPABASE_CHAVE_PUBLICA, 'Accept-Profile': AREA }, signal: ctrl.signal,
    });
    if (!r.ok) return;
    for (const linha of await r.json()) {
      if (linha.slug === 'inicio' && linha.html) {
        $('#pagina').innerHTML = limparHTML(linha.html);
        $('#css-construtor').textContent = limparCSS(linha.css);
      }
      if (linha.slug === 'pacotes' && Array.isArray(linha.dados?.categorias) && linha.dados.categorias.length) {
        PACOTES = linha.dados.categorias;
        if (Array.isArray(linha.dados.adicionais)) ADICIONAIS = linha.dados.adicionais;
      }
    }
  } catch { /* sem conexão ou demorou: fica a versão que veio no HTML */ }
  finally { clearTimeout(limite); }
}

// ---------- WhatsApp, sistemas e eventos ----------
function linkZap(texto = ZAP_MENSAGEM) { return `https://wa.me/${ZAP_NUMERO}?text=${encodeURIComponent(texto)}`; }

function iniciarListas() {
  document.querySelectorAll('[data-zap]').forEach((a) => { a.href = linkZap(); a.target = '_blank'; a.rel = 'noopener'; });

  const apps = $('#apps');
  // os cartões ficam no HTML (editáveis no Construtor); APPS só entra se a lista estiver vazia
  if (apps && !apps.children.length) apps.innerHTML = APPS.map((a) => `
    <article class="app${a.premio ? ' premio' : ''}">
      ${a.logo
        ? `<div class="vis logo" style="--cor:${a.cor}"><img src="${a.logo}" alt="${esc(a.alt || `Logo ${a.nome}`)}" loading="lazy" decoding="async"></div>`
        : `<div class="vis" style="--cor:${a.cor}" aria-hidden="true">${a.vis}</div>`}
      <div class="corpo">
        <div class="meta"><span>${esc(a.tipo)}</span><span>${esc(a.ano)}</span></div>
        ${a.premio ? '<span class="selo">Prêmio Inovação Tecnológica</span>' : ''}
        <h3>${esc(a.nome)}</h3><p>${esc(a.txt)}</p>
        <div class="tags">${a.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
      </div>
    </article>`).join('');

  const eventos = $('#lista-eventos');
  if (eventos && !eventos.children.length) eventos.innerHTML = EVENTOS.map((e) => `
    <div class="evento${e.prox ? ' prox' : ''}">
      <div class="quando">${esc(e.q)}${e.a ? `<small>${esc(e.a)}${e.prox ? ', venha conhecer a BK' : ''}</small>` : ''}</div>
      <div><h3>${esc(e.nome)}</h3><p>${esc(e.local)}</p></div>
      <p class="papel">${esc(e.papel)}</p>
    </div>`).join('');
}

// ---------- montagem conforme a rolagem e contadores ----------
function iniciarEfeitos() {
  const hero = $('#hero');
  const camadas = [...document.querySelectorAll('.camada')];
  const pct = $('#pct'), barra = $('#barra'), tc = $('#tc');
  const estreito = matchMedia('(max-width: 780px)');
  const montar = () => {
    const doc = document.documentElement;
    if (barra) barra.style.width = `${(doc.scrollTop / Math.max(1, doc.scrollHeight - innerHeight)) * 100}%`;
    if (!hero) return;
    let p;
    if (reduzido) p = 1;
    else if (estreito.matches) { const r = hero.getBoundingClientRect(); p = Math.min(1, Math.max(0, (innerHeight - r.top - 260) / r.height)); }
    else p = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / ((hero.offsetHeight - innerHeight) * 0.85)));
    camadas.forEach((c) => c.classList.toggle('on', p >= Number(c.dataset.at)));
    if (pct) pct.textContent = `${Math.round(p * 100)}%`;
    if (tc) { const f = Math.round(p * 1500), s = Math.floor(f / 30); tc.textContent = `00:00:${doisDigitos(s % 60)}:${doisDigitos(f % 30)}`; }
  };
  addEventListener('scroll', montar, { passive: true });
  addEventListener('resize', montar);
  montar();

  const contar = (el) => {
    const alvo = Number(el.dataset.n), pre = el.dataset.pre || '';
    if (!Number.isFinite(alvo)) return;
    if (reduzido) { el.textContent = pre + alvo; return; }
    const ini = alvo > 1000 ? alvo - 30 : 0, t0 = performance.now();
    const passo = (t) => { const k = Math.min(1, (t - t0) / 1400), e = 1 - (1 - k) ** 3; el.textContent = pre + Math.round(ini + (alvo - ini) * e); if (k < 1) requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
  };
  const obs = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { contar(e.target); obs.unobserve(e.target); } }), { threshold: 0.6 });
  document.querySelectorAll('[data-n]').forEach((n) => obs.observe(n));
}

// ---------- serviços sob orçamento ----------
let abaAtual = null;
function iniciarPacotes() {
  const abas = $('#abas'), cartas = $('#cartas');
  if (abas && cartas && PACOTES.length) {
    abaAtual = PACOTES[0].id;
    const desenhar = () => {
      const cat = PACOTES.find((c) => c.id === abaAtual) || PACOTES[0];
      abas.innerHTML = PACOTES.map((c) => `<button role="tab" id="aba-${esc(c.id)}" aria-selected="${c.id === cat.id}" aria-controls="cartas" data-aba="${esc(c.id)}">${esc(c.nome)}</button>`).join('');
      cartas.setAttribute('aria-labelledby', `aba-${cat.id}`);
      const cont = $('#contador');
      if (cont) cont.textContent = `${doisDigitos(cat.itens.length)} ${cat.itens.length === 1 ? 'opção' : 'opções'} · ${cat.nome}`;
      cartas.innerHTML = cat.itens.map((p, i) => `
        <article class="carta${p.destaque ? ' destaque' : ''}" style="animation-delay:${i * 70}ms">
          ${p.tag ? `<span class="tag">${esc(p.tag)}</span>` : ''}
          <h3>${esc(p.nome)}</h3>
          ${(p.det || []).length ? `<div class="detalhes">${p.det.map((d) => `<span>${esc(d)}</span>`).join('')}</div>` : ''}
          <p>${esc(p.desc)}</p>
          <button class="btn pedir" data-servico="${esc(p.nome)}">Pedir orçamento</button>
        </article>`).join('');
    };
    const ir = (id) => { abaAtual = id; desenhar(); document.getElementById(`aba-${id}`)?.focus(); };
    abas.addEventListener('click', (e) => { const b = e.target.closest('[data-aba]'); if (b) ir(b.dataset.aba); });
    abas.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      const i = PACOTES.findIndex((c) => c.id === abaAtual);
      ir(PACOTES[(i + (e.key === 'ArrowRight' ? 1 : -1) + PACOTES.length) % PACOTES.length].id);
    });
    cartas.addEventListener('click', (e) => {
      const b = e.target.closest('[data-servico]');
      const sel = $('#sel-servico'), alvo = $('#orcamento');
      if (!b || !sel || !alvo) return;
      sel.value = b.dataset.servico;
      alvo.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth' });
      setTimeout(() => $('[name="descricao"]')?.focus({ preventScroll: true }), reduzido ? 0 : 700);
    });
    // botões em outras seções que abrem uma aba específica: <a data-abrir-aba="id-da-categoria">
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-abrir-aba]');
      if (!b || !PACOTES.some((c) => c.id === b.dataset.abrirAba)) return;
      e.preventDefault();
      abaAtual = b.dataset.abrirAba;
      desenhar();
      $('#pacotes')?.scrollIntoView({ behavior: reduzido ? 'auto' : 'smooth' });
    });
    desenhar();
  }
  const lista = $('#lista-adicionais');
  if (lista) lista.innerHTML = ADICIONAIS.map((a) => `<span>${esc(a)}</span>`).join('');
  const sel = $('#sel-servico');
  if (sel) sel.insertAdjacentHTML('beforeend',
    PACOTES.map((c) => `<optgroup label="${esc(c.nome)}">${c.itens.map((p) => `<option>${esc(p.nome)}</option>`).join('')}</optgroup>`).join('') +
    '<option>Ainda não sei: quero ajuda para escolher</option>');
  const chk = $('#chk-adicionais');
  if (chk) chk.innerHTML = ADICIONAIS.map((a) => `<label><input type="checkbox" name="adicionais" value="${esc(a)}"> ${esc(a)}</label>`).join('');
}

// ---------- pedido de orçamento ----------
function iniciarFormulario() {
  const form = $('#form-orcamento');
  if (!form) return;
  const retorno = $('#retorno') || form.appendChild(Object.assign(document.createElement('p'), { className: 'retorno', role: 'status' }));
  const descricao = form.elements.descricao;
  const conta = $('#conta');
  if (descricao && conta) descricao.addEventListener('input', () => (conta.textContent = `${descricao.value.length} / 4000`));

  function validar() {
    const erros = [];
    const marcar = (campo, ok, msg) => { if (!campo) return; campo.setAttribute('aria-invalid', String(!ok)); if (!ok) erros.push([campo, msg]); };
    const el = form.elements;
    marcar(el.nome, (el.nome?.value || '').trim().length >= 2, 'Informe seu nome.');
    marcar(el.email, /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test((el.email?.value || '').trim()), 'Informe um e-mail válido.');
    marcar(el.servico, !!el.servico?.value, 'Escolha o serviço.');
    marcar(descricao, (descricao?.value || '').trim().length >= 30, 'Conte um pouco mais sobre o que você precisa (pelo menos 30 caracteres).');
    if (!erros.length && el.aceite && !el.aceite.checked) erros.push([el.aceite, 'Marque a caixa de concordância para enviar.']);
    return erros;
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const erros = validar();
    if (erros.length) {
      retorno.className = 'retorno erro';
      retorno.textContent = erros[0][1];
      erros[0][0].focus();
      return;
    }
    const fd = new FormData(form);
    const origemTxt = ORIGEM.primeira ? `\n\n— Como chegou ao site: ${ORIGEM.primeira}${ORIGEM.agora && ORIGEM.agora !== ORIGEM.primeira ? ` (nesta visita: ${ORIGEM.agora})` : ''}` : '';
    const corpo = { acao: 'enviar', ...Object.fromEntries(['nome', 'email', 'whatsapp', 'servico', 'cenario', 'servidor', 'prazo', 'descricao', 'site'].map((k) => [k, String(fd.get(k) || '').trim()])), adicionais: fd.getAll('adicionais'), aceite: true };
    if (origemTxt) corpo.descricao = (corpo.descricao + origemTxt).slice(0, 4000);

    // Enquanto o banco não estiver ligado, o pedido segue pelo WhatsApp com tudo preenchido.
    if (!configurado) {
      const texto = [`Olá, BK! Quero um orçamento.`, `Nome: ${corpo.nome}`, `E-mail: ${corpo.email}`, `Serviço: ${corpo.servico}`,
        corpo.cenario && `Tipo de cliente: ${corpo.cenario}`, corpo.servidor && `Empresa ou projeto: ${corpo.servidor}`,
        corpo.prazo && `Prazo: ${corpo.prazo}`, corpo.adicionais.length && `Adicionais: ${corpo.adicionais.join(', ')}`].filter(Boolean).join('\n') + `\n\n${corpo.descricao}`;
      window.open(linkZap(texto), '_blank', 'noopener');
      retorno.className = 'retorno';
      retorno.textContent = 'Abrimos o WhatsApp com o seu pedido. É só enviar a mensagem.';
      return;
    }

    const botao = form.querySelector('button[type="submit"], button:not([type])');
    const textoBotao = botao?.textContent;
    if (botao) { botao.disabled = true; botao.textContent = 'Enviando…'; }
    retorno.className = 'retorno';
    retorno.textContent = '';
    try {
      const r = await fetch(`${SUPABASE_URL}/functions/v1/${AREA}-orcamento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: SUPABASE_CHAVE_PUBLICA },
        body: JSON.stringify(corpo),
      });
      const dados = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(dados.erro || 'Não foi possível enviar agora. Tente de novo em instantes.');
      contarAcesso('orcamento');
      form.innerHTML = `
        <div class="enviado" tabindex="-1">
          <img src="assets/simbolo_bk.webp" alt="">
          <h3>Pedido recebido</h3>
          <p>Seu pedido é o nº <strong>${esc(dados.numero)}</strong>. A gente responde no e-mail <strong>${esc(corpo.email)}</strong> com a proposta e o prazo.</p>
          <a href="#pacotes" class="btn">Voltar aos serviços</a>
        </div>`;
      $('.enviado', form).focus();
    } catch (e) {
      retorno.className = 'retorno erro';
      retorno.textContent = e.message === 'Failed to fetch' ? 'Sem conexão com o servidor. Verifique a internet e tente de novo.' : e.message;
      if (botao) { botao.disabled = false; botao.textContent = textoBotao; }
    }
  });
  form.addEventListener('input', (e) => { if (e.target.getAttribute?.('aria-invalid') === 'true') e.target.setAttribute('aria-invalid', 'false'); });
}

// ---------- início ----------
await carregarPublicado();
iniciarListas();
iniciarPacotes();
iniciarEfeitos();
iniciarFormulario();

// Origem do visitante (traqueamento sem cookies de terceiros): links com utm_*, anúncios (gclid/fbclid) ou o site de onde veio.
// A primeira origem dos últimos 30 dias fica no aparelho e vai junto no pedido de orçamento.
function origemDaVisita() {
  try {
    const u = new URLSearchParams(location.search), ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
    let o = '';
    if (u.get('utm_source')) o = [u.get('utm_source'), u.get('utm_medium'), u.get('utm_campaign')].filter(Boolean).join(' / ');
    else if (u.get('gclid')) o = 'Google Ads';
    else if (u.get('fbclid')) o = 'Anúncio ou link da Meta (Instagram/Facebook)';
    else if (ref && !/bkservicoss\.com\.br$/.test(ref)) o = /google\./.test(ref) ? 'Google (busca)' : /instagram\.com$/.test(ref) ? 'Instagram' : /facebook\.com$/.test(ref) ? 'Facebook' : /linkedin\.com$/.test(ref) ? 'LinkedIn' : /bing\.com$/.test(ref) ? 'Bing' : /whatsapp|wa\.me/.test(ref) ? 'WhatsApp' : ref;
    const salvo = JSON.parse(localStorage.getItem('bk_origem') || 'null');
    const valido = salvo && Date.now() - salvo.t < 30 * 864e5;
    if (o && !valido) localStorage.setItem('bk_origem', JSON.stringify({ o, t: Date.now() }));
    if (o) sessionStorage.setItem('bk_origem_sessao', o);
    return { primeira: valido ? salvo.o : o || 'Acesso direto', agora: sessionStorage.getItem('bk_origem_sessao') || o || 'Acesso direto' };
  } catch { return { primeira: '', agora: '' }; }
}
const ORIGEM = origemDaVisita();

// Medição de acessos (painel em Comunicação → Acessos do site): só somas por período, sem identificar ninguém.
// Conta só no endereço oficial, fora dos aparelhos logados na Área da equipe e sem robôs.
function contarAcesso(tipo) {
  try {
    if (!configurado || !/^(www\.)?bkservicoss\.com\.br$/.test(location.hostname) || localStorage.getItem('bk-equipe-sessao')
      || navigator.webdriver || /bot|crawl|spider|lighthouse|headless|preview/i.test(navigator.userAgent)) return;
    const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }), ultima = localStorage.getItem('bk_visita');
    if (tipo === 'visita') { if (sessionStorage.getItem('bk_visita')) return; sessionStorage.setItem('bk_visita', '1'); localStorage.setItem('bk_visita', hoje); }
    fetch(`${SUPABASE_URL}/rest/v1/rpc/site_contar`, { method: 'POST', keepalive: true,
      headers: { apikey: SUPABASE_CHAVE_PUBLICA, 'Content-Type': 'application/json', 'Content-Profile': AREA },
      body: JSON.stringify({ p_site: 'bk', p_tipo: tipo, p_ultima: /^\d{4}-\d\d-\d\d$/.test(ultima || '') ? ultima : null }) }).catch(() => {});
  } catch { /* sem armazenamento no navegador: não conta */ }
}
contarAcesso('visita');
document.addEventListener('click', (e) => { if (e.target.closest('a[href*="wa.me/"], [data-zap]')) contarAcesso('contato'); });
