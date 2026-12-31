// Tarefas da Empresa de IA em versão visual: fluxo com contadores, gráfico por andar, quadro de cartões,
// linha do tempo, resultado em slides (tabelas viram cartões, mensagens viram balões com botão de copiar)
// e o texto completo sempre disponível em "Ler tudo". Feito para bater o olho e entender, sem ler tudo.
import { esc } from '../nucleo.js';

/** Markdown simples e seguro: tudo é escapado antes; links só http(s). */
export function md(texto) {
  const linhas = esc(texto || '').split('\n');
  let html = '', lista = null;
  const fecha = () => { if (lista) { html += `</${lista}>`; lista = null; } };
  for (const l of linhas) {
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { fecha(); const n = Math.min(m[1].length + 2, 5); html += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if ((m = l.match(/^\s*[-*]\s+(?:\[( |x)\]\s+)?(.*)/))) { if (lista !== 'ul') { fecha(); html += '<ul>'; lista = 'ul'; } html += `<li>${m[1] ? (m[1] === 'x' ? '☑ ' : '☐ ') : ''}${inline(m[2])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista !== 'ol') { fecha(); html += '<ol>'; lista = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
    else if (/^\s*\|.*\|\s*$/.test(l)) { fecha(); if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue; html += `<div class="ia-linha-tab">${l.trim().slice(1, -1).split('|').map((c) => `<span>${inline(c.trim())}</span>`).join('')}</div>`; }
    else if ((m = l.match(/^&gt;\s?(.*)/))) { fecha(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
    else if (!l.trim()) { fecha(); }
    else { fecha(); html += `<p>${inline(l)}</p>`; }
  }
  fecha();
  return html;
}

/** Negrito, código e links em texto já escapado. */
function inline(t) {
  return t
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}
const ie = (t) => inline(esc(t));
const limpo = (t) => String(t || '').replace(/\*\*|`/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

// ---------- ícones por assunto ----------
const ICONES = [
  [/stor(y|ies)|reels?|feed|post|carrossel|instagram/i, '📱'], [/whats|mensagem|grupo|1x1|individual|dm\b/i, '💬'],
  [/hor[áa]rio|quando|agenda|cronograma|prazo/i, '🕒'], [/revis|checagem|confer/i, '✅'], [/pend[êe]ncia|aten[çc][ãa]o|risco|cuidado/i, '⚠️'],
  [/proposta|or[çc]amento|pre[çc]o|valor|plano/i, '📄'], [/roteiro|v[íi]deo|cena|locu[çc]/i, '🎬'], [/site|p[áa]gina|landing|layout/i, '🌐'],
  [/dossi[êe]|pesquisa|busca|prospec|empresa/i, '🔎'], [/arte|design|visual|cores|canva/i, '🎨'], [/legenda|texto|copy|t[íi]tulo/i, '✍️'],
  [/pr[óo]ximo|passo|a[çc][ãa]o/i, '➡️'], [/n[úu]mero|m[ée]trica|resultado|dados|gr[áa]fico/i, '📊'], [/concorr|raio/i, '🧭'],
  [/fonte|refer[êe]ncia|link/i, '🔗'], [/abordagem|roteiro de conversa|obje[çc]/i, '🗣️'], [/resumo|vis[ãa]o geral/i, '🧾'],
];
export const icone = (t) => (ICONES.find(([r]) => r.test(t)) || [0, '✦'])[1];

const TIPOS = [[/^conte[úu]do/i, '🖼️'], [/^prospec/i, '🔎'], [/^relato/i, '🗣️'], [/^raio/i, '🧭'], [/^proposta|^or[çc]amento/i, '📄'], [/^roteiro|^v[íi]deo/i, '🎬'], [/^site/i, '🌐']];
/** "Conteúdo · Qui 31/12 · Stories · Tema" vira { tema, chips }. */
export function partesDoTitulo(titulo) {
  const p = String(titulo || '').split(/\s+·\s+/).map((s) => s.trim()).filter(Boolean);
  if (p.length < 2) return { tema: titulo || '', chips: [] };
  const tema = p.pop();
  const chips = p.map((c, i) => [i === 0 ? ((TIPOS.find(([r]) => r.test(c)) || [0, '📌'])[1]) : /\d{2}\/\d{2}/.test(c) ? '🗓️' : '🏷️', c]);
  return { tema, chips };
}

export function relativo(d) {
  if (!d) return '';
  const min = Math.round((Date.now() - new Date(d)) / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const dias = Math.round(h / 24);
  return dias === 1 ? 'ontem' : `há ${dias} dias`;
}

// ---------- painel da lista ----------
const PASSOS = [
  ['na_fila', '📥', 'Na fila', 'esperando a rotina de hora em hora'],
  ['em_andamento', '⚙️', 'Trabalhando', 'alguém está fazendo agora'],
  ['pronta', '👀', 'Para você aprovar', 'pronto, falta o seu OK'],
  ['aprovada', '✅', 'Aprovadas', 'concluídas nos últimos 30 dias'],
];

/** Fluxo das tarefas com contadores; cada etapa filtra a lista. */
export function fluxoHtml(cont, filtro) {
  const passo = ([k, ic, nome, dica], i) => `${i ? '<span class="tv-seta" aria-hidden="true">→</span>' : ''}
    <button type="button" class="tv-passo ${k === filtro ? 'ativo' : ''} ${k === 'pronta' && cont.pronta ? 'chama' : ''}" data-filtro="${k}" aria-pressed="${k === filtro}">
      <span class="tv-passo-ic" aria-hidden="true">${ic}</span><strong>${cont[k] || 0}</strong><span>${nome}</span><small>${dica}</small>
    </button>`;
  const chip = (k, ic, nome, n) => `<button type="button" class="tv-chip-filtro ${k === filtro ? 'ativo' : ''}" data-filtro="${k}" aria-pressed="${k === filtro}">${ic} ${nome}${n != null ? ` <b>${n}</b>` : ''}</button>`;
  return `<div class="tv-fluxo" role="group" aria-label="Etapas das tarefas">${PASSOS.map(passo).join('')}</div>
    <div class="tv-filtros">${chip('abertas', '📋', 'Tudo em aberto', (cont.na_fila || 0) + (cont.em_andamento || 0) + (cont.pronta || 0) + (cont.erro || 0))}
      ${chip('erro', '🆘', 'Precisam de ajuda', cont.erro || 0)}${chip('cancelada', '🚫', 'Canceladas', cont.cancelada || 0)}${chip('todas', '🗂️', 'Todas', null)}</div>`;
}

/** Barras empilhadas: tarefas em aberto por andar. */
export function graficoAndares(todas, { func, SETORES, STATUS }) {
  const abertos = ['na_fila', 'em_andamento', 'pronta', 'erro'];
  const linhas = Object.keys(SETORES).map((s) => {
    const doAndar = todas.filter((t) => abertos.includes(t.status) && func(t.funcionario_id).setor === s);
    return [s, abertos.map((st) => [st, doAndar.filter((t) => t.status === st).length]), doAndar.length];
  });
  const max = Math.max(1, ...linhas.map((l) => l[2]));
  return `<figure class="perg tv-grafico" aria-label="Tarefas em aberto por andar">
    <figcaption>📊 Tarefas em aberto por andar</figcaption>
    ${linhas.map(([s, partes, total]) => `<div class="tv-barra-linha"><span class="tv-barra-nome">${esc(SETORES[s])}</span>
      <span class="tv-barra" title="${total} em aberto">${partes.filter(([, n]) => n).map(([st, n]) => `<i style="width:${(n / max) * 100}%;background:${STATUS[st][1]}" title="${STATUS[st][0]}: ${n}"></i>`).join('') || '<em>livre</em>'}</span>
      <b>${total}</b></div>`).join('')}
    <div class="tv-legenda">${abertos.map((st) => `<span><i style="background:${STATUS[st][1]}"></i>${STATUS[st][0]}</span>`).join('')}</div>
  </figure>`;
}

/** Cartão visual de uma tarefa. */
export function cartaoTarefa(t, { func, avatar, STATUS }) {
  const f = func(t.funcionario_id);
  const { tema, chips } = partesDoTitulo(t.titulo);
  return `<button type="button" class="tv-card" data-abrir="${t.id}" style="--c:${esc(f.cor || '#5E5850')}">
    <span class="tv-card-topo">${avatar(f, 30)}<span>${esc(String(f.nome).split(' ')[0])} · ${esc(f.cargo)}</span>${t.prioridade === 'urgente' ? '<b class="tv-urgente">URGENTE</b>' : ''}</span>
    <strong class="tv-card-tema">${esc(tema)}</strong>
    <span class="tv-chips">${chips.map(([ic, c]) => `<span>${ic} ${esc(c)}</span>`).join('')}${t.clientes ? `<span>👤 ${esc(t.clientes.nome)}</span>` : ''}${t.rodada > 1 ? `<span>🔁 ${t.rodada}ª rodada</span>` : ''}</span>
    <span class="tv-card-rodape"><span class="tv-ponto" style="background:${STATUS[t.status]?.[1] || '#5E5850'}"></span>${esc(STATUS[t.status]?.[0] || t.status)} · ${relativo(t.atualizado_em || t.criado_em)}</span>
  </button>`;
}

/** Quadro com uma coluna por etapa (em aberto) ou grade simples (outros filtros). */
export function quadroTarefas(lista, filtro, ctx) {
  if (!lista.length) return '<div class="perg tv-vazio"><span aria-hidden="true">🌤️</span><strong>Nada por aqui.</strong><small>Delegue uma tarefa no botão acima.</small></div>';
  if (filtro !== 'abertas') return `<div class="tv-grade">${lista.map((t) => cartaoTarefa(t, ctx)).join('')}</div>`;
  const cols = [['pronta', '👀', 'Para você aprovar'], ['erro', '🆘', 'Precisam de ajuda'], ['em_andamento', '⚙️', 'Trabalhando'], ['na_fila', '📥', 'Na fila']];
  return `<div class="tv-quadro">${cols.map(([st, ic, nome]) => {
    const itens = lista.filter((t) => t.status === st);
    if (!itens.length && st === 'erro') return '';
    return `<section class="tv-coluna" style="--c:${ctx.STATUS[st][1]}"><h3><span aria-hidden="true">${ic}</span> ${nome} <b>${itens.length}</b></h3>
      ${itens.map((t) => cartaoTarefa(t, ctx)).join('') || '<p class="tv-coluna-vazia">Nada aqui agora.</p>'}</section>`;
  }).join('')}</div>`;
}

// ---------- detalhe da tarefa ----------
/** Linha do tempo: pedido → fila → trabalho → pronta → aprovada. */
export function linhaDoTempo(t) {
  const etapas = [['📝', 'Pedido', t.criado_em], ['📥', 'Na fila', t.criado_em], ['⚙️', 'Trabalho', t.iniciado_em], ['👀', 'Pronta', t.concluido_em], ['✅', 'Aprovada', t.status === 'aprovada' ? t.decidido_em : null]];
  const atual = { na_fila: 1, em_andamento: 2, erro: 2, pronta: 3, aprovada: 4, cancelada: -1 }[t.status] ?? 1;
  const hora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  return `<ol class="tv-tempo ${t.status === 'cancelada' ? 'cancelada' : ''}" aria-label="Andamento da tarefa">${etapas.map(([ic, nome, d], i) => {
    const cls = atual < 0 ? '' : i < atual ? 'feito' : i === atual ? (t.status === 'erro' ? 'erro' : 'agora') : '';
    return `<li class="${cls}"><span class="tv-tempo-ic" aria-hidden="true">${t.status === 'erro' && i === atual ? '🆘' : ic}</span><strong>${t.status === 'erro' && i === atual ? 'Precisa de ajuda' : nome}</strong><small>${i <= atual ? hora(d) : ''}</small></li>`;
  }).join('')}${t.status === 'cancelada' ? '<li class="erro"><span class="tv-tempo-ic">🚫</span><strong>Cancelada</strong><small></small></li>' : ''}</ol>`;
}

/** Separa o resultado em resumo, seções (slides), checklist, pendências e próximo passo. */
export function lerResultado(texto) {
  const linhas = String(texto || '').replace(/\r/g, '').split('\n');
  const checklist = [], extras = [];
  let resumo = [], secoes = [], atual = null;
  for (const l of linhas) {
    let m;
    if ((m = l.match(/^\s*[-*]\s+\[( |x)\]\s+(.*)/i))) { checklist.push([m[1].toLowerCase() === 'x', m[2]]); continue; }
    if ((m = l.match(/^\s*(pend[êe]ncias?|pr[óo]ximo passo(?: sugerido)?|aten[çc][ãa]o)\s*:\s*(.+)/i))) { extras.push([m[1], m[2]]); continue; }
    if (/^\s*pronto para voc[êe] aprovar\s*$/i.test(l)) continue;
    if ((m = l.match(/^#{1,3}\s+(.*)/))) { atual = { titulo: m[1].replace(/^\d+\)\s*/, ''), linhas: [] }; secoes.push(atual); continue; }
    (atual ? atual.linhas : resumo).push(l);
  }
  resumo = resumo.join('\n').trim().replace(/^andar\s+[^→\n]*→\s*diretor\s*:\s*/i, '').trim();
  resumo = resumo.charAt(0).toUpperCase() + resumo.slice(1);
  secoes = secoes.filter((s) => s.linhas.join('').trim());
  if (!secoes.length && resumo.split('\n').length > 6) { secoes = [{ titulo: 'Resultado', linhas: resumo.split('\n') }]; resumo = ''; }
  return { resumo, secoes, checklist, extras };
}

/** Converte as linhas de uma seção em blocos visuais. */
export function blocosVisuais(linhas) {
  let html = '';
  let i = 0;
  const L = linhas;
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    if (/^\s*\|.*\|\s*$/.test(l)) { // tabela → cartões
      const rows = [];
      while (i < L.length && /^\s*\|.*\|\s*$/.test(L[i])) { if (!/^\s*\|[\s:|-]+\|\s*$/.test(L[i])) rows.push(L[i].trim().slice(1, -1).split('|').map((c) => c.trim())); i++; }
      const [cab, ...corpo] = rows;
      html += `<div class="tv-cartoes">${(corpo.length ? corpo : [cab]).map((r) => `<div class="tv-cartao"><strong>${ie(r[0])}</strong>${r.slice(1).map((c, k) => `<p>${corpo.length && cab[k + 1] ? `<small>${ie(cab[k + 1])}</small>` : ''}${ie(c)}</p>`).join('')}</div>`).join('')}</div>`;
      continue;
    }
    if (/^>\s?/.test(l)) { // citação → balão de mensagem com copiar
      const msg = [];
      while (i < L.length && /^>\s?/.test(L[i])) { msg.push(L[i].replace(/^>\s?/, '')); i++; }
      const bruto = limpo(msg.join('\n')).trim();
      html += `<div class="tv-balao"><div class="tv-balao-txt">${msg.map((m) => (m.trim() ? `<p>${ie(m)}</p>` : '')).join('')}</div><button type="button" class="tv-copiar" data-copiar="${esc(bruto)}">📋 Copiar mensagem</button></div>`;
      continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      const itens = [];
      while (i < L.length && /^\s*[-*]\s+/.test(L[i])) { itens.push(L[i].replace(/^\s*[-*]\s+/, '')); i++; }
      html += `<ul class="tv-lista">${itens.map((t) => { const m = t.match(/^\*\*(.+?)\*\*:?\s*(.*)/); return m ? `<li><span class="tv-li-ic" aria-hidden="true">${icone(m[1])}</span><span><strong>${ie(m[1])}</strong>${m[2] ? ` ${ie(m[2])}` : ''}</span></li>` : `<li><span class="tv-li-ic" aria-hidden="true">•</span><span>${ie(t)}</span></li>`; }).join('')}</ul>`;
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(l)) {
      const itens = [];
      while (i < L.length && /^\s*\d+[.)]\s+/.test(L[i])) { itens.push(L[i].replace(/^\s*\d+[.)]\s+/, '')); i++; }
      html += `<ol class="tv-passos">${itens.map((t, k) => `<li><span class="tv-num">${k + 1}</span><span>${ie(t)}</span></li>`).join('')}</ol>`;
      continue;
    }
    let m;
    if ((m = l.match(/^#{4,6}\s+(.*)/))) { html += `<h5 class="tv-sub">${ie(m[1])}</h5>`; i++; continue; }
    if ((m = l.match(/^\*\*(.+?):\*\*\s*(.*)/) || l.match(/^\*\*(.+?)\*\*:\s*(.*)/))) { html += `<div class="tv-destaque"><span aria-hidden="true">${icone(m[1])}</span><p><strong>${ie(m[1])}:</strong> ${ie(m[2])}</p></div>`; i++; continue; }
    html += `<p class="tv-p">${ie(l)}</p>`;
    i++;
  }
  return html;
}

/** Slides do resultado (um por seção). */
export function slidesHtml(secoes) {
  if (!secoes.length) return '';
  const n = secoes.length;
  return `<div class="tv-slides" aria-roledescription="carrossel" aria-label="Resultado em ${n} parte${n > 1 ? 's' : ''}">
    <div class="tv-trilho" tabindex="0">${secoes.map((s, k) => `<section class="tv-slide" aria-roledescription="slide" aria-label="${k + 1} de ${n}: ${esc(limpo(s.titulo))}">
      <header><span class="tv-slide-ic" aria-hidden="true">${icone(s.titulo)}</span><div><small>${k + 1} de ${n}</small><h4>${ie(s.titulo)}</h4></div></header>
      <div class="tv-slide-corpo">${blocosVisuais(s.linhas)}</div></section>`).join('')}</div>
    ${n > 1 ? `<div class="tv-nav"><button type="button" class="btn" data-ir="-1" aria-label="Parte anterior">‹</button>
      <div class="tv-pontos">${secoes.map((s, k) => `<button type="button" data-ponto="${k}" aria-label="Ir para a parte ${k + 1}: ${esc(limpo(s.titulo))}" title="${esc(limpo(s.titulo))}">${icone(s.titulo)}</button>`).join('')}</div>
      <button type="button" class="btn" data-ir="1" aria-label="Próxima parte">›</button></div>` : ''}
  </div>`;
}

/** Liga setas, pontos e botões de copiar dentro de um elemento. */
export function ligarSlides(raiz, copiar) {
  raiz.querySelectorAll('[data-copiar]').forEach((b) => (b.onclick = () => copiar(b.dataset.copiar)));
  const caixa = raiz.querySelector('.tv-slides');
  if (!caixa) return;
  const trilho = caixa.querySelector('.tv-trilho');
  const slides = [...trilho.children];
  const pontos = [...caixa.querySelectorAll('[data-ponto]')];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let atual = 0;
  const altura = () => { trilho.style.height = `${slides[atual].offsetHeight + 4}px`; };
  const marcar = () => { pontos.forEach((p, k) => p.setAttribute('aria-current', String(k === atual))); altura(); };
  if (typeof ResizeObserver === 'function') new ResizeObserver(altura).observe(slides[0]);
  const ir = (k) => { atual = Math.max(0, Math.min(slides.length - 1, k)); trilho.scrollTo({ left: slides[atual].offsetLeft - trilho.offsetLeft, behavior: calmo ? 'auto' : 'smooth' }); marcar(); };
  caixa.querySelectorAll('[data-ir]').forEach((b) => (b.onclick = () => ir(atual + Number(b.dataset.ir))));
  pontos.forEach((p) => (p.onclick = () => ir(Number(p.dataset.ponto))));
  trilho.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); ir(atual + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); ir(atual - 1); } });
  let espera;
  trilho.addEventListener('scroll', () => { clearTimeout(espera); espera = setTimeout(() => { atual = Math.round(trilho.scrollLeft / Math.max(1, trilho.clientWidth)); marcar(); }, 80); });
  marcar();
}

/** Cartão-resumo: frase principal e números da entrega. */
export function resumoHtml({ resumo, secoes, checklist, extras }, links) {
  const pend = extras.filter(([k]) => /pend/i.test(k));
  const prox = extras.filter(([k]) => /pr[óo]x/i.test(k));
  const aten = extras.filter(([k]) => /aten/i.test(k));
  const nums = [[secoes.length, 'parte', 'partes', '🧩'], [links.length, 'link', 'links', '🔗'], [checklist.length, 'item para aprovar', 'itens para aprovar', '☑️'], [pend.length, 'pendência', 'pendências', '⚠️']].filter(([n]) => n);
  return `${resumo ? `<div class="tv-resumo"><span class="tv-resumo-ic" aria-hidden="true">💡</span><div>${resumo.split(/\n+/).slice(0, 3).map((p) => `<p>${ie(p)}</p>`).join('')}</div></div>` : ''}
    ${nums.length ? `<div class="tv-numeros">${nums.map(([n, um, varios, ic]) => `<span><b>${ic} ${n}</b>${n === 1 ? um : varios}</span>`).join('')}</div>` : ''}
    ${[...aten, ...pend].map(([k, v]) => `<div class="tv-alerta"><span aria-hidden="true">⚠️</span><p><strong>${esc(k)}:</strong> ${ie(v)}</p></div>`).join('')}
    ${prox.map(([, v]) => `<div class="tv-proximo"><span aria-hidden="true">➡️</span><p><strong>Próximo passo:</strong> ${ie(v)}</p></div>`).join('')}`;
}

export function checklistHtml(checklist) {
  if (!checklist.length) return '';
  return `<div class="tv-check"><strong>☑️ O que você está aprovando</strong><ul>${checklist.map(([ok, t]) => `<li class="${ok ? 'ok' : ''}"><span aria-hidden="true">${ok ? '✔' : '○'}</span>${ie(t)}</li>`).join('')}</ul></div>`;
}

const SITES_LINK = [[/canva\./i, '🎨', 'Canva'], [/docs\.google/i, '📄', 'Google Docs'], [/claude\.ai\/(artifact|code\/artifact)/i, '📘', 'Documento'], [/wa\.me|whatsapp/i, '💬', 'WhatsApp'], [/instagram/i, '📸', 'Instagram'], [/youtu/i, '▶️', 'YouTube'], [/drive\.google/i, '🗂️', 'Drive']];
export function linksHtml(links) {
  if (!links.length) return '';
  return `<div class="tv-links">${links.map((l) => {
    const [, ic, nome] = SITES_LINK.find(([r]) => r.test(l.url)) || [0, '🔗', (() => { try { return new URL(l.url).hostname.replace(/^www\./, ''); } catch { return 'Link'; } })()];
    return `<a class="tv-link" href="${esc(l.url)}" target="_blank" rel="noopener"><span aria-hidden="true">${ic}</span><span><strong>${esc(l.titulo || 'Abrir')}</strong><small>${esc(nome)} ↗</small></span></a>`;
  }).join('')}</div>`;
}

/** Pedido: linhas "Campo: valor" viram quadradinhos; o resto vira parágrafo. */
export function pedidoVisual(texto) {
  const linhas = String(texto || '').split('\n').filter((l) => l.trim());
  const campos = [], resto = [];
  for (const l of linhas) { const m = l.match(/^([^:]{2,32}):\s+(.+)$/); if (m && !/^https?$/i.test(m[1])) campos.push([m[1].trim(), m[2]]); else resto.push(l); }
  return `${campos.length ? `<div class="tv-campos">${campos.map(([k, v]) => `<div><small>${esc(k)}</small><span>${ie(v)}</span></div>`).join('')}</div>` : ''}
    ${resto.length ? `<div class="ia-texto">${md(resto.join('\n'))}</div>` : ''}`;
}

// ---------- como funciona (organograma) ----------
export function organogramaHtml(funcs, SETORES) {
  const andares = Object.keys(SETORES).filter((s) => s !== 'gestao' && s !== 'qualidade');
  const nomes = (s) => funcs.filter((f) => f.setor === s).map((f) => String(f.nome).split(' ')[0]);
  const caixa = (ic, titulo, sub, cls = '') => `<div class="tv-org-caixa ${cls}"><span aria-hidden="true">${ic}</span><strong>${titulo}</strong><small>${sub}</small></div>`;
  const helena = funcs.find((f) => f.setor === 'gestao');
  const vera = funcs.find((f) => f.setor === 'qualidade');
  return `<figure class="perg tv-org" aria-label="Organograma da Empresa de IA">
    <figcaption>🏢 Quem faz o quê</figcaption>
    ${caixa('👤', 'Você', 'Diretor: delega e aprova', 'voce')}
    <span class="tv-org-v" aria-hidden="true"></span>
    ${caixa('🧭', esc(helena ? helena.nome : 'Gestão'), 'Térreo · Gestão: distribui as tarefas', 'gestao')}
    <span class="tv-org-v" aria-hidden="true"></span>
    <div class="tv-org-andares">${andares.map((s) => caixa(({ comercial: '💼', conteudo: '✍️', audiovisual: '🎬', sites: '🌐' })[s] || '🏢', esc(SETORES[s].replace(/^.*·\s*/, '')), esc(nomes(s).join(', ') || '—'))).join('')}</div>
    <span class="tv-org-v" aria-hidden="true"></span>
    ${caixa('✅', esc(vera ? vera.nome : 'Qualidade'), '5º andar · revisa antes de chegar a você', 'qualidade')}
    <span class="tv-org-v" aria-hidden="true"></span>
    ${caixa('👤', 'Você aprova', 'nada sai sem o seu OK', 'voce')}
  </figure>`;
}

export function comoFuncionaHtml() {
  const passos = [['📝', 'Você delega', 'Escolhe quem faz e preenche o pedido.'], ['📥', 'Entra na fila', 'A rotina pega de hora em hora.'], ['⚙️', 'A equipe faz', 'Cada andar faz a sua parte.'], ['👀', 'Volta pra você', 'Fica "Pronta para aprovar".'], ['✅', 'Você decide', 'Aprova, devolve ou cancela.']];
  return `<div class="tv-como">${passos.map(([ic, t, s], k) => `${k ? '<span class="tv-seta" aria-hidden="true">→</span>' : ''}<div class="tv-como-passo"><span class="tv-como-ic" aria-hidden="true">${ic}</span><b>${k + 1}</b><strong>${t}</strong><small>${s}</small></div>`).join('')}</div>`;
}
