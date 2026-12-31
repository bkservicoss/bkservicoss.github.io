// FuncIonArios · O Escritório Virtual da BK Serviços
// Motor reutilizável, sem banco e sem dependências: recebe salas e pessoas e desenha um prédio em pixel art.
// Quem tem tarefa fica à mesa (digitando quando está trabalhando), quem está livre anda pela sala, e um balão
// avisa quando há algo para aprovar (!) ou alguém precisa de ajuda (?). Tudo que é da marca entra pelos
// parâmetros, para o mesmo arquivo servir a outros clientes. Desenho original (nada copiado de jogos).
//
//   const api = montarEscritorio(el, { titulo: 'Func*I*on*A*rios', subtitulo: '...', salas, pessoas, aoClicar });
//   api.atualizar(pessoas); api.destruir();
//
// sala:   { id, nome, parede?: '#hex', decor?: 'quadro'|'grafico'|'mural'|'noar'|'codigo'|'check', entrada?: bool }
// pessoa: { id, nome, cargo, sala, roupa: '#hex', estado: 'trabalhando'|'ocupado'|'livre',
//           balao?: 'aprovar'|'ajuda'|null, fila?: n, descricao?: texto, visual?: { cabelo, pele, corCabelo, oculos } }

const SLOT = 46, LINHA = 66, PAD = 10, CHAO = 40;
const PELES = ['#F1C9A5', '#E3B08A', '#C98E62', '#9E6942', '#6F462A'];
const CABELOS = ['#2A1C14', '#4A2E1E', '#7A4A26', '#B07A3A', '#151515', '#8C857C'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const calmo = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Clareia (f > 0) ou escurece (f < 0) uma cor #rrggbb. */
export function tom(hex, f) {
  const n = parseInt(String(hex).replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)));
  return '#' + c.map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

const ESTILO = `
.fx-predio{display:flex;flex-direction:column;background:#1A1A1A;border:4px solid #1A1A1A;border-radius:8px 8px 4px 4px;overflow:visible}
.fx-telhado{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 14px;padding:12px 12px 10px;color:#F5F1EB}
.fx-telhado h2{margin:0;font:italic 800 clamp(24px,4.4vw,34px)/1 Montserrat,system-ui,sans-serif;color:#fff;letter-spacing:.01em}
.fx-telhado h2 b{color:#E47800;font-weight:800}
.fx-telhado p{margin:0;font:600 13px/1.3 Inter,system-ui,sans-serif;color:#F0A83C;letter-spacing:.03em}
.fx-placa{display:flex;align-items:center;gap:8px;min-height:24px;padding:3px 10px;color:#F5F1EB;font:700 11px/1.2 Inter,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase}
.fx-placa::before{content:"";width:8px;height:8px;background:#E47800;flex:0 0 auto}
.fx-placa small{margin-left:auto;font-weight:600;letter-spacing:.02em;text-transform:none;color:#C9C2B8}
.fx-sala{position:relative;line-height:0;overflow:visible}
.fx-sala canvas{display:block;image-rendering:pixelated;image-rendering:crisp-edges}
.fx-pessoa{position:absolute;padding:0;margin:0;border:0;background:transparent;cursor:pointer;border-radius:4px;z-index:2}
.fx-pessoa:hover,.fx-pessoa:focus-visible{background:rgba(228,120,0,.12);outline:2px solid #E47800;outline-offset:1px;z-index:4}
.fx-pessoa::after{content:attr(data-nome);position:absolute;left:50%;bottom:calc(100% + 4px);transform:translateX(-50%);white-space:nowrap;background:#1A1A1A;color:#fff;font:600 12px/1 Inter,system-ui,sans-serif;padding:5px 7px;border-radius:4px;opacity:0;pointer-events:none;transition:opacity .15s}
.fx-pessoa:hover::after,.fx-pessoa:focus-visible::after{opacity:1}
.fx-calcada{height:14px;background:repeating-linear-gradient(90deg,#9A938A 0 30px,#857E75 30px 32px);border-top:3px solid #5E5850}
.fx-legenda{display:flex;flex-wrap:wrap;gap:8px 18px;margin:10px 2px 0;font:500 13px/1.3 Inter,system-ui,sans-serif;color:#5E5850}
.fx-legenda span{display:inline-flex;align-items:center;gap:6px}
.fx-legenda i{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:4px;font:800 12px/1 Inter,system-ui,sans-serif;font-style:normal;color:#fff}
@media (prefers-reduced-motion: reduce){.fx-pessoa::after{transition:none}}`;

function injetarEstilo() {
  if (typeof document === 'undefined' || document.getElementById('fx-estilo')) return;
  const s = document.createElement('style');
  s.id = 'fx-estilo';
  s.textContent = ESTILO;
  document.head.appendChild(s);
}

/** Legenda dos estados, para mostrar abaixo do prédio. */
export function legendaEscritorio() {
  return `<div class="fx-legenda" aria-hidden="true">
    <span><i style="background:#E47800">⌨</i>À mesa e digitando: trabalhando agora</span>
    <span><i style="background:#5E5850">▤</i>À mesa com papéis: tarefas na fila</span>
    <span><i style="background:#fff;color:#E47800;box-shadow:inset 0 0 0 2px #1A1A1A">!</i>Pronto para você aprovar</span>
    <span><i style="background:#fff;color:#C0392B;box-shadow:inset 0 0 0 2px #1A1A1A">?</i>Precisa de ajuda</span>
    <span><i style="background:#2F6B45">↔</i>Andando pela sala: livre</span>
  </div>`;
}

export function montarEscritorio(el, { titulo = '', subtitulo = '', salas = [], pessoas = [], aoClicar = () => {} } = {}) {
  injetarEstilo();
  let lista = pessoas.slice();
  let andares = [];
  const andantes = new Map();
  let quadro = 0, vivo = true, larguraAnt = 0;
  const parado = calmo();

  const raiz = document.createElement('div');
  raiz.className = 'fx-predio';
  el.innerHTML = '';
  el.appendChild(raiz);

  function montar() {
    const W = Math.max(280, el.clientWidth - 8);
    larguraAnt = el.clientWidth;
    const s = W >= 720 ? 3 : 2;
    const w = Math.floor(W / s);
    const tituloHtml = esc(titulo).replace(/\*(.+?)\*/g, '<b>$1</b>');
    raiz.innerHTML = (titulo || subtitulo) ? `<div class="fx-telhado">${titulo ? `<h2>${tituloHtml}</h2>` : ''}${subtitulo ? `<p>${esc(subtitulo)}</p>` : ''}</div>` : '';
    andares = [];
    for (const sala of salas) {
      const gente = lista.filter((p) => p.sala === sala.id);
      if (!gente.length) continue;
      const cols = Math.max(1, Math.min(gente.length, Math.floor((w - 2 * PAD) / SLOT)));
      const linhas = Math.ceil(gente.length / cols);
      const h = linhas * LINHA;
      const bloco = document.createElement('div');
      const ocupados = gente.filter((p) => p.estado !== 'livre').length;
      bloco.innerHTML = `<div class="fx-placa">${esc(sala.nome)}<small>${ocupados} à mesa · ${gente.length - ocupados} livre${gente.length - ocupados === 1 ? '' : 's'}</small></div><div class="fx-sala"><canvas width="${w}" height="${h}" style="width:${w * s}px;height:${h * s}px" aria-hidden="true"></canvas></div>`;
      raiz.appendChild(bloco);
      const salaEl = bloco.querySelector('.fx-sala');
      const ctx = bloco.querySelector('canvas').getContext('2d');
      const lugares = gente.map((p, k) => {
        const linha = Math.floor(k / cols), col = k % cols;
        const naLinha = Math.min(cols, gente.length - linha * cols);
        const x0 = Math.floor((w - naLinha * SLOT) / 2);
        const cx = x0 + col * SLOT + SLOT / 2;
        const oy = linha * LINHA;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'fx-pessoa';
        b.dataset.nome = p.nome;
        b.setAttribute('aria-label', `${p.nome}, ${p.cargo || ''}: ${p.descricao || (p.estado === 'livre' ? 'livre' : 'com tarefas')}`);
        b.onclick = () => aoClicar(p);
        salaEl.appendChild(b);
        if (p.estado === 'livre') {
          const a = andantes.get(p.id) || { x: cx, alvo: cx, espera: (hash(p.id) % 30) / 10, dir: 0 };
          a.x = Math.max(PAD, Math.min(w - PAD, a.x));
          andantes.set(p.id, a);
        } else andantes.delete(p.id);
        return { p, cx, oy, b, k };
      });
      andares.push({ sala, w, h, s, ctx, lugares, linhas });
    }
    const cal = document.createElement('div');
    cal.className = 'fx-calcada';
    raiz.appendChild(cal);
    desenhar(performance.now(), 0);
  }

  // ---------- desenho ----------
  function desenhar(t, dt) {
    const hora = new Date().getHours();
    for (const a of andares) {
      const { ctx, w, h, sala, lugares, s } = a;
      const r = (x, y, ww, hh, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), ww, hh); };
      ctx.clearRect(0, 0, w, h);
      const alguemTrabalha = lugares.some((l) => l.p.estado === 'trabalhando');
      for (let linha = 0; linha < a.linhas; linha++) sala_(r, linha * LINHA, w, sala, hora, t, alguemTrabalha, linha === a.linhas - 1);
      // mesas e quem está sentado
      for (const l of lugares) {
        const { p, cx, oy } = l;
        quadroParede(r, cx, oy, l.k % 2 === 0 ? 'janela' : (sala.decor || 'quadro'), hora, t, alguemTrabalha);
        const sentado = p.estado !== 'livre';
        r(cx - 7, oy + 29, 14, 15, '#33373D'); r(cx - 6, oy + 30, 12, 2, '#4A4F57');
        if (sentado) pessoa(r, p, cx, oy + 25, t, { sentado: true, digitando: p.estado === 'trabalhando' && !parado });
        mesa(r, p, cx, oy, t, sentado);
        if (sentado && p.balao) balao(r, cx, oy + 25, p.balao, t);
        posicionar(l.b, cx - 8, oy + (p.balao && sentado ? 12 : 22), 16, sentado ? 24 : 24, s);
      }
      // quem está livre anda pela sala (desenhado por cima das mesas)
      const livres = lugares.filter((l) => l.p.estado === 'livre');
      for (const l of livres) {
        const st = andantes.get(l.p.id);
        if (!parado && dt) andar(st, dt, w);
        const x = parado ? l.cx : st.x;
        const pe = l.oy + 62;
        pessoa(r, l.p, x, pe - 22, t, { sentado: false, passo: !parado && st.espera <= 0, dir: st.dir });
        if (l.p.balao) balao(r, x, pe - 22, l.p.balao, t);
        posicionar(l.b, x - 7, pe - 24, 14, 25, s);
      }
    }
  }

  function posicionar(b, x, y, ww, hh, s) {
    const lw = Math.max(ww * s, 44), lh = Math.max(hh * s, 44);
    const st = `left:${Math.round(x * s - (lw - ww * s) / 2)}px;top:${Math.round(y * s - (lh - hh * s))}px;width:${lw}px;height:${lh}px`;
    if (b._st !== st) { b.style.cssText = st; b._st = st; }
  }

  function andar(st, dt, w) {
    if (st.espera > 0) { st.espera -= dt; st.dir = 0; return; }
    const d = st.alvo - st.x;
    if (Math.abs(d) < 0.6) {
      st.espera = 1.2 + Math.random() * 3.8;
      st.alvo = Math.random() < 0.2 ? PAD - 6 + Math.random() * 6 : PAD + Math.random() * (w - 2 * PAD);
      return;
    }
    st.dir = Math.sign(d);
    st.x += st.dir * Math.min(Math.abs(d), 16 * dt);
  }

  function sala_(r, oy, w, sala, hora, t, ligado, ultimaLinha) {
    const parede = sala.parede || '#F5F1EB';
    r(0, oy, w, CHAO, parede);
    r(0, oy, w, 2, tom(parede, -0.12));
    for (let x = 6; x < w; x += 12) r(x, oy + 3, 1, CHAO - 7, tom(parede, -0.04));
    r(0, oy + CHAO - 3, w, 3, tom(parede, -0.35));
    r(0, oy + CHAO - 3, w, 1, tom(parede, -0.22));
    // piso de tábuas
    r(0, oy + CHAO, w, LINHA - CHAO, '#D9B98C');
    for (let y = oy + CHAO + 4, i = 0; y < oy + LINHA; y += 5, i++) {
      r(0, y, w, 1, '#C7A577');
      for (let x = (i % 2) * 14; x < w; x += 28) r(x, y - 4, 1, 4, '#C9A879');
    }
    // bebedouro à esquerda
    r(4, oy + 22, 8, 9, '#9FD3F0'); r(5, oy + 23, 2, 6, '#CDEBFA'); r(3, oy + 31, 10, 2, '#E8E4DE');
    r(4, oy + 33, 8, 13, '#E8E4DE'); r(4, oy + 33, 1, 13, '#CFC9C0'); r(10, oy + 36, 1, 2, '#4A90C2');
    // planta ou porta à direita
    if (sala.entrada && ultimaLinha) {
      r(w - 15, oy + 10, 12, 30, '#5E4027'); r(w - 14, oy + 11, 10, 29, '#8A5A2E');
      r(w - 13, oy + 13, 8, 10, '#A9D6EE'); r(w - 6, oy + 26, 1, 2, '#F0A83C');
    } else {
      const fol = ligado && !parado ? Math.round(Math.sin(t / 900)) : 0;
      r(w - 13, oy + 34, 8, 8, '#A85400'); r(w - 13, oy + 34, 8, 1, '#C26A12');
      r(w - 12 + fol, oy + 24, 6, 10, '#2F6B45'); r(w - 15, oy + 27, 4, 5, '#3B8256'); r(w - 7, oy + 26, 4, 6, '#3B8256'); r(w - 10 + fol, oy + 21, 2, 4, '#4E9A68');
    }
  }

  function quadroParede(r, cx, oy, tipo, hora, t, ligado) {
    const x = cx - 8, y = oy + 5;
    if (tipo === 'janela') {
      const noite = hora < 6 || hora >= 19, tarde = hora >= 17 && hora < 19;
      r(x - 1, y - 1, 18, 16, '#F5F1EB'); r(x - 1, y + 15, 18, 2, '#CFC9C0');
      r(x, y, 16, 15, noite ? '#1E2A44' : tarde ? '#F0A83C' : '#8FCBEC');
      r(x, y + 8, 16, 7, noite ? '#2C3C60' : tarde ? '#F6D29A' : '#CDEBFA');
      if (noite) { r(x + 3, y + 2, 1, 1, '#F5F1EB'); r(x + 11, y + 4, 1, 1, '#F5F1EB'); r(x + 12, y + 1, 2, 2, '#F0E6C8'); }
      else { r(x + 2, y + 9, 5, 2, '#fff'); r(x + 9, y + 4, 4, 1, '#fff'); }
      r(x + 7, y, 2, 15, '#F5F1EB'); r(x, y + 7, 16, 1, '#F5F1EB');
      return;
    }
    if (tipo === 'grafico') {
      r(x - 1, y, 18, 14, '#5E5850'); r(x, y + 1, 16, 12, '#fff');
      [[2, 4], [5, 6], [8, 5], [11, 9]].forEach(([dx, hh], i) => r(x + dx, y + 12 - hh, 2, hh, i === 3 ? '#E47800' : '#2F6B45'));
    } else if (tipo === 'mural') {
      r(x - 1, y, 18, 14, '#7E5634'); r(x, y + 1, 16, 12, '#C9A06A');
      [[1, 2, '#F0A83C'], [7, 1, '#9FD3F0'], [11, 5, '#F5F1EB'], [3, 8, '#E9A3B0'], [9, 8, '#BFE3C4']].forEach(([dx, dy, c]) => { r(x + dx, y + 1 + dy, 4, 4, c); r(x + dx + 1, y + 1 + dy, 1, 1, '#A33A2B'); });
    } else if (tipo === 'noar') {
      const aceso = ligado && (parado || Math.floor(t / 700) % 2 === 0);
      r(x, y + 3, 16, 8, '#3A1010'); r(x + 1, y + 4, 14, 6, aceso ? '#E5372A' : '#6E1D18');
      if (aceso) for (let i = 0; i < 5; i++) r(x + 2 + i * 3, y + 6, 2, 2, '#FFE3DC');
    } else if (tipo === 'codigo') {
      r(x - 1, y, 18, 14, '#33373D'); r(x, y + 1, 16, 12, '#1A1D22');
      [[1, 6, '#F0A83C'], [3, 8, '#9FD3F0'], [3, 5, '#BFE3C4'], [1, 9, '#C9C2B8'], [3, 4, '#F0A83C']].forEach(([dx, ww, c], i) => r(x + dx, y + 2 + i * 2, ww, 1, c));
      if (!parado && Math.floor(t / 500) % 2) r(x + 8, y + 10, 2, 1, '#fff');
    } else if (tipo === 'check') {
      r(x - 1, y, 18, 14, '#5E5850'); r(x, y + 1, 16, 12, '#fff');
      for (let i = 0; i < 3; i++) { r(x + 2, y + 3 + i * 3, 2, 2, '#2F6B45'); r(x + 6, y + 4 + i * 3, 8, 1, '#C9C2B8'); }
    } else {
      r(x - 1, y, 18, 14, '#B09060'); r(x, y + 1, 16, 12, '#F5F1EB');
      r(x + 2, y + 8, 12, 4, '#F0A83C'); r(x + 5, y + 4, 6, 4, '#E47800'); r(x + 11, y + 3, 2, 2, '#A85400');
    }
  }

  function mesa(r, p, cx, oy, t, sentado) {
    const topo = oy + 44;
    // monitor (visto de lado) à direita
    const ligado = p.estado === 'trabalhando';
    r(cx + 6, topo - 11, 9, 9, '#555A62'); r(cx + 6, topo - 11, 9, 1, '#6B7078');
    const brilho = ligado ? (!parado && Math.floor(t / 180) % 5 === 0 ? '#CDEBFA' : '#8FCBEC') : sentado ? '#3E4A57' : '#2A2E33';
    r(cx + 5, topo - 10, 1, 7, brilho);
    r(cx + 9, topo - 2, 3, 2, '#555A62');
    // tampo, frente e pés
    r(cx - 18, topo, 36, 2, '#D2A673'); r(cx - 18, topo + 2, 36, 1, '#B8874F');
    r(cx - 17, topo + 3, 34, 11, '#A47548'); r(cx - 17, topo + 3, 34, 1, '#8E6238');
    r(cx - 2, topo + 6, 4, 1, '#7E5634');
    r(cx - 17, topo + 14, 2, 3, '#5E4027'); r(cx + 15, topo + 14, 2, 3, '#5E4027');
    r(cx - 17, topo + 17, 34, 1, 'rgba(0,0,0,.12)');
    // teclado e caneca
    r(cx - 6, topo - 1, 10, 1, sentado ? '#3A3D42' : '#55585E');
    r(cx + 15, topo - 3, 2, 3, '#F5F1EB'); r(cx + 17, topo - 2, 1, 1, '#F5F1EB');
    // papéis da fila
    const pilha = Math.min(4, p.fila || 0);
    for (let i = 0; i < pilha; i++) { r(cx - 16, topo - 2 - i * 2, 7, 2, i % 2 ? '#ECE7DF' : '#fff'); r(cx - 15, topo - 1 - i * 2, 4, 1, '#C9C2B8'); }
    // mãos no teclado
    if (sentado && ligado) {
      const pele = corPele(p), f = parado ? 0 : Math.floor(t / 130) % 2;
      r(cx - 5 + f, topo - 2, 2, 2, pele); r(cx + 1 - f, topo - 2, 2, 2, pele);
    }
  }

  function corPele(p) { return p.visual?.pele || PELES[hash(p.id + 'p') % PELES.length]; }

  function pessoa(r, p, cx, y, t, { sentado, digitando, passo, dir = 0 }) {
    const pele = corPele(p);
    const cab = p.visual?.corCabelo || CABELOS[hash(p.id + 'c') % CABELOS.length];
    const estilo = p.visual?.cabelo || ['curto', 'raspado', 'longo', 'coque'][hash(p.id + 's') % 4];
    const roupa = p.roupa || '#5E5850', sombra = tom(roupa, -0.28);
    const hx = Math.round(cx) - 4, ox = dir;
    const pisca = !parado && (t + hash(p.id) % 4000) % 4200 < 130;
    const bob = sentado && !digitando && !parado && p.estado === 'ocupado' ? (Math.floor((t + hash(p.id)) / 1400) % 2) : 0;
    const yy = y + bob;
    // cabelo comprido atrás dos ombros
    if (estilo === 'longo') r(hx - 1, yy + 1, 10, 11, cab);
    // cabeça
    r(hx, yy, 8, 8, pele);
    r(hx, yy + 7, 8, 1, tom(pele, -0.12));
    if (estilo !== 'raspado') { r(hx, yy - 1, 8, 3, cab); r(hx, yy + 2, 1, estilo === 'longo' ? 6 : 2, cab); r(hx + 7, yy + 2, 1, estilo === 'longo' ? 6 : 2, cab); }
    else r(hx, yy - 1, 8, 2, cab);
    if (estilo === 'curto') r(hx + 1, yy + 2, 3, 1, cab);
    if (estilo === 'coque') r(hx + 2, yy - 3, 4, 2, cab);
    // olhos, óculos e boca
    const oc = '#2B211A';
    if (p.visual?.oculos) { r(hx + 1, yy + 4, 6, 1, '#3A3A3A'); }
    if (!pisca) { r(hx + 2 + ox, yy + 4, 1, 1, oc); r(hx + 5 + ox, yy + 4, 1, 1, oc); }
    r(hx + 3 + ox, yy + 6, 2, 1, tom(pele, -0.3));
    // tronco
    const tx = hx - 1, ty = yy + 8;
    r(tx, ty, 10, sentado ? 12 : 8, roupa);
    r(tx + 8, ty, 2, sentado ? 12 : 8, sombra);
    r(tx + 4, ty, 2, 1, '#F5F1EB');
    if (estilo === 'longo') { r(tx, ty, 2, 3, cab); r(tx + 8, ty, 2, 3, cab); }
    if (sentado) {
      if (!digitando) { r(tx - 1, ty + 1, 1, 8, roupa); r(tx + 10, ty + 1, 1, 8, sombra); r(tx - 1, ty + 9, 1, 2, pele); r(tx + 10, ty + 9, 1, 2, pele); }
      else { r(tx - 1, ty + 1, 1, 5, roupa); r(tx + 10, ty + 1, 1, 5, sombra); }
      return;
    }
    // em pé: braços balançando, pernas e sapatos
    const fase = passo ? Math.floor(t / 160) % 2 : 0;
    r(tx - 1, ty + 1 + fase, 1, 6, roupa); r(tx - 1, ty + 7 + fase, 1, 1, pele);
    r(tx + 10, ty + 2 - fase, 1, 6, sombra); r(tx + 10, ty + 8 - fase, 1, 1, pele);
    const calca = '#2E3440', py = ty + 8;
    r(tx + 1, py, 3, fase ? 4 : 5, calca); r(tx + 6, py, 3, fase ? 5 : 4, calca);
    r(tx + 1, py + (fase ? 4 : 5), 3, 1, '#151515'); r(tx + 6, py + (fase ? 5 : 4), 3, 1, '#151515');
  }

  function balao(r, cx, ytopo, tipo, t) {
    const dy = parado ? 0 : Math.round(Math.sin(t / 260));
    const x = Math.round(cx) + 3, y = ytopo - 13 + dy;
    r(x, y, 10, 9, '#1A1A1A'); r(x + 1, y + 1, 8, 7, '#fff');
    r(x + 1, y + 9, 2, 1, '#1A1A1A'); r(x + 1, y + 8, 2, 1, '#fff');
    const c = tipo === 'ajuda' ? '#C0392B' : '#E47800';
    if (tipo === 'ajuda') { r(x + 3, y + 2, 4, 1, c); r(x + 6, y + 3, 1, 1, c); r(x + 5, y + 4, 1, 1, c); r(x + 4, y + 5, 1, 1, c); r(x + 4, y + 7, 1, 1, c); }
    else { r(x + 4, y + 2, 2, 4, c); r(x + 4, y + 7, 2, 1, c); }
  }

  // ---------- laço ----------
  function laco(t) {
    if (!vivo) return;
    if (!el.isConnected) { destruir(); return; }
    if (el.clientWidth && el.clientWidth !== larguraAnt) montar();
    if (!document.hidden && t - quadro > 50) { desenhar(t, quadro ? Math.min(0.2, (t - quadro) / 1000) : 0); quadro = t; }
    requestAnimationFrame(laco);
  }

  function destruir() { vivo = false; }

  montar();
  if (parado) {
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (vivo && el.clientWidth !== larguraAnt) montar(); }) : null;
    ro?.observe(el);
  } else requestAnimationFrame(laco);

  return {
    atualizar(novas) {
      const mudouLugar = novas.length !== lista.length || novas.some((p) => { const v = lista.find((x) => x.id === p.id); return !v || v.sala !== p.sala || v.estado !== p.estado; });
      lista = novas.slice();
      if (mudouLugar) montar();
      else for (const a of andares) for (const l of a.lugares) { const p = lista.find((x) => x.id === l.p.id); if (p) { l.p = p; l.b.setAttribute('aria-label', `${p.nome}, ${p.cargo || ''}: ${p.descricao || ''}`); l.b.onclick = () => aoClicar(p); } }
      if (parado) desenhar(performance.now(), 0);
    },
    destruir,
  };
}
