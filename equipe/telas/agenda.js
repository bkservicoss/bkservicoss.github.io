// Agenda da semana (Empresa de IA): tudo o que está programado, num calendário visual com cor e ícone por tipo.
// Rotinas automáticas do Claude (horários fixos abaixo, iguais aos das tarefas agendadas) + o que vem do banco:
// posts do Calendário Editorial (com as peças dos andares 2 e 3), retornos da prospecção, tarefas do CRM, contas a vencer, domínios e contratos.
import { sb, esc, reais, hojeISO } from '../nucleo.js';
import { janela } from './comum.js';

// Mesmos horários das tarefas agendadas (America/Sao_Paulo). Dia 0 = segunda.
const ROTINAS = [
  { cat: 'resumo', nome: 'Resumo da manhã', dias: [0, 1, 2, 3, 4, 5], hora: '06:39', desc: 'Chega no seu celular: fila da IA, pedidos do site, prospecção, financeiro e pós-venda.' },
  { cat: 'prospeccao', nome: 'Prospecção da semana', dias: [0, 3], hora: '07:34', desc: 'Gustavo Ramos busca até 15 empresas novas e grava em Vendas → Prospecção.', link: '#/vendas' },
  { cat: 'alerta', nome: 'Alertas de domínios e contratos', dias: [0, 1, 2, 3, 4, 5, 6], hora: '08:41', desc: 'Avisa no celular quando um domínio ou contrato está perto de vencer.' },
  { cat: 'pauta', nome: 'Raio-X da concorrência do mês', diaMes: 2, hora: '10:17', desc: 'Bruno Azevedo estuda concorrentes e referências (só dados públicos) e devolve o ranking das estratégias e os ajustes da pauta.', link: '#/empresa' },
  { cat: 'pauta', nome: 'Pauta de conteúdo da semana seguinte', dias: [3], hora: '14:36', desc: 'Davi Lima monta a pauta e coloca os posts da próxima semana na fila.', link: '#/empresa' },
];
const FILA = { dias: [0, 1, 2, 3, 4, 5], ini: 8, fim: 20, desc: 'De hora em hora, das 8h às 19h, os FuncionArIos trabalham as tarefas da fila. O que fica pronto espera a sua aprovação em Empresa de IA → Tarefas.' };

const CAT = {
  resumo: { nome: 'Resumo da manhã', ic: '☀️', cor: '#E47800' },
  prospeccao: { nome: 'Prospecção', ic: '🎯', cor: '#A85400' },
  alerta: { nome: 'Alertas', ic: '🔔', cor: '#8A5A00' },
  pauta: { nome: 'Pauta de conteúdo', ic: '🗓️', cor: '#23415E' },
  post: { nome: 'Posts e peças', ic: '📣', cor: '#6B4FA0' },
  followup: { nome: 'Follow-ups', ic: '💬', cor: '#2F6B45' },
  tarefa: { nome: 'Tarefas do CRM', ic: '✅', cor: '#4A4540' },
  receber: { nome: 'A receber', ic: '💰', cor: '#2F7A5A' },
  pagar: { nome: 'A pagar', ic: '💸', cor: '#A33A2B' },
  vencimento: { nome: 'Domínios e contratos', ic: '🌐', cor: '#B3261E' },
};
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const DIAS_LONGO = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const H_INI = 6, H_FIM = 21, PX = 46;

let semana = 0;
let ocultas = new Set();
try { ocultas = new Set(JSON.parse(localStorage.getItem('bk-agenda-ocultas') || '[]')); } catch { /* sem armazenamento */ }
let relogio = null;

const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const somar = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const segundaDe = (s) => { const d = new Date(s + 'T12:00:00'); const w = (d.getDay() + 6) % 7; return somar(s, -w); };
const dm = (s) => s.slice(8, 10) + '/' + s.slice(5, 7);
const min = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const seguro = async (p) => { try { const { data, error } = await p; return error ? [] : data || []; } catch { return []; } };

async function carregar(ini, fim) {
  const itens = [];
  // Rotinas
  for (let i = 0; i < 7; i++) {
    const dia = somar(ini, i);
    for (const r of ROTINAS) if (r.diaMes ? Number(dia.slice(8, 10)) === r.diaMes : r.dias.includes(i)) itens.push({ dia, hora: r.hora, cat: r.cat, titulo: r.nome, desc: r.desc, link: r.link, auto: true });
  }
  const [posts, tarefas, follow, titulos, doms, contratos] = await Promise.all([
    seguro(sb.from('posts').select('titulo, formato, canal, status, publicar_em, ia_tarefa_id').gte('publicar_em', ini + 'T00:00:00-03:00').lte('publicar_em', fim + 'T23:59:59-03:00')),
    seguro(sb.from('tarefas').select('titulo, vence_em, tipo').eq('feito', false).gte('vence_em', ini).lte('vence_em', fim)),
    seguro(sb.from('prospects').select('nome, proximo_contato').eq('status', 'abordado').gte('proximo_contato', ini).lte('proximo_contato', fim)),
    seguro(sb.from('titulos').select('tipo, descricao, valor, vencimento').eq('status', 'aberto').gte('vencimento', ini).lte('vencimento', fim)),
    seguro(sb.from('dominios').select('dominio, vencimento').eq('status', 'ativo').gte('vencimento', ini).lte('vencimento', fim)),
    seguro(sb.from('contratos').select('numero, objeto, fim').eq('status', 'vigente').gte('fim', ini).lte('fim', fim)),
  ]);
  const ST_POST = { ideia: 'ideia', producao: 'em produção', aprovacao: 'esperando a sua aprovação', agendado: 'aprovado, pronto para publicar', publicado: 'publicado' };
  for (const p of posts) {
    const d = new Date(p.publicar_em);
    const dia = iso(d), hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    itens.push({ dia, hora, cat: 'post', titulo: `${p.formato || 'Post'}: ${p.titulo}`, desc: `${p.ia_tarefa_id ? 'Peça da Empresa de IA' : 'Post do calendário'} · ${ST_POST[p.status] || p.status}.`, link: '#/comunicacao', alerta: p.status === 'aprovacao' });
  }
  for (const t of tarefas) itens.push({ dia: t.vence_em, cat: 'tarefa', titulo: t.titulo, desc: 'Tarefa do CRM para este dia.', link: '#/clientes' });
  const porDia = {};
  for (const p of follow) (porDia[p.proximo_contato] ||= []).push(p.nome);
  for (const [dia, nomes] of Object.entries(porDia)) itens.push({ dia, cat: 'followup', titulo: `${nomes.length} follow-up${nomes.length > 1 ? 's' : ''} da prospecção`, desc: nomes.join(', '), link: '#/vendas' });
  for (const t of titulos) itens.push({ dia: t.vencimento, cat: t.tipo === 'pagar' ? 'pagar' : 'receber', titulo: `${t.tipo === 'pagar' ? 'Pagar' : 'Receber'} ${reais(t.valor)}`, desc: t.descricao, link: '#/financeiro' });
  for (const d of doms) itens.push({ dia: d.vencimento, cat: 'vencimento', titulo: `Domínio ${d.dominio} vence`, desc: 'Renove no Registro.br e atualize a data em Clientes → Domínios.', link: '#/clientes' });
  for (const k of contratos) itens.push({ dia: k.fim, cat: 'vencimento', titulo: `Contrato ${k.numero} termina`, desc: k.objeto, link: '#/clientes' });
  return itens;
}

export async function agenda(caixa) {
  const hoje = hojeISO();
  const ini = somar(segundaDe(hoje), semana * 7), fim = somar(ini, 6);
  caixa.innerHTML = '<div class="perg"><div class="vazio">Montando a agenda…</div></div>';
  const todos = await carregar(ini, fim);
  const itens = todos.filter((i) => !ocultas.has(i.cat));
  const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  // Próxima ação (só da semana atual): horários de hoje em diante.
  const futuros = todos.filter((i) => i.hora && (i.dia > hoje || (i.dia === hoje && min(i.hora) >= agoraMin()))).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  const prox = futuros[0];
  const falta = (i) => {
    const alvo = new Date(`${i.dia}T${i.hora}:00`); const m = Math.max(0, Math.round((alvo - new Date()) / 60000));
    return m < 60 ? `em ${m} min` : m < 1440 ? `em ${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}` : `${DIAS_LONGO[(new Date(i.dia + 'T12:00:00').getDay() + 6) % 7].toLowerCase()}, ${dm(i.dia)}`;
  };
  const hojeItens = todos.filter((i) => i.dia === hoje && !i.hora);

  const presentes = Object.keys(CAT).filter((c) => todos.some((i) => i.cat === c));
  const dias = [...Array(7)].map((_, i) => somar(ini, i));
  const bloco = (i) => {
    const c = CAT[i.cat]; const top = (min(i.hora) / 60 - H_INI) * PX;
    return `<button type="button" class="ag-bloco" data-item="${todos.indexOf(i)}" style="top:${top}px;--c:${c.cor}" title="${esc(i.hora + ' · ' + i.titulo)}"><span class="ag-ic" aria-hidden="true">${c.ic}</span><span class="ag-t"><b>${i.hora}</b> ${esc(i.titulo)}</span></button>`;
  };
  const chip = (i) => { const c = CAT[i.cat]; return `<button type="button" class="ag-chip${i.alerta ? ' ag-pisca' : ''}" data-item="${todos.indexOf(i)}" style="--c:${c.cor}" title="${esc(i.titulo)}"><span aria-hidden="true">${c.ic}</span><span>${esc(i.titulo)}</span></button>`; };

  caixa.innerHTML = `
  <section class="ag-foco perg moldura" aria-live="polite">
    ${prox ? `<div class="ag-foco-ic" style="--c:${CAT[prox.cat].cor}" aria-hidden="true">${CAT[prox.cat].ic}</div>
      <div class="ag-foco-txt"><small>PRÓXIMA AÇÃO · ${esc(falta(prox))}</small><strong>${esc(prox.titulo)}</strong><span>${prox.hora} · ${esc(prox.desc || '')}</span></div>
      <div class="ag-foco-dep">${futuros.slice(1, 3).map((i) => `<span style="--c:${CAT[i.cat].cor}"><i aria-hidden="true">${CAT[i.cat].ic}</i>${dm(i.dia)} ${i.hora} · ${esc(i.titulo)}</span>`).join('')}</div>`
      : '<div class="ag-foco-txt"><small>PRÓXIMA AÇÃO</small><strong>Nada mais programado nesta semana</strong></div>'}
  </section>
  ${hojeItens.length && semana === 0 ? `<section class="ag-hoje"><b>HOJE, SEM HORÁRIO:</b> ${hojeItens.map(chip).join('')}</section>` : ''}
  <div class="ag-barra">
    <div class="ag-nav">
      <button type="button" class="btn" data-sem="-1" aria-label="Semana anterior">◀</button>
      <button type="button" class="btn" data-sem="0">ESTA SEMANA</button>
      <button type="button" class="btn" data-sem="1" aria-label="Próxima semana">▶</button>
      <strong>${dm(ini)} a ${dm(fim)}</strong>
    </div>
    <div class="ag-legenda" role="group" aria-label="Mostrar ou esconder tipos">${presentes.map((k) => `<button type="button" class="ag-leg" data-cat="${k}" aria-pressed="${!ocultas.has(k)}" style="--c:${CAT[k].cor}"><span aria-hidden="true">${CAT[k].ic}</span>${CAT[k].nome}</button>`).join('')}
      <span class="ag-leg ag-leg-fila"><span aria-hidden="true">⏱</span>Fila da IA (de hora em hora)</span></div>
  </div>
  <div class="ag-grade" style="--px:${PX}px">
    <div class="ag-canto"></div>
    ${dias.map((d, i) => `<div class="ag-cab${d === hoje ? ' hoje' : ''}"><b>${DIAS[i]}</b><span>${dm(d)}</span></div>`).join('')}
    <div class="ag-rot-dia">DIA</div>
    ${dias.map((d) => { const l = itens.filter((i) => i.dia === d && !i.hora); return `<div class="ag-dia-todo${d === hoje ? ' hoje' : ''}">${l.slice(0, 4).map(chip).join('')}${l.length > 4 ? `<button type="button" class="ag-mais" data-dia="${d}">+${l.length - 4}</button>` : ''}</div>`; }).join('')}
    <div class="ag-horas">${[...Array(H_FIM - H_INI)].map((_, h) => `<span style="top:${h * PX}px">${String(H_INI + h).padStart(2, '0')}h</span>`).join('')}</div>
    ${dias.map((d, i) => `<div class="ag-col${d === hoje ? ' hoje' : ''}" style="height:${(H_FIM - H_INI) * PX}px">
      ${FILA.dias.includes(i) ? `<button type="button" class="ag-fila" data-fila style="top:${(FILA.ini - H_INI) * PX}px;height:${(FILA.fim - FILA.ini) * PX}px" title="Fila da Empresa de IA"><span>⏱ Fila da IA</span></button>` : ''}
      ${itens.filter((x) => x.dia === d && x.hora).map(bloco).join('')}
      ${d === hoje ? '<div class="ag-agora" aria-hidden="true"></div>' : ''}
    </div>`).join('')}
  </div>
  <div class="ag-lista">${dias.map((d, i) => { const l = itens.filter((x) => x.dia === d).sort((a, b) => (a.hora || '00:00').localeCompare(b.hora || '00:00')); return `<section class="ag-lista-dia perg moldura${d === hoje ? ' hoje' : ''}">
      <h3>${DIAS_LONGO[i]} <small>${dm(d)}${d === hoje ? ' · hoje' : ''}</small></h3>
      ${l.length ? l.map((x) => `<button type="button" class="ag-linha" data-item="${todos.indexOf(x)}" style="--c:${CAT[x.cat].cor}"><span class="ag-ic" aria-hidden="true">${CAT[x.cat].ic}</span><b>${x.hora || 'Dia'}</b><span>${esc(x.titulo)}</span></button>`).join('') : '<p class="aviso" style="margin:0">Nada programado.</p>'}
      ${FILA.dias.includes(i) ? '<p class="ag-fila-txt">⏱ Fila da IA de hora em hora, das 8h às 19h</p>' : ''}
    </section>`; }).join('')}</div>
  <p class="aviso">Os horários das rotinas são os das tarefas agendadas do Claude. Posts, follow-ups, tarefas, contas e vencimentos vêm do banco. Clique em qualquer item para ver o que é e ir até ele.</p>`;

  const abrir = (i) => {
    const c = CAT[i.cat];
    const { fechar } = janela({
      titulo: `${c.ic} ${i.titulo}`, largura: 460,
      corpo: `<p style="margin:0"><span class="selo" style="background:${c.cor}">${c.nome}</span> ${i.auto ? '<span class="selo" style="background:#4A4540">Automático</span>' : ''}</p>
        <p style="margin:0;font-size:18px"><b>${DIAS_LONGO[(new Date(i.dia + 'T12:00:00').getDay() + 6) % 7]}, ${dm(i.dia)}${i.hora ? ' · ' + i.hora : ''}</b></p>
        ${i.desc ? `<p style="margin:0">${esc(i.desc)}</p>` : ''}
        ${i.link ? `<div class="ia-acoes"><a class="btn principal" href="${i.link}" data-ir style="min-height:40px">IR PARA LÁ</a></div>` : ''}`,
    });
    document.querySelector('.modal-fundo:last-child [data-ir]')?.addEventListener('click', fechar);
  };
  caixa.querySelectorAll('[data-item]').forEach((b) => (b.onclick = () => abrir(todos[Number(b.dataset.item)])));
  caixa.querySelectorAll('[data-fila]').forEach((b) => (b.onclick = () => janela({ titulo: '⏱ Fila da Empresa de IA', largura: 460, corpo: `<p style="margin:0">${FILA.desc}</p><div class="ia-acoes"><a class="btn principal" href="#/empresa" style="min-height:40px">VER TAREFAS</a></div>` })));
  caixa.querySelectorAll('.ag-mais').forEach((b) => (b.onclick = () => {
    const l = itens.filter((i) => i.dia === b.dataset.dia && !i.hora);
    const { fundo } = janela({ titulo: `Dia ${dm(b.dataset.dia)}`, largura: 460, corpo: `<div class="ag-pilha">${l.map(chip).join('')}</div>` });
    fundo.querySelectorAll('[data-item]').forEach((x) => (x.onclick = () => abrir(todos[Number(x.dataset.item)])));
  }));
  caixa.querySelectorAll('[data-sem]').forEach((b) => (b.onclick = () => { semana = b.dataset.sem === '0' ? 0 : semana + Number(b.dataset.sem); agenda(caixa); }));
  caixa.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.cat; ocultas.has(k) ? ocultas.delete(k) : ocultas.add(k);
    try { localStorage.setItem('bk-agenda-ocultas', JSON.stringify([...ocultas])); } catch { /* sem armazenamento */ }
    agenda(caixa);
  }));
  // Linha do "agora", atualizada a cada minuto enquanto a agenda estiver na tela.
  const linha = () => { const l = caixa.querySelector('.ag-agora'); if (l) l.style.top = `${(agoraMin() / 60 - H_INI) * PX}px`; };
  linha();
  clearInterval(relogio);
  relogio = setInterval(() => { if (!caixa.isConnected) { clearInterval(relogio); return; } linha(); }, 60000);
}
