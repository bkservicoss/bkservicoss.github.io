// Empresa de IA: o escritório dos FuncionArIos. A equipe delega tarefas; uma tarefa agendada do Claude passa pela
// fila a cada hora, executa com a skill bk-empresa-ia e grava o resultado aqui. Nada sai para cliente sem aprovação.
import { sb, esc, aviso, nomeMembro, membros, estado } from '../nucleo.js';
import { moldar, janela, val, checar } from './comum.js';
import { agenda } from './agenda.js';
import { montarEscritorio, legendaEscritorio, tom } from '../funcionarios/escritorio.js';

const SETORES = {
  gestao: 'Térreo · Gestão', comercial: '1º andar · Comercial', conteudo: '2º andar · Conteúdo e redes',
  audiovisual: '3º andar · Audiovisual', sites: '4º andar · Sites e sistemas', qualidade: '5º andar · Qualidade',
};
const STATUS = {
  na_fila: ['Na fila', '#5E5850'], em_andamento: ['Trabalhando', '#E47800'], pronta: ['Pronta para aprovar', '#23415E'],
  aprovada: ['Aprovada', '#2F6B45'], cancelada: ['Cancelada', '#8C857C'], erro: ['Precisa de ajuda', '#A33A2B'],
};
// Salas do FuncIonArios (o Escritório Virtual): parede e quadro de cada andar.
const SALAS = {
  gestao: { parede: '#F5F1EB', decor: 'quadro', entrada: true }, comercial: { parede: '#F6E7D3', decor: 'grafico' },
  conteudo: { parede: '#E4EFE6', decor: 'mural' }, audiovisual: { parede: '#DDE4EE', decor: 'noar' },
  sites: { parede: '#F1E8D8', decor: 'codigo' }, qualidade: { parede: '#ECE9E4', decor: 'check' },
};
const ABERTAS = ['na_fila', 'em_andamento', 'pronta', 'erro'];
const PRIORIDADE = { baixa: 'Baixa', normal: 'Normal', urgente: 'Urgente' };
let aba = 'agenda';
let filtro = 'abertas';
let funcs = [];
let foco = null;

const iniciais = (n) => String(n).split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const avatar = (f, tam = 56) => `<span class="ia-avatar" style="--c:${esc(f.cor)};width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.36)}px" aria-hidden="true">${esc(iniciais(f.nome))}</span>`;
const selo = (s) => `<span class="selo" style="background:${STATUS[s]?.[1] || '#5E5850'}">${esc(STATUS[s]?.[0] || s)}</span>`;
const quando = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const func = (id) => funcs.find((f) => f.id === id) || { nome: id, cargo: '', cor: '#5E5850' };

/** Markdown simples e seguro: tudo é escapado antes; links só http(s). */
export function md(texto) {
  const linhas = esc(texto || '').split('\n');
  let html = '', lista = null;
  const fecha = () => { if (lista) { html += `</${lista}>`; lista = null; } };
  const inline = (t) => t
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  for (const l of linhas) {
    let m;
    if ((m = l.match(/^(#{1,4})\s+(.*)/))) { fecha(); const n = Math.min(m[1].length + 2, 5); html += `<h${n}>${inline(m[2])}</h${n}>`; }
    else if ((m = l.match(/^\s*[-*]\s+(?:\[( |x)\]\s+)?(.*)/))) { if (lista !== 'ul') { fecha(); html += '<ul>'; lista = 'ul'; } html += `<li>${m[1] ? (m[1] === 'x' ? '☑ ' : '☐ ') : ''}${inline(m[2])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista !== 'ol') { fecha(); html += '<ol>'; lista = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
    else if (/^\s*\|.*\|\s*$/.test(l)) { fecha(); if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) continue; html += `<div class="ia-linha-tab">${l.trim().slice(1, -1).split('|').map((c) => `<span>${inline(c.trim())}</span>`).join('')}</div>`; }
    else if (!l.trim()) { fecha(); }
    else { fecha(); html += `<p>${inline(l)}</p>`; }
  }
  fecha();
  return html;
}

export async function mostrar(alvo) {
  const desenhar = () => {
    const caixa = moldar(alvo, {
      titulo: 'Empresa de IA', destaque: '· BK Serviços & Sistemas',
      sub: 'Delegue uma tarefa a um FuncionArIo. A fila é trabalhada de hora em hora, e nada sai para o cliente sem a sua aprovação.',
      abas: { agenda: '🗓️ Agenda da semana', escritorio: '🏢 FuncIonArios', tarefas: 'Tarefas', padroes: 'Padrões dos pedidos', como: 'Como funciona' }, aba,
      aoTrocar: (a) => { aba = a; desenhar(); },
    });
    ({ agenda, escritorio, tarefas, padroes, como })[aba](caixa).catch((e) => { console.error(e); caixa.innerHTML = `<div class="perg"><div class="vazio">${esc(e.message)}</div></div>`; });
  };
  funcs = await sb.from('ia_funcionarios').select('*').eq('ativo', true).order('ordem').then(checar);
  membros().catch(() => {});
  desenhar();

  /** Pessoas do Escritório Virtual a partir das tarefas em aberto. */
  function pessoasDe(abertas) {
    return funcs.map((f, i) => {
      const n = (st) => abertas.filter((t) => t.funcionario_id === f.id && t.status === st).length;
      const trab = n('em_andamento'), fila = n('na_fila'), pr = n('pronta'), er = n('erro');
      const partes = [trab && 'trabalhando agora', fila && `${fila} na fila`, pr && `${pr} para aprovar`, er && `${er} precisa de ajuda`].filter(Boolean);
      const primeiro = String(f.nome).split(/\s+/)[0].toLowerCase();
      const h = [...f.id].reduce((acc, c) => acc + c.charCodeAt(0), 0);
      return {
        id: f.id, nome: f.nome, cargo: f.cargo, sala: f.setor,
        roupa: tom(f.cor || '#5E5850', [0, 0.22, -0.18][i % 3]),
        estado: trab ? 'trabalhando' : fila || pr || er ? 'ocupado' : 'livre',
        balao: er ? 'ajuda' : pr ? 'aprovar' : null, fila,
        descricao: partes.join(', ') || 'livre, sem tarefas',
        visual: { cabelo: primeiro.endsWith('a') ? (h % 2 ? 'longo' : 'coque') : (h % 3 ? 'curto' : 'raspado'), oculos: h % 5 === 0 },
      };
    });
  }

  async function escritorio(caixa) {
    const buscar = () => sb.from('ia_tarefas').select('id, funcionario_id, status').in('status', ABERTAS).then(checar);
    const abertas = await buscar();
    const conta = (id, st) => abertas.filter((t) => t.funcionario_id === id && st.includes(t.status)).length;
    const prontas = abertas.filter((t) => t.status === 'pronta').length;
    const porSetor = Object.keys(SETORES).map((s) => [s, funcs.filter((f) => f.setor === s)]).filter(([, l]) => l.length);
    caixa.innerHTML = `
      <div class="ia-resumo">
        <div class="kpi"><strong>${funcs.length}</strong><small>FuncionArIos</small></div>
        <div class="kpi"><strong>${abertas.filter((t) => t.status === 'na_fila').length}</strong><small>na fila</small></div>
        <div class="kpi"><strong>${abertas.filter((t) => t.status === 'em_andamento').length}</strong><small>trabalhando</small></div>
        <div class="kpi"><strong class="${prontas ? 'alerta' : ''}">${prontas}</strong><small>prontas para aprovar</small></div>
        <button class="btn principal" data-delegar="gestora">+ DELEGAR TAREFA</button>
      </div>
      <section aria-label="FuncIonArios, o Escritório Virtual">
        <div id="fx-escritorio"></div>
        ${legendaEscritorio()}
        <p class="aviso" style="margin-top:6px">Clique em alguém para ver as tarefas e delegar. O escritório se atualiza sozinho a cada minuto.</p>
      </section>
      <details class="ia-cartoes"><summary><strong>Ver a equipe em cartões</strong></summary>
      ${porSetor.map(([s, lista]) => `
        <section class="ia-andar">
          <h2>${esc(SETORES[s])}</h2>
          <div class="ia-grade">${lista.map((f) => {
            const trab = conta(f.id, ['em_andamento']), fila = conta(f.id, ['na_fila']), pr = conta(f.id, ['pronta']);
            const estado = trab ? `<span class="ia-estado on">Trabalhando agora</span>` : fila ? `<span class="ia-estado fila">${fila} na fila</span>` : `<span class="ia-estado">Disponível</span>`;
            return `<article class="perg moldura ia-func">
              <div class="corpo">
                <div class="ia-func-topo">${avatar(f)}<div><h3>${esc(f.nome)}</h3><p class="ia-cargo">${esc(f.cargo)}</p>${estado}</div></div>
                <p class="aviso">${esc(f.bio)}</p>
                <p class="ia-fluxo">${esc(f.fluxo)}</p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">
                  <button class="btn principal" data-delegar="${esc(f.id)}">DELEGAR</button>
                  ${pr ? `<button class="btn" data-ver-func="${esc(f.id)}">${pr} PARA APROVAR</button>` : ''}
                  ${estado.perfil?.admin_bk ? `<button class="btn" data-padrao="${esc(f.id)}">EDITAR PADRÃO</button>` : ''}
                </div>
              </div></article>`;
          }).join('')}</div>
        </section>`).join('')}
      </details>`;
    caixa.querySelectorAll('[data-delegar]').forEach((b) => (b.onclick = () => delegar(b.dataset.delegar, desenhar)));
    caixa.querySelectorAll('[data-ver-func]').forEach((b) => (b.onclick = () => { aba = 'tarefas'; filtro = 'pronta'; desenhar(); }));
    caixa.querySelectorAll('[data-padrao]').forEach((b) => (b.onclick = () => { aba = 'padroes'; foco = b.dataset.padrao; desenhar(); }));

    const salas = Object.keys(SETORES).reverse().map((id) => ({ id, nome: SETORES[id], ...SALAS[id] }));
    const alvo = caixa.querySelector('#fx-escritorio');
    const api = montarEscritorio(alvo, {
      titulo: 'Func*I*on*A*rios', subtitulo: 'O Escritório Virtual da BK Serviços',
      salas, pessoas: pessoasDe(abertas), aoClicar: (p) => ficha(p.id),
    });
    const relogio = setInterval(async () => {
      if (!alvo.isConnected) { clearInterval(relogio); api.destruir(); return; }
      if (document.hidden) return;
      try { api.atualizar(pessoasDe(await buscar())); } catch (e) { console.error(e); }
    }, 60000);
  }

  /** Ficha de um FuncionArIo no Escritório Virtual: tarefas em aberto e atalhos. */
  async function ficha(id) {
    const f = func(id);
    const lista = await sb.from('ia_tarefas').select('*, clientes(nome, status)').eq('funcionario_id', id).in('status', ABERTAS)
      .order('criado_em', { ascending: false }).then(checar).catch((e) => { aviso(e.message, true); return []; });
    const { fundo, fechar } = janela({
      titulo: `${f.nome} · ${f.cargo}`,
      largura: 640,
      corpo: `
        <div class="ia-func-topo">${avatar(f, 52)}<div><h3>${esc(f.nome)}</h3><p class="ia-cargo">${esc(f.cargo)} · ${esc(SETORES[f.setor] || '')}</p></div></div>
        ${f.bio ? `<p class="aviso">${esc(f.bio)}</p>` : ''}
        <strong>Tarefas em aberto</strong>
        ${lista.length ? `<div class="ia-lista">${lista.map((t) => `<button type="button" class="perg moldura ia-tarefa" data-abrir="${t.id}">
          <span class="ia-tarefa-txt"><strong>${esc(t.titulo)}</strong><small>${t.clientes ? `${esc(t.clientes.nome)} · ` : ''}${quando(t.criado_em)}${t.rodada > 1 ? ` · ${t.rodada}ª rodada` : ''}</small></span>${selo(t.status)}</button>`).join('')}</div>`
          : '<div class="vazio">Sem tarefas agora. Está livre, andando pelo escritório.</div>'}
        <div class="ia-acoes"><button type="button" class="btn principal" data-delegar>DELEGAR PARA ${esc(String(f.nome).split(' ')[0].toUpperCase())}</button>
        ${estado.perfil?.admin_bk ? '<button type="button" class="btn" data-padrao>EDITAR PADRÃO</button>' : ''}</div>`,
    });
    fundo.querySelector('[data-delegar]').onclick = () => { fechar(); delegar(id, desenhar); };
    fundo.querySelector('[data-padrao]')?.addEventListener('click', () => { fechar(); aba = 'padroes'; foco = id; desenhar(); });
    fundo.querySelectorAll('[data-abrir]').forEach((b) => (b.onclick = () => { fechar(); abrir(lista.find((t) => t.id === b.dataset.abrir), desenhar); }));
  }

  async function padroes(caixa) {
    const admin = !!estado.perfil?.admin_bk;
    caixa.innerHTML = `
      <p class="aviso">Cada FuncionArIo tem um padrão que vira o formulário do pedido quando você delega. ${admin ? 'Aqui você muda o padrão de cada um e vê ao lado como fica; "Restaurar original" volta ao padrão de fábrica.' : 'Só o administrador da BK edita os padrões.'}</p>
      ${admin ? `<details class="perg moldura ia-sintaxe"><summary>Como escrever um padrão</summary><div class="corpo"><table class="tabela"><tbody>
        <tr><td><code>Campo: [dica]</code></td><td>Caixa de texto, com a dica dentro. Dicas que começam com "cole aqui" ou "descreva" viram caixa grande.</td></tr>
        <tr><td><code>Campo: [A / B / C]</code></td><td>Botões para escolher uma opção (dá para escrever outra). Uma opção "outro" abre a caixa.</td></tr>
        <tr><td><code>Campo: [+ A / B / C]</code></td><td>Botões para escolher várias.</td></tr>
        <tr><td><code>Prazo: [data]</code></td><td>Calendário. <code>[meses]</code> ou um campo que começa com "Quantidade" viram número.</td></tr>
        <tr><td><code>Campo*: [dica]</code></td><td>Obrigatório.</td></tr>
        <tr><td><code>Preciso de: texto</code></td><td>Linha sem colchetes: instrução fixa que vai junto no pedido.</td></tr>
        <tr><td><code>Cliente</code>, <code>Marca</code>, <code>Cidade</code>, <code>Ramo</code>, <code>Momento</code>, <code>Objetivo</code>, <code>Como chegou</code>, <code>Contato que decide</code></td><td>Preenchem sozinhos com os dados do cliente escolhido.</td></tr>
      </tbody></table></div></details>` : ''}
      <div class="ia-padroes">${funcs.map((f) => `
        <section class="perg moldura" id="padrao-${esc(f.id)}"><div class="corpo">
          <div class="ia-func-topo">${avatar(f, 44)}<div><h3>${esc(f.nome)}</h3><p class="ia-cargo">${esc(f.cargo)} · ${esc(f.fluxo)}</p></div></div>
          <div class="ia-padrao-grade">
            ${admin ? `<label class="campo">MODELO DO PEDIDO<textarea rows="9" maxlength="4000" data-modelo="${esc(f.id)}">${esc(f.modelo_pedido || '')}</textarea></label>` : ''}
            <div class="campo"><span>COMO APARECE AO DELEGAR</span><div class="ia-previa" data-previa="${esc(f.id)}">${htmlCampos(camposDoModelo(f.modelo_pedido))}</div></div>
          </div>
          ${admin ? `<div class="ia-acoes"><button class="btn principal" data-salvar="${esc(f.id)}">SALVAR PADRÃO</button><button class="btn" data-restaurar="${esc(f.id)}">RESTAURAR ORIGINAL</button>${f.modelo_pedido !== f.modelo_padrao ? '<span class="selo" style="background:#A85400">Personalizado</span>' : ''}</div>` : ''}
        </div></section>`).join('')}</div>`;
    const salvar = async (id, restaurar) => {
      const ta = caixa.querySelector(`[data-modelo="${id}"]`);
      try {
        const novo = checar(await sb.rpc('ia_salvar_modelo', { p_id: id, p_texto: ta.value, p_restaurar: restaurar }));
        const f = funcs.find((x) => x.id === id); f.modelo_pedido = novo ?? ta.value;
        aviso(restaurar ? `Padrão original de ${f.nome} restaurado.` : `Padrão de ${f.nome} salvo.`);
        foco = id; desenhar();
      } catch (e) { aviso(e.message, true); }
    };
    caixa.querySelectorAll('[data-previa]').forEach((p) => ligarChips(p));
    caixa.querySelectorAll('[data-modelo]').forEach((ta) => (ta.oninput = () => { const p = caixa.querySelector(`[data-previa="${ta.dataset.modelo}"]`); p.innerHTML = htmlCampos(camposDoModelo(ta.value)); ligarChips(p); }));
    caixa.querySelectorAll('[data-salvar]').forEach((b) => (b.onclick = () => salvar(b.dataset.salvar, false)));
    caixa.querySelectorAll('[data-restaurar]').forEach((b) => (b.onclick = () => { if (confirm('Voltar ao modelo original?')) salvar(b.dataset.restaurar, true); }));
    if (foco) { const el = caixa.querySelector(`#padrao-${CSS.escape(foco)}`); foco = null; el?.scrollIntoView({ block: 'center' }); el?.querySelector('textarea')?.focus(); }
  }

  async function tarefas(caixa) {
    let q = sb.from('ia_tarefas').select('*, clientes(nome, status)').order('criado_em', { ascending: false }).limit(100);
    if (filtro === 'abertas') q = q.in('status', ['na_fila', 'em_andamento', 'pronta', 'erro']);
    else if (filtro !== 'todas') q = q.eq('status', filtro);
    const lista = await q.then(checar);
    caixa.innerHTML = `
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;justify-content:space-between">
        <label class="campo" style="max-width:260px">MOSTRAR<select id="ia-filtro">
          ${[['abertas', 'Em aberto'], ['pronta', 'Prontas para aprovar'], ['na_fila', 'Na fila'], ['em_andamento', 'Trabalhando'], ['aprovada', 'Aprovadas'], ['erro', 'Precisam de ajuda'], ['cancelada', 'Canceladas'], ['todas', 'Todas']]
            .map(([k, n]) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${n}</option>`).join('')}
        </select></label>
        <div style="display:flex;gap:8px"><button class="btn" id="ia-atualizar">ATUALIZAR</button><button class="btn principal" data-delegar="gestora">+ DELEGAR TAREFA</button></div>
      </div>
      ${lista.length ? `<div class="ia-lista">${lista.map((t) => {
        const f = func(t.funcionario_id);
        return `<button class="perg moldura ia-tarefa" data-abrir="${t.id}">
          ${avatar(f, 44)}
          <span class="ia-tarefa-txt"><strong>${esc(t.titulo)}</strong><small>${t.clientes ? `${esc(t.clientes.nome)} · ` : ''}${esc(f.nome)} · ${esc(f.cargo)} · ${quando(t.criado_em)}${t.rodada > 1 ? ` · ${t.rodada}ª rodada` : ''}${t.prioridade === 'urgente' ? ' · <b style="color:#A33A2B">urgente</b>' : ''}</small></span>
          ${selo(t.status)}
        </button>`;
      }).join('')}</div>` : '<div class="perg"><div class="vazio">Nenhuma tarefa aqui. Delegue a primeira no botão acima.</div></div>'}`;
    caixa.querySelector('#ia-filtro').onchange = (e) => { filtro = e.target.value; desenhar(); };
    caixa.querySelector('#ia-atualizar').onclick = desenhar;
    caixa.querySelectorAll('[data-delegar]').forEach((b) => (b.onclick = () => delegar(b.dataset.delegar, desenhar)));
    caixa.querySelectorAll('[data-abrir]').forEach((b) => (b.onclick = () => abrir(lista.find((t) => t.id === b.dataset.abrir), desenhar)));
  }

  async function como(caixa) {
    caixa.innerHTML = `<section class="perg moldura"><div class="faixa">COMO A EMPRESA DE IA TRABALHA</div><div class="corpo ia-texto">
      <ol>
        <li><strong>Você delega.</strong> Escolha um FuncionArIo (ou deixe com a Helena, que decide quem faz), preencha os campos do pedido (os dados do cliente entram sozinhos) e envie.</li>
        <li><strong>A tarefa entra na fila.</strong> De hora em hora, em horário comercial, uma tarefa agendada do Claude pega o que está na fila e executa com a skill <code>bk-empresa-ia</code>, seguindo o fluxo do setor.</li>
        <li><strong>O resultado volta aqui.</strong> A tarefa fica <em>Pronta para aprovar</em>, com o texto e os links (doc da proposta, arte, roteiro).</li>
        <li><strong>Você decide.</strong> Aprovar fecha a tarefa. Devolver com um comentário manda de volta para a fila numa nova rodada. Cancelar tira da fila.</li>
      </ol>
      <p class="aviso">Os FuncionArIos são personas internas da BK: o trabalho chega aos clientes assinado pela BK Serviços &amp; Sistemas, sempre depois da sua aprovação. Nada é enviado, publicado ou cobrado pela rotina. Não coloque senhas, tokens ou dados sensíveis de clientes nos pedidos.</p>
    </div></section>`;
  }
}

const COMERCIAL = ['gestora', 'recepcao', 'consultor', 'orcamentista', 'propostas'];
const ORIGENS = ['WhatsApp', 'Google', 'Instagram', 'Indicação', 'Site', 'Prospecção ativa', 'Evento', 'Outro'];

// ---------- pedido em campos ----------
// Cada linha do padrão no formato "Campo: [dica]" vira uma caixa. Sintaxe (editável em Padrões dos pedidos):
//   Campo: [dica]                    caixa de texto (dicas como "cole aqui…" viram caixa grande)
//   Campo: [opção A / opção B]       escolha uma (botões; dá para escrever outra opção)
//   Campo: [+ opção A / opção B]     escolha várias
//   Campo: [data] · Prazo…           calendário      Campo: [meses] · Quantidade…   número
//   Campo*: [...]                    obrigatório
//   Linha sem [colchetes]            instrução fixa, vai junto no pedido
const norm = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '');
export function camposDoModelo(txt) {
  return (txt || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l, i) => {
    const m = l.match(/^([^:[\]]{1,80}?)(\*)?\s*:\s*\[(.*)\]\s*$/);
    if (!m) return { tipo: 'fixo', texto: l };
    const rot = m[1].trim(), obr = !!m[2];
    let dica = m[3].trim(), multi = false;
    if (dica.startsWith('+')) { multi = true; dica = dica.slice(1).trim(); }
    let partes = dica.split(/\s+[|/]\s+/).map((x) => x.trim()).filter(Boolean);
    if (multi && partes.length < 2) partes = dica.split(/\s*,\s*/).filter(Boolean);
    const opcoes = (multi || (partes.length >= 2 && partes.every((x) => x.length <= 40) && !/^ex\.?:/i.test(dica))) ? partes : [];
    const r = norm(rot), d = norm(dica);
    let tipo = 'texto';
    if (opcoes.length) tipo = multi ? 'varios' : 'um';
    else if (d === 'data' || /^prazo/.test(r)) tipo = 'data';
    else if (d === 'meses' || /^quantidade/.test(r) || /^n[º°] /.test(d)) tipo = 'numero';
    else if (/^(cole|descreva)/.test(d) || /mensagem|transcri|informac|conversa|texto|observa|o que mudou|o que revisar|o que precisa|briefing/.test(r)) tipo = 'longo';
    else if (/whatsapp|telefone/.test(r)) tipo = 'tel';
    return { tipo, rot, obr, dica, opcoes, id: 'p' + i };
  });
}
function htmlCampos(campos) {
  return campos.map((c) => {
    if (c.tipo === 'fixo') return `<p class="ia-fixo"><span>ENTREGA</span>${esc(c.texto.replace(/^preciso de:\s*/i, ''))}</p>`;
    const nome = `name="${c.id}" data-rot="${esc(c.rot)}" ${c.obr ? 'required' : ''}`;
    const rot = `<span>${esc(c.rot.toUpperCase())}${c.obr ? ' <b class="obr">*</b>' : ''}</span>`;
    let campo;
    if (c.tipo === 'longo') campo = `<textarea ${nome} rows="3" maxlength="4000" placeholder="${esc(cap(c.dica))}"></textarea>`;
    else if (c.tipo === 'data') campo = `<input type="date" ${nome}>`;
    else if (c.tipo === 'numero') campo = `<input type="number" min="0" inputmode="numeric" ${nome} placeholder="${esc(c.dica)}">`;
    else campo = `<input ${c.tipo === 'tel' ? 'type="tel" inputmode="tel"' : ''} ${nome} maxlength="400" placeholder="${esc(c.opcoes.length ? (c.tipo === 'varios' ? 'Escolha acima ou escreva (separe por vírgula)' : 'Escolha acima ou escreva outra opção') : cap(c.dica))}">`;
    const chips = c.opcoes.length ? `<div class="ia-chips" role="group" aria-label="${esc(c.rot)}" data-multi="${c.tipo === 'varios' ? 1 : 0}">${c.opcoes.map((o) => `<button type="button" class="ia-chip" data-op="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>` : '';
    const largo = c.tipo === 'longo' || c.opcoes.length;
    return `<div class="campo ia-campo${largo ? ' largo' : ''}">${chips ? rot : `<label for="${c.id}">${rot.replace('<span>', '<span>')}</label>`}${chips}${campo.replace('name=', `id="${c.id}" name=`)}</div>`;
  }).join('');
}
function ligarChips(caixa) {
  const lista = (v) => v.split(',').map((x) => x.trim()).filter(Boolean);
  caixa.querySelectorAll('.ia-chips').forEach((g) => {
    const inp = g.nextElementSibling, multi = g.dataset.multi === '1';
    const marcar = () => {
      const v = multi ? lista(inp.value).map(norm) : [norm(inp.value)];
      g.querySelectorAll('.ia-chip').forEach((b) => b.setAttribute('aria-pressed', String(v.includes(norm(b.dataset.op)))));
    };
    g.querySelectorAll('.ia-chip').forEach((b) => (b.onclick = () => {
      const op = b.dataset.op;
      if (multi) {
        const v = lista(inp.value), i = v.map(norm).indexOf(norm(op));
        if (i >= 0) v.splice(i, 1); else v.push(op);
        inp.value = v.join(', ');
      } else if (/^outr/i.test(op)) { inp.value = ''; inp.focus(); }
      else inp.value = norm(inp.value) === norm(op) ? '' : op;
      delete inp.dataset.auto;
      marcar();
    }));
    inp.addEventListener('input', marcar);
    inp._marcar = marcar;
  });
}
function textoDoPedido(campos, caixa) {
  const linhas = [];
  for (const c of campos) {
    if (c.tipo === 'fixo') { linhas.push(c.texto); continue; }
    let v = (caixa.querySelector(`[name="${c.id}"]`)?.value || '').trim();
    if (c.tipo === 'data' && v) v = v.split('-').reverse().join('/');
    if (v) linhas.push(`${c.rot}: ${v}`);
  }
  return linhas.join('\n');
}
const TITULO_BASE = { gestora: 'Pedido', recepcao: 'Briefing', consultor: 'Diagnóstico', orcamentista: 'Orçamento', propostas: 'Proposta', pauteiro: 'Calendário de conteúdo', redatora: 'Post', designer: 'Arte', social: 'Publicação', roteirista: 'Roteiro', decupagem: 'Decupagem', cortes: 'Cortes', analista: 'Briefing do site', 'redator-web': 'Textos do site', 'revisor-codigo': 'Revisão de código', revisora: 'Revisão' };

async function delegar(funcId, depois) {
  const { data: clientes } = await sb.rpc('ia_lista_clientes');
  const lista = clientes || [];
  const rotulo = (c) => `${c.nome}${c.contato ? ' · ' + c.contato : ''} (${c.status === 'lead' ? 'orçamentário' : 'cliente'})`;
  let campos = [], livre = false;
  const { form } = janela({
    titulo: 'Delegar tarefa',
    largura: 680,
    corpo: `
      <label class="campo">FUNCIONÁRIO<select name="funcionario" required>
        ${funcs.map((f) => `<option value="${esc(f.id)}" ${f.id === funcId ? 'selected' : ''}>${esc(f.nome)} · ${esc(f.cargo)}${f.id === 'gestora' ? ' (decide quem faz)' : ''}</option>`).join('')}
      </select></label>
      <fieldset class="ia-cliente"><legend>CLIENTE OU ORÇAMENTÁRIO</legend>
        <label class="campo">VINCULAR A<select name="cliente_sel">
          <option value="">Sem cliente (uso interno)</option>
          <option value="novo">+ Novo orçamentário</option>
          ${lista.map((c) => `<option value="${c.id}">${esc(rotulo(c))}</option>`).join('')}
        </select></label>
        <div class="ia-cliente-campos" hidden>
          <div class="linha">
            <label class="campo">EMPRESA<input name="c_nome" maxlength="120" placeholder="Nome da empresa"></label>
            <label class="campo">CONTATO (quem decide)<input name="c_contato" maxlength="120" placeholder="Nome da pessoa"></label>
          </div>
          <div class="linha">
            <label class="campo">WHATSAPP<input name="c_telefone" type="tel" inputmode="tel" maxlength="30" placeholder="(27) 90000-0000"></label>
            <label class="campo">E-MAIL<input name="c_email" type="email" maxlength="200" placeholder="contato@empresa.com.br"></label>
          </div>
          <div class="linha">
            <label class="campo">RAMO<input name="c_segmento" maxlength="120" placeholder="Ex.: assistência técnica"></label>
            <label class="campo">CIDADE<input name="c_cidade" maxlength="120" placeholder="Serra"></label>
            <label class="campo" style="max-width:90px">UF<input name="c_uf" maxlength="2" value="ES"></label>
          </div>
          <div class="campo"><span>MOMENTO</span><div class="ia-chips" data-multi="0">${['Acabou de abrir', 'Já funciona', 'Vai inaugurar'].map((o) => `<button type="button" class="ia-chip" data-op="${o}" aria-pressed="false">${o}</button>`).join('')}</div><input name="c_momento" maxlength="200" placeholder="Escolha acima ou escreva (ex.: vai inaugurar em 15/02)"></div>
          <div class="campo"><span>ORIGEM</span><div class="ia-chips" data-multi="0">${ORIGENS.map((o) => `<button type="button" class="ia-chip" data-op="${o}" aria-pressed="false">${o}</button>`).join('')}</div><input name="c_origem" maxlength="60" placeholder="Por onde o cliente chegou"></div>
          <label class="campo">OBJETIVO<input name="c_objetivo" maxlength="500" placeholder="Aparecer no Google, vender mais, encher a inauguração…"></label>
          <p class="aviso ia-cliente-dica"></p>
        </div>
      </fieldset>
      <fieldset class="ia-pedido"><legend>PEDIDO</legend>
        <div class="ia-pedido-campos"></div>
        <label class="campo ia-extra">MAIS DETALHES (opcional)<textarea name="extra" rows="2" maxlength="3000" placeholder="Algo que não coube nos campos acima: links, restrições, o que evitar…"></textarea></label>
        <label class="campo ia-livre" hidden>PEDIDO EM TEXTO LIVRE<textarea name="pedido_livre" rows="10" maxlength="8000"></textarea></label>
        <div class="ia-pedido-rodape"><span class="aviso">Os campos vêm do padrão de quem vai fazer e se preenchem com os dados do cliente.</span><button type="button" class="btn" data-modo style="min-height:30px;padding:0 10px">ESCREVER EM TEXTO LIVRE</button></div>
      </fieldset>
      <div class="linha">
        <label class="campo">TÍTULO<input name="titulo" required minlength="3" maxlength="140" placeholder="Preenchido sozinho, pode trocar"></label>
        <label class="campo" style="max-width:200px">PRIORIDADE<select name="prioridade">${Object.entries(PRIORIDADE).map(([k, n]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <p class="aviso">A fila é trabalhada de hora em hora, em horário comercial. Não coloque senhas nem tokens no pedido.</p>`,
    botao: 'DELEGAR',
    salvar: async (fd) => {
      const caixaP = form.querySelector('.ia-pedido-campos');
      let pedido = livre ? (val(fd, 'pedido_livre') || '') : textoDoPedido(campos, caixaP);
      const extra = livre ? '' : (val(fd, 'extra') || '');
      if (!livre && !campos.some((c) => c.tipo !== 'fixo' && caixaP.querySelector(`[name="${c.id}"]`)?.value.trim()) && !extra) throw new Error('Preencha pelo menos um campo do pedido.');
      if (livre && pedido.trim().length < 3) throw new Error('Escreva o pedido.');
      if (extra) pedido += `\nMais detalhes: ${extra}`;
      const sel = val(fd, 'cliente_sel');
      let cliente = null, clienteId = null, bloco = '';
      if (sel) {
        cliente = Object.fromEntries(['nome', 'contato', 'telefone', 'email', 'segmento', 'cidade', 'uf', 'momento', 'objetivo', 'origem'].map((k) => [k, val(fd, 'c_' + k)]).filter(([, v]) => v));
        if (sel === 'novo') { if (!cliente.nome) throw new Error('Informe o nome da empresa do novo orçamentário.'); }
        else { clienteId = Number(sel); cliente.nome = cliente.nome || lista.find((c) => c.id === clienteId)?.nome; }
        const rot = { nome: 'Empresa', contato: 'Contato', telefone: 'WhatsApp', email: 'E-mail', segmento: 'Ramo', cidade: 'Cidade', uf: 'UF', momento: 'Momento', objetivo: 'Objetivo', origem: 'Origem' };
        bloco = '\n\n--- Dados do cadastro (' + (sel === 'novo' ? 'novo orçamentário' : (lista.find((c) => c.id === clienteId)?.status === 'lead' ? 'orçamentário' : 'cliente')) + ') ---\n' + Object.entries(cliente).map(([k, v]) => `${rot[k]}: ${v}`).join('\n');
      }
      checar(await sb.rpc('ia_delegar_cliente', { p_funcionario: val(fd, 'funcionario'), p_titulo: val(fd, 'titulo'), p_pedido: (pedido + bloco).slice(0, 8000), p_prioridade: val(fd, 'prioridade') || 'normal', p_cliente_id: clienteId, p_cliente: sel ? cliente : null }));
      if (sel === 'novo') aviso(`${cliente.nome} salvo em Orçamentários e tarefa entregue para ${func(val(fd, 'funcionario')).nome}.`);
      else aviso(`Tarefa entregue para ${func(val(fd, 'funcionario')).nome}.`);
      return true;
    },
    depois,
  });
  const sel = form.querySelector('[name=funcionario]'), caixaP = form.querySelector('.ia-pedido-campos');
  const cSel = form.querySelector('[name=cliente_sel]'), camposC = form.querySelector('.ia-cliente-campos'), dica = form.querySelector('.ia-cliente-dica');
  const titulo = form.querySelector('[name=titulo]');
  ligarChips(camposC);

  // Dados do cliente que preenchem sozinhos os campos do pedido de mesmo nome.
  const doCliente = () => {
    const g = (k) => (form.querySelector(`[name=c_${k}]`)?.value || '').trim();
    const escolhido = lista.find((c) => String(c.id) === cSel.value);
    const nome = g('nome') || escolhido?.nome || '', contato = g('contato') || escolhido?.contato || '';
    const jun = (...v) => v.filter(Boolean).join(', ');
    return { cliente: nome, marca: nome, 'contato que decide': contato, contato, cidade: g('cidade'), ramo: g('segmento'), 'ramo e cidade': jun(g('segmento'), g('cidade')), 'cidade e bairro': g('cidade'), momento: g('momento'), objetivo: g('objetivo'), 'momento e objetivo': [g('momento'), g('objetivo')].filter(Boolean).join(' · '), 'como chegou': g('origem'), 'para quem': nome };
  };
  const autoPreencher = () => {
    if (!cSel.value) return;
    const m = doCliente();
    caixaP.querySelectorAll('[data-rot]').forEach((el) => {
      const k = norm(el.dataset.rot).replace(/\*$/, '');
      const chave = Object.keys(m).find((x) => norm(x) === k || (x === 'cliente' && k.startsWith('cliente')));
      if (!chave || !m[chave]) return;
      if (!el.value || el.dataset.auto === el.value) { el.value = m[chave]; el.dataset.auto = m[chave]; el._marcar?.(); }
    });
    const nome = m.cliente, base = TITULO_BASE[sel.value] || 'Tarefa';
    const t = nome ? `${base} · ${nome}` : base;
    if (!titulo.value || titulo.dataset.auto === titulo.value) { titulo.value = t; titulo.dataset.auto = t; }
  };
  const tituloSemCliente = () => {
    const base = TITULO_BASE[sel.value] || 'Tarefa';
    if (!cSel.value && (!titulo.value || titulo.dataset.auto === titulo.value)) { titulo.value = ''; delete titulo.dataset.auto; titulo.placeholder = `Ex.: ${base} · nome do cliente`; }
  };

  const montar = () => {
    const antes = {};
    caixaP.querySelectorAll('[data-rot]').forEach((el) => { if (el.value && el.dataset.auto !== el.value) antes[norm(el.dataset.rot)] = el.value; });
    campos = camposDoModelo(func(sel.value).modelo_pedido);
    caixaP.innerHTML = htmlCampos(campos) || '<p class="aviso">Este FuncionArIo não tem padrão: escreva em Mais detalhes.</p>';
    caixaP.querySelectorAll('[data-rot]').forEach((el) => { const v = antes[norm(el.dataset.rot)]; if (v) el.value = v; });
    ligarChips(caixaP);
    caixaP.querySelectorAll('.ia-chips + input').forEach((i) => i._marcar?.());
    autoPreencher(); tituloSemCliente();
  };
  const mostrarCampos = () => {
    camposC.hidden = !cSel.value;
    dica.textContent = cSel.value === 'novo' ? 'Vai ser salvo em Clientes → Orçamentários.' : cSel.value ? 'Preencha só o que mudou: o resto do cadastro fica como está.' : '';
    autoPreencher(); tituloSemCliente();
  };
  sel.onchange = () => { if (COMERCIAL.includes(sel.value) && !cSel.value) { cSel.value = 'novo'; camposC.hidden = false; } montar(); mostrarCampos(); };
  cSel.onchange = mostrarCampos;
  camposC.addEventListener('input', autoPreencher);
  camposC.addEventListener('click', (e) => { if (e.target.closest('.ia-chip')) autoPreencher(); });
  titulo.addEventListener('input', () => delete titulo.dataset.auto);
  caixaP.addEventListener('input', (e) => { if (e.target.dataset) delete e.target.dataset.auto; });

  // Texto livre: transforma os campos em texto (e volta, se quiser).
  const btnModo = form.querySelector('[data-modo]'), blocoLivre = form.querySelector('.ia-livre'), extra = form.querySelector('.ia-extra');
  btnModo.onclick = () => {
    livre = !livre;
    if (livre) {
      const ex = form.querySelector('[name=extra]').value.trim();
      form.querySelector('[name=pedido_livre]').value = textoDoPedido(campos, caixaP) + (ex ? `\nMais detalhes: ${ex}` : '');
    }
    caixaP.hidden = livre; extra.hidden = livre; blocoLivre.hidden = !livre;
    caixaP.querySelectorAll('[required]').forEach((el) => (el.disabled = livre));
    btnModo.textContent = livre ? 'VOLTAR AOS CAMPOS' : 'ESCREVER EM TEXTO LIVRE';
  };

  if (COMERCIAL.includes(funcId)) { cSel.value = 'novo'; }
  montar(); mostrarCampos();
}

function abrir(t, depois) {
  const f = func(t.funcionario_id);
  const links = Array.isArray(t.links) ? t.links.filter((l) => /^https:\/\//i.test(l?.url || '')) : [];
  const { fundo, fechar } = janela({
    titulo: t.titulo,
    largura: 860,
    corpo: `
      <div class="ia-func-topo">${avatar(f, 48)}<div><h3>${esc(f.nome)}</h3><p class="ia-cargo">${esc(f.cargo)} · ${selo(t.status)}${t.rodada > 1 ? ` · ${t.rodada}ª rodada` : ''}</p></div></div>
      ${t.clientes ? `<p class="aviso"><strong>${t.clientes.status === 'lead' ? 'Orçamentário' : 'Cliente'}:</strong> ${esc(t.clientes.nome)} · veja o cadastro em Clientes</p>` : ''}
      <details ${t.resultado ? '' : 'open'}><summary><strong>Pedido</strong> · ${quando(t.criado_em)} · ${esc(nomeMembro(t.criado_por))}</summary><div class="ia-texto">${md(t.pedido)}</div></details>
      ${t.proposta_id ? `<p class="aviso"><strong>Virou o orçamento nº ${String(t.proposta_id).padStart(4, '0')}</strong> em Vendas → Propostas, ligado ao cadastro do cliente.</p>` : (t.dados?.orcamento && t.status === 'pronta' && t.cliente_id ? '<p class="aviso">Ao aprovar, esta proposta vira um orçamento em Vendas → Propostas, já ligado ao cliente.</p>' : '')}
      ${t.comentario ? `<div class="ia-comentario"><strong>Último comentário:</strong> ${esc(t.comentario)}</div>` : ''}
      ${links.length ? `<div class="ia-links">${links.map((l) => `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.titulo || 'Abrir')} ↗</a>`).join('')}</div>` : ''}
      ${t.resultado ? `<div class="ia-texto ia-resultado">${md(t.resultado)}</div>` : `<p class="aviso">${t.status === 'em_andamento' ? `${esc(f.nome)} está trabalhando nesta tarefa agora.` : 'Ainda sem resultado. A fila é trabalhada de hora em hora.'}</p>`}
      ${['pronta', 'erro'].includes(t.status) ? `<label class="campo">COMENTÁRIO PARA DEVOLVER<textarea name="comentario" rows="3" maxlength="2000" placeholder="O que precisa mudar?"></textarea></label>` : ''}
      <div class="ia-acoes">
        ${t.status === 'pronta' ? '<button type="button" class="btn principal" data-acao="aprovar">APROVAR</button>' : ''}
        ${['pronta', 'erro'].includes(t.status) ? '<button type="button" class="btn" data-acao="devolver">DEVOLVER COM COMENTÁRIO</button>' : ''}
        ${t.resultado ? '<button type="button" class="btn" data-copiar>COPIAR RESULTADO</button>' : ''}
        ${['na_fila', 'pronta', 'erro'].includes(t.status) ? '<button type="button" class="btn" data-acao="cancelar">CANCELAR TAREFA</button>' : ''}
      </div>`,
  });
  fundo.querySelector('[data-copiar]')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(t.resultado); aviso('Resultado copiado.'); } catch { aviso('Não foi possível copiar.', true); }
  });
  fundo.querySelectorAll('[data-acao]').forEach((b) => (b.onclick = async () => {
    const acao = b.dataset.acao;
    const comentario = fundo.querySelector('[name=comentario]')?.value?.trim() || null;
    if (acao === 'devolver' && !comentario) return aviso('Escreva o que precisa mudar antes de devolver.', true);
    if (acao === 'cancelar' && !confirm('Cancelar esta tarefa?')) return;
    b.disabled = true;
    try {
      checar(await sb.rpc('ia_decidir', { p_id: t.id, p_acao: acao, p_comentario: comentario }));
      aviso({ aprovar: 'Tarefa aprovada.', devolver: `Devolvida para ${f.nome}.`, cancelar: 'Tarefa cancelada.' }[acao]);
      fechar(); depois();
    } catch (e) { aviso(e.message, true); b.disabled = false; }
  }));
}
