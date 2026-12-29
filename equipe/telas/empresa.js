// Empresa de IA: o escritório dos FuncionArIos. A equipe delega tarefas; uma tarefa agendada do Claude passa pela
// fila a cada hora, executa com a skill bk-empresa-ia e grava o resultado aqui. Nada sai para cliente sem aprovação.
import { sb, esc, aviso, nomeMembro, membros, estado } from '../nucleo.js';
import { moldar, janela, val, checar } from './comum.js';

const SETORES = {
  gestao: 'Térreo · Gestão', comercial: '1º andar · Comercial', conteudo: '2º andar · Conteúdo e redes',
  audiovisual: '3º andar · Audiovisual', sites: '4º andar · Sites e sistemas', qualidade: '5º andar · Qualidade',
};
const STATUS = {
  na_fila: ['Na fila', '#5E5850'], em_andamento: ['Trabalhando', '#E47800'], pronta: ['Pronta para aprovar', '#23415E'],
  aprovada: ['Aprovada', '#2F6B45'], cancelada: ['Cancelada', '#8C857C'], erro: ['Precisa de ajuda', '#A33A2B'],
};
const PRIORIDADE = { baixa: 'Baixa', normal: 'Normal', urgente: 'Urgente' };
let aba = 'escritorio';
let filtro = 'abertas';
let funcs = [];
let foco = null;

const iniciais = (n) => String(n).split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const avatar = (f, tam = 56) => `<span class="ia-avatar" style="--c:${esc(f.cor)};width:${tam}px;height:${tam}px;font-size:${Math.round(tam * 0.36)}px" aria-hidden="true">${esc(iniciais(f.nome))}</span>`;
const selo = (s) => `<span class="selo" style="background:${STATUS[s]?.[1] || '#5E5850'}">${esc(STATUS[s]?.[0] || s)}</span>`;
const quando = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const func = (id) => funcs.find((f) => f.id === id) || { nome: id, cargo: '', cor: '#5E5850' };

/** Markdown simples e seguro: tudo é escapado antes; links só http(s). */
function md(texto) {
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
      abas: { escritorio: 'Escritório', tarefas: 'Tarefas', padroes: 'Padrões dos pedidos', como: 'Como funciona' }, aba,
      aoTrocar: (a) => { aba = a; desenhar(); },
    });
    ({ escritorio, tarefas, padroes, como })[aba](caixa).catch((e) => { console.error(e); caixa.innerHTML = `<div class="perg"><div class="vazio">${esc(e.message)}</div></div>`; });
  };
  funcs = await sb.from('ia_funcionarios').select('*').eq('ativo', true).order('ordem').then(checar);
  membros().catch(() => {});
  desenhar();

  async function escritorio(caixa) {
    const abertas = await sb.from('ia_tarefas').select('id, funcionario_id, status, titulo').in('status', ['na_fila', 'em_andamento', 'pronta', 'erro']).then(checar);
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
        </section>`).join('')}`;
    caixa.querySelectorAll('[data-delegar]').forEach((b) => (b.onclick = () => delegar(b.dataset.delegar, desenhar)));
    caixa.querySelectorAll('[data-ver-func]').forEach((b) => (b.onclick = () => { aba = 'tarefas'; filtro = 'pronta'; desenhar(); }));
    caixa.querySelectorAll('[data-padrao]').forEach((b) => (b.onclick = () => { aba = 'padroes'; foco = b.dataset.padrao; desenhar(); }));
  }

  async function padroes(caixa) {
    const admin = !!estado.perfil?.admin_bk;
    caixa.innerHTML = `
      <p class="aviso">Cada FuncionArIo tem um modelo de pedido que já aparece preenchido quando você delega. Troque os trechos entre [colchetes] pelo que vale para a tarefa. ${admin ? 'Aqui você muda o modelo de cada um; "Restaurar original" volta ao texto de fábrica.' : 'Só o administrador da BK edita os modelos.'}</p>
      <div class="ia-padroes">${funcs.map((f) => `
        <section class="perg moldura" id="padrao-${esc(f.id)}"><div class="corpo">
          <div class="ia-func-topo">${avatar(f, 44)}<div><h3>${esc(f.nome)}</h3><p class="ia-cargo">${esc(f.cargo)} · ${esc(f.fluxo)}</p></div></div>
          <label class="campo">MODELO DO PEDIDO<textarea rows="8" maxlength="4000" data-modelo="${esc(f.id)}" ${admin ? '' : 'readonly'}>${esc(f.modelo_pedido || '')}</textarea></label>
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
        <li><strong>Você delega.</strong> Escolha um FuncionArIo (ou deixe com a Helena, que decide quem faz), escreva o pedido com o máximo de detalhes e envie.</li>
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

async function delegar(funcId, depois) {
  const { data: clientes } = await sb.rpc('ia_lista_clientes');
  const lista = clientes || [];
  const rotulo = (c) => `${c.nome}${c.contato ? ' · ' + c.contato : ''} (${c.status === 'lead' ? 'orçamentário' : 'cliente'})`;
  const { form } = janela({
    titulo: 'Delegar tarefa',
    largura: 640,
    corpo: `
      <label class="campo">FUNCIONÁRIO<select name="funcionario" required>
        ${funcs.map((f) => `<option value="${esc(f.id)}" ${f.id === funcId ? 'selected' : ''}>${esc(f.nome)} · ${esc(f.cargo)}${f.id === 'gestora' ? ' (decide quem faz)' : ''}</option>`).join('')}
      </select></label>
      <label class="campo">TÍTULO<input name="titulo" required minlength="3" maxlength="140" placeholder="Ex.: Proposta para a LucasCell"></label>
      <label class="campo">PEDIDO<textarea name="pedido" required minlength="3" maxlength="8000" rows="10" placeholder="O que precisa ser feito, para quem, prazo, o que o cliente já tem, links de referência…">${esc(func(funcId).modelo_pedido || '')}</textarea></label>
      <p class="aviso">O pedido já vem com o padrão de quem vai fazer: troque o que está entre [colchetes]. <button type="button" class="btn" data-usar-padrao style="min-height:30px;padding:0 10px">USAR O PADRÃO DE NOVO</button></p>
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
            <label class="campo">WHATSAPP<input name="c_telefone" maxlength="30" placeholder="(27) 90000-0000"></label>
            <label class="campo">E-MAIL<input name="c_email" type="email" maxlength="200"></label>
          </div>
          <div class="linha">
            <label class="campo">RAMO<input name="c_segmento" maxlength="120" placeholder="Ex.: assistência técnica"></label>
            <label class="campo">CIDADE<input name="c_cidade" maxlength="120"></label>
            <label class="campo" style="max-width:90px">UF<input name="c_uf" maxlength="2" value="ES"></label>
          </div>
          <div class="linha">
            <label class="campo">MOMENTO<input name="c_momento" maxlength="200" placeholder="Acabou de abrir, vai inaugurar em…"></label>
            <label class="campo">ORIGEM<select name="c_origem"><option value=""></option>${ORIGENS.map((o) => `<option>${o}</option>`).join('')}</select></label>
          </div>
          <label class="campo">OBJETIVO<input name="c_objetivo" maxlength="500" placeholder="Aparecer no Google, vender mais, encher a inauguração…"></label>
          <p class="aviso ia-cliente-dica"></p>
        </div>
      </fieldset>
      <label class="campo" style="max-width:220px">PRIORIDADE<select name="prioridade">${Object.entries(PRIORIDADE).map(([k, n]) => `<option value="${k}" ${k === 'normal' ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <p class="aviso">A fila é trabalhada de hora em hora, em horário comercial. Não coloque senhas nem tokens no pedido.</p>`,
    botao: 'DELEGAR',
    salvar: async (fd) => {
      const pedido = val(fd, 'pedido') || '';
      if (/\[[^\]\n]{2,80}\]/.test(pedido) && pedido === func(val(fd, 'funcionario')).modelo_pedido) throw new Error('Preencha os campos entre [colchetes] antes de delegar.');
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
      else
        aviso(`Tarefa entregue para ${func(val(fd, 'funcionario')).nome}.`);
      return true;
    },
    depois,
  });
  const sel = form.querySelector('[name=funcionario]'), ta = form.querySelector('[name=pedido]');
  let ultimo = func(funcId).modelo_pedido || '';
  const aplicar = (forcar) => {
    const novo = func(sel.value).modelo_pedido || '';
    if (forcar || !ta.value.trim() || ta.value === ultimo) ta.value = novo;
    ultimo = novo;
  };
  sel.onchange = () => { aplicar(false); if (COMERCIAL.includes(sel.value) && !cSel.value) { cSel.value = 'novo'; mostrarCampos(); } };
  const cSel = form.querySelector('[name=cliente_sel]'), campos = form.querySelector('.ia-cliente-campos'), dica = form.querySelector('.ia-cliente-dica');
  const mostrarCampos = () => {
    campos.hidden = !cSel.value;
    dica.textContent = cSel.value === 'novo' ? 'Vai ser salvo em Clientes → Orçamentários.' : cSel.value ? 'Preencha só o que mudou: o resto do cadastro fica como está.' : '';
  };
  cSel.onchange = mostrarCampos;
  if (COMERCIAL.includes(funcId)) { cSel.value = 'novo'; mostrarCampos(); }
  form.querySelector('[data-usar-padrao]').onclick = () => { if (ta.value === ultimo || confirm('Trocar o texto atual pelo padrão?')) aplicar(true); };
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
