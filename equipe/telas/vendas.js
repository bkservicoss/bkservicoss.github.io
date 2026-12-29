// Vendas: funil de oportunidades (kanban), propostas comerciais com impressão, pedidos dos sites,
// catálogo interno de serviços e metas com comissão. Cada pessoa vê só os módulos das equipes dela.
import { sb, esc, reais, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo, membros, nomeMembro, modulosDe } from '../nucleo.js';
import { prospeccao } from './prospeccao.js';
import { moldar, seletorFiltro, comFiltro, filtroModulo, campoModulo, janela, val, num, checar, baixarCSV, opcoesMembros, euMesmo, primeiroDoMes, ultimoDoMes } from './comum.js';

const AREA = 'vendas';
export const ETAPAS = {
  novo: { nome: 'Novo contato', prob: 10, cor: '#5E5850' },
  qualificacao: { nome: 'Qualificação', prob: 25, cor: '#23415E' },
  proposta: { nome: 'Proposta enviada', prob: 50, cor: '#8A5A00' },
  negociacao: { nome: 'Negociação', prob: 75, cor: '#A85400' },
  ganho: { nome: 'Ganho', prob: 100, cor: '#2F6B45' },
  perdido: { nome: 'Perdido', prob: 0, cor: '#B3261E' },
};
const MOTIVOS = ['Preço', 'Prazo', 'Escolheu concorrente', 'Sem orçamento', 'Sem resposta', 'Projeto adiado', 'Outro'];
const ST_PROP = { rascunho: ['Rascunho', '#5E5850'], enviada: ['Enviada', '#8A5A00'], aceita: ['Aceita', '#2F6B45'], recusada: ['Recusada', '#B3261E'] };
const ST_PED = { novo: ['Novo', '#E47800'], respondido: ['Respondido', '#23415E'], fechado: ['Fechado', '#2F6B45'], arquivado: ['Arquivado', '#5E5850'] };

let aba = 'funil';
let soMeus = false;

export async function mostrar(alvo) {
  const abas = { funil: 'FUNIL', prospeccao: 'PROSPECÇÃO', propostas: 'PROPOSTAS', pedidos: 'PEDIDOS DOS SITES', catalogo: 'CATÁLOGO DE SERVIÇOS', metas: 'METAS E COMISSÕES' };
  const caixa = moldar(alvo, {
    titulo: 'Vendas', destaque: '· comercial', sub: 'Da prospecção ao fechamento: empresas novas da região, funil, propostas, pedidos dos sites e metas.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  await membros();
  await ({ funil, prospeccao, propostas, pedidos, catalogo, metas })[aba](caixa, () => mostrar(alvo));
}

const clientesDaArea = async () => checar(await comFiltro(sb.from('clientes').select('id, nome, empresa, email, telefone, modulo'), AREA).order('nome'));
const opcoesClientes = (lista, atual) => '<option value="">—</option>' + lista.map((c) => `<option value="${c.id}" ${c.id === atual ? 'selected' : ''}>${esc(c.nome)}${c.empresa ? ' · ' + esc(c.empresa) : ''} (${MODULOS[c.modulo].curto})</option>`).join('');

// ---------------- funil ----------------
async function funil(caixa, recarregar) {
  let q = comFiltro(sb.from('oportunidades').select('*, clientes(nome, empresa)'), AREA).order('atualizado_em', { ascending: false });
  if (soMeus) q = q.eq('responsavel', euMesmo());
  const lista = checar(await q);
  const ini = primeiroDoMes(hojeISO()), fim = ultimoDoMes(hojeISO());
  const abertas = lista.filter((o) => !['ganho', 'perdido'].includes(o.etapa));
  const ganhasMes = lista.filter((o) => o.etapa === 'ganho' && (o.fechado_em || '') >= ini && (o.fechado_em || '') <= fim);
  const fechadasMes = lista.filter((o) => ['ganho', 'perdido'].includes(o.etapa) && (o.fechado_em || '') >= ini && (o.fechado_em || '') <= fim);
  const soma = (a, f = (o) => Number(o.valor)) => a.reduce((s, o) => s + f(o), 0);
  caixa.innerHTML = `
  <div class="kpis">
    <div class="perg kpi"><span>EM ABERTO</span><strong>${reais(soma(abertas))}</strong><small>${abertas.length} oportunidade(s)</small></div>
    <div class="perg kpi"><span>PREVISÃO PONDERADA</span><strong>${reais(soma(abertas, (o) => Number(o.valor) * o.probabilidade / 100))}</strong><small>valor × probabilidade</small></div>
    <div class="perg kpi"><span>GANHO NO MÊS</span><strong>${reais(soma(ganhasMes))}</strong><small>${ganhasMes.length} negócio(s)</small></div>
    <div class="perg kpi"><span>TAXA DE CONVERSÃO</span><strong>${fechadasMes.length ? Math.round(ganhasMes.length / fechadasMes.length * 100) : 0}%</strong><small>fechados no mês</small></div>
  </div>
  <section class="perg moldura"><div class="faixa">FUNIL DE VENDAS <span style="display:flex;gap:8px"><button class="btn" id="exp">EXPORTAR CSV</button><button class="btn principal" id="nova" style="min-height:36px">+ NOVA OPORTUNIDADE</button></span></div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}
      <label class="chip" style="flex:0 0 auto;display:flex;gap:6px;align-items:center"><input type="checkbox" id="meus" ${soMeus ? 'checked' : ''}> Só as minhas</label>
      <p class="aviso" style="flex:3 1 300px">Arraste os cartões entre as colunas ou clique para editar.</p></div>
    <div class="kanban">${Object.entries(ETAPAS).map(([k, e]) => {
      const itens = lista.filter((o) => o.etapa === k);
      return `<div class="kanban-coluna" data-etapa="${k}"><div class="kanban-topo" style="border-top-color:${e.cor}"><strong>${e.nome}</strong><small>${itens.length} · ${reais(soma(itens))}</small></div>
        ${itens.map((o) => `<article class="kanban-cartao" draggable="true" data-id="${o.id}" tabindex="0">
          <div style="display:flex;justify-content:space-between;gap:6px">${seloModulo(o.modulo)}<small class="sub">${o.probabilidade}%</small></div>
          <strong>${esc(o.titulo)}</strong><span class="sub">${esc(o.clientes?.nome || 'Sem cliente')}</span>
          <div style="display:flex;justify-content:space-between"><strong>${reais(o.valor)}</strong><small class="sub">${esc(nomeMembro(o.responsavel).split(' ')[0])}${o.previsao ? ' · ' + dataBR(o.previsao) : ''}</small></div>
        </article>`).join('')}</div>`;
    }).join('')}</div>
  </div></section>`;
  caixa.querySelector('#meus').onchange = (e) => { soMeus = e.target.checked; recarregar(); };
  caixa.querySelector('#nova').onclick = () => editarOp(null, recarregar);
  caixa.querySelector('#exp').onclick = () => baixarCSV('oportunidades', ['Módulo', 'Título', 'Cliente', 'Etapa', 'Valor', 'Probabilidade', 'Previsão', 'Responsável', 'Origem', 'Motivo da perda'],
    lista.map((o) => [MODULOS[o.modulo].nome, o.titulo, o.clientes?.nome, ETAPAS[o.etapa].nome, String(o.valor).replace('.', ','), o.probabilidade, o.previsao, nomeMembro(o.responsavel), o.origem, o.motivo_perda]));
  caixa.querySelectorAll('.kanban-cartao').forEach((el) => {
    const o = lista.find((x) => x.id === Number(el.dataset.id));
    el.onclick = () => editarOp(o, recarregar);
    el.onkeydown = (e) => { if (e.key === 'Enter') editarOp(o, recarregar); };
    el.ondragstart = (e) => { e.dataTransfer.setData('text/plain', el.dataset.id); el.classList.add('arrastando'); };
    el.ondragend = () => el.classList.remove('arrastando');
  });
  caixa.querySelectorAll('.kanban-coluna').forEach((col) => {
    col.ondragover = (e) => { e.preventDefault(); col.classList.add('sobre'); };
    col.ondragleave = () => col.classList.remove('sobre');
    col.ondrop = async (e) => {
      e.preventDefault(); col.classList.remove('sobre');
      const o = lista.find((x) => x.id === Number(e.dataTransfer.getData('text/plain')));
      if (!o || o.etapa === col.dataset.etapa) return;
      if (col.dataset.etapa === 'perdido') return editarOp({ ...o, etapa: 'perdido' }, recarregar);
      await moverEtapa(o, col.dataset.etapa);
      recarregar();
    };
  });
}

async function moverEtapa(o, etapa, extra = {}) {
  const fechado = ['ganho', 'perdido'].includes(etapa);
  try {
    checar(await sb.from('oportunidades').update({ etapa, probabilidade: ETAPAS[etapa].prob, fechado_em: fechado ? hojeISO() : null, atualizado_em: new Date().toISOString(), ...extra }).eq('id', o.id));
    if (etapa === 'ganho' && o.cliente_id) await sb.from('clientes').update({ status: 'ativo', contratado_em: new Date().toISOString().slice(0, 10), servico_contratado: o.titulo }).eq('id', o.cliente_id).eq('status', 'lead');
    aviso(etapa === 'ganho' ? 'Negócio ganho. Que venha o próximo.' : `Movida para ${ETAPAS[etapa].nome}.`);
  } catch (e) { aviso(e.message, true); }
}

export async function editarOp(o, recarregar, preenchido = {}) {
  const clientes = await clientesDaArea();
  const v = { ...preenchido, ...(o || {}) };
  const j = janela({
    titulo: o?.id ? `OPORTUNIDADE · ${o.titulo}` : 'NOVA OPORTUNIDADE', largura: 620,
    corpo: `${campoModulo(AREA, v.modulo)}
      <label class="campo">TÍTULO<input name="titulo" required maxlength="160" value="${esc(v.titulo || '')}" placeholder="Ex.: Vídeo institucional da associação"></label>
      <label class="campo">CLIENTE<select name="cliente_id">${opcoesClientes(clientes, v.cliente_id)}</select></label>
      <div class="linha"><label class="campo">ETAPA<select name="etapa">${Object.entries(ETAPAS).map(([k, e]) => `<option value="${k}" ${k === (v.etapa || 'novo') ? 'selected' : ''}>${e.nome}</option>`).join('')}</select></label>
        <label class="campo">VALOR (R$)<input name="valor" inputmode="decimal" value="${v.valor != null ? String(v.valor).replace('.', ',') : ''}" placeholder="0,00"></label>
        <label class="campo">PROBABILIDADE (%)<input name="probabilidade" type="number" min="0" max="100" value="${v.probabilidade ?? ''}" placeholder="pela etapa"></label></div>
      <div class="linha"><label class="campo">PREVISÃO DE FECHAMENTO<input name="previsao" type="date" value="${v.previsao || ''}"></label>
        <label class="campo">ORIGEM<input name="origem" maxlength="80" value="${esc(v.origem || '')}" placeholder="Site, indicação, Instagram…"></label></div>
      <label class="campo">RESPONSÁVEL<select name="responsavel">${opcoesMembros(estado.membros || [], v.responsavel || euMesmo())}</select></label>
      <label class="campo">MOTIVO DA PERDA (se perdida)<select name="motivo_perda"><option value=""></option>${MOTIVOS.map((m) => `<option ${m === v.motivo_perda ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      ${o?.id ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-proposta>CRIAR PROPOSTA</button><button type="button" class="btn perigo" data-excluir>EXCLUIR</button></div>` : ''}`,
    salvar: async (fd) => {
      const etapa = val(fd, 'etapa');
      if (etapa === 'perdido' && !val(fd, 'motivo_perda')) throw new Error('Informe o motivo da perda: ajuda a vender melhor da próxima vez.');
      const prob = val(fd, 'probabilidade');
      const dados = {
        modulo: val(fd, 'modulo'), titulo: val(fd, 'titulo'), cliente_id: val(fd, 'cliente_id') ? Number(val(fd, 'cliente_id')) : null,
        etapa, valor: num(fd, 'valor') || 0, probabilidade: prob === null ? ETAPAS[etapa].prob : Number(prob),
        previsao: val(fd, 'previsao'), origem: val(fd, 'origem'), responsavel: val(fd, 'responsavel'), motivo_perda: val(fd, 'motivo_perda'),
        fechado_em: ['ganho', 'perdido'].includes(etapa) ? (o?.fechado_em || hojeISO()) : null, atualizado_em: new Date().toISOString(),
        pedido_site: v.pedido_site || null,
      };
      if (o?.id) checar(await sb.from('oportunidades').update(dados).eq('id', o.id));
      else checar(await sb.from('oportunidades').insert({ ...dados, criado_por: euMesmo() }));
      aviso('Oportunidade salva.');
      return true;
    },
    depois: recarregar,
  });
  j.form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
    if (!confirm('Excluir esta oportunidade?')) return;
    try { checar(await sb.from('oportunidades').delete().eq('id', o.id)); aviso('Excluída.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
  });
  j.form.querySelector('[data-proposta]')?.addEventListener('click', () => { j.fechar(); editarProposta(null, recarregar, { modulo: o.modulo, titulo: o.titulo, cliente_id: o.cliente_id, oportunidade_id: o.id, itens: [{ descricao: o.titulo, qtd: 1, valor: Number(o.valor) }] }); });
}

// ---------------- propostas ----------------
const MOTIVOS_RECUSA = { preco: 'Preço acima do esperado', prazo: 'Prazo de entrega', concorrencia: 'Fechou com a concorrência', escopo: 'Escopo não atendia', sem_orcamento: 'Sem verba no momento', sem_resposta: 'Sem retorno do cliente', adiado: 'Projeto adiado', outro: 'Outro' };
async function propostas(caixa, recarregar) {
  const lista = checar(await comFiltro(sb.from('propostas').select('*, clientes(nome, empresa)'), AREA).order('criado_em', { ascending: false }));
  const soma = (st) => lista.filter((p) => p.status === st).reduce((s, p) => s + Number(p.total), 0);
  caixa.innerHTML = `
  <div class="kpis">
    <div class="perg kpi"><span>ENVIADAS</span><strong>${reais(soma('enviada'))}</strong><small>aguardando resposta</small></div>
    <div class="perg kpi"><span>ACEITAS</span><strong>${reais(soma('aceita'))}</strong><small>${lista.filter((p) => p.status === 'aceita').length} proposta(s)</small></div>
    <div class="perg kpi"><span>RASCUNHOS</span><strong>${lista.filter((p) => p.status === 'rascunho').length}</strong><small>para revisar e enviar</small></div>
  </div>
  ${(() => { const perdas = lista.filter((p) => p.status === 'recusada' && p.motivo_recusa); if (!perdas.length) return '';
    const cont = Object.entries(perdas.reduce((a, p) => ((a[p.motivo_recusa] = (a[p.motivo_recusa] || 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
    return `<section class="perg moldura"><div class="faixa">MOTIVOS DE PERDA (${perdas.length})</div><div class="corpo" style="display:flex;gap:8px;flex-wrap:wrap">${cont.map(([k, n]) => `<span class="selo" style="background:#5E5850">${esc(MOTIVOS_RECUSA[k])}: ${n}</span>`).join('')}</div></section>`; })()}
  <section class="perg moldura"><div class="faixa">PROPOSTAS COMERCIAIS <button class="btn principal" id="nova" style="min-height:36px">+ NOVA PROPOSTA</button></div><div class="corpo">
    <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
    <div class="tabela-caixa"><table><thead><tr><th>Nº</th><th>MÓDULO</th><th>TÍTULO</th><th>CLIENTE</th><th>TOTAL</th><th>VALIDADE</th><th>SITUAÇÃO</th><th></th></tr></thead><tbody>
    ${lista.map((p) => `<tr data-id="${p.id}"><td>${String(p.id).padStart(4, '0')}</td><td>${seloModulo(p.modulo)}</td><td>${esc(p.titulo)}</td><td>${esc(p.clientes?.nome || '—')}</td>
      <td>${reais(p.total)}</td><td class="${p.status === 'enviada' && p.validade && p.validade < hojeISO() ? 'ruim' : ''}">${dataBR(p.validade)}</td>
      <td><span class="selo" style="background:${ST_PROP[p.status][1]}">${ST_PROP[p.status][0]}</span></td>
      <td style="white-space:nowrap"><button class="btn" data-acao="editar">Editar</button> <button class="btn" data-acao="imprimir">Imprimir / PDF</button></td></tr>`).join('')
      || '<tr><td colspan="8" class="vazio">Nenhuma proposta ainda.</td></tr>'}
    </tbody></table></div>
    <p class="aviso">Ao marcar uma proposta como <strong>Aceita</strong>, a oportunidade ligada vira Ganha e o painel oferece lançar o valor em Contas a receber.</p>
  </div></section>`;
  caixa.querySelector('#nova').onclick = () => editarProposta(null, recarregar);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const p = lista.find((x) => x.id === Number(tr.dataset.id));
    tr.querySelector('[data-acao="editar"]').onclick = () => editarProposta(p, recarregar);
    tr.querySelector('[data-acao="imprimir"]').onclick = () => imprimirProposta(p);
  });
}

async function editarProposta(p, recarregar, base = {}) {
  const [clientes, servicos] = await Promise.all([clientesDaArea(), comFiltro(sb.from('servicos').select('*').eq('ativo', true), AREA).order('nome').then(checar)]);
  const v = { validade: new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10), condicoes: 'Pagamento: 50% na aprovação e 50% na entrega.\nPrazo de execução combinado após a aprovação.', itens: [{ descricao: '', qtd: 1, valor: 0 }], ...base, ...(p || {}) };
  const linhaItem = (it = {}) => `<div class="linha item-prop" style="align-items:flex-end">
    <label class="campo" style="flex:4 1 220px">ITEM<input data-c="descricao" list="lista-servicos" maxlength="200" value="${esc(it.descricao || '')}"></label>
    <label class="campo" style="max-width:90px">QTD<input data-c="qtd" type="number" min="1" step="1" value="${it.qtd || 1}"></label>
    <label class="campo" style="max-width:140px">VALOR UNIT.<input data-c="valor" inputmode="decimal" value="${it.valor ? String(it.valor).replace('.', ',') : ''}"></label>
    <button type="button" class="btn perigo" data-remover style="flex:0 0 auto" aria-label="Remover item">✕</button></div>`;
  const j = janela({
    titulo: p ? `PROPOSTA Nº ${String(p.id).padStart(4, '0')}` : 'NOVA PROPOSTA', largura: 760,
    corpo: `${campoModulo(AREA, v.modulo)}
      <datalist id="lista-servicos">${servicos.map((s) => `<option value="${esc(s.nome)}" data-preco="${s.preco_referencia || ''}">`).join('')}</datalist>
      <label class="campo">TÍTULO<input name="titulo" required maxlength="160" value="${esc(v.titulo || '')}"></label>
      <div class="linha"><label class="campo" style="flex:2 1 240px">CLIENTE<select name="cliente_id">${opcoesClientes(clientes, v.cliente_id)}</select></label>
        <label class="campo">VALIDADE<input name="validade" type="date" value="${v.validade || ''}"></label>
        <label class="campo">SITUAÇÃO<select name="status">${Object.entries(ST_PROP).map(([k, [n]]) => `<option value="${k}" ${k === (v.status || 'rascunho') ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="linha motivo-perda" ${v.status === 'recusada' ? '' : 'hidden'}>
        <label class="campo">MOTIVO DA PERDA<select name="motivo_recusa"><option value=""></option>${Object.entries(MOTIVOS_RECUSA).map(([k, n]) => `<option value="${k}" ${k === v.motivo_recusa ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo" style="flex:2 1 260px">DETALHE<input name="motivo_detalhe" maxlength="500" value="${esc(v.motivo_detalhe || '')}" placeholder="Ex.: fechou com outra agência por valor menor"></label></div>
      <div id="itens">${(v.itens.length ? v.itens : [{}]).map(linhaItem).join('')}</div>
      <button type="button" class="btn" data-mais style="align-self:flex-start">+ ITEM</button>
      <div class="linha" style="align-items:flex-end"><label class="campo" style="max-width:180px">DESCONTO (R$)<input name="desconto" inputmode="decimal" value="${v.desconto ? String(v.desconto).replace('.', ',') : ''}"></label>
        <p style="margin:0;font-size:18px"><strong>Total: <span id="total-prop">R$ 0,00</span></strong></p></div>
      <label class="campo">CONDIÇÕES<textarea name="condicoes" rows="3" maxlength="2000">${esc(v.condicoes || '')}</textarea></label>`,
    salvar: async (fd, form) => {
      const itens = lerItens(form);
      if (!itens.length) throw new Error('Inclua pelo menos um item.');
      const desconto = num(fd, 'desconto') || 0;
      const total = Math.max(0, itens.reduce((s, i) => s + i.qtd * i.valor, 0) - desconto);
      if (val(fd, 'status') === 'recusada' && !val(fd, 'motivo_recusa')) throw new Error('Informe o motivo da perda.');
      const dados = { motivo_recusa: val(fd, 'status') === 'recusada' ? val(fd, 'motivo_recusa') : null, motivo_detalhe: val(fd, 'status') === 'recusada' ? val(fd, 'motivo_detalhe') : null, modulo: val(fd, 'modulo'), titulo: val(fd, 'titulo'), cliente_id: val(fd, 'cliente_id') ? Number(val(fd, 'cliente_id')) : null, validade: val(fd, 'validade'), status: val(fd, 'status'), itens, desconto, total, condicoes: val(fd, 'condicoes'), oportunidade_id: v.oportunidade_id || null, atualizado_em: new Date().toISOString() };
      const salvo = p ? checar(await sb.from('propostas').update(dados).eq('id', p.id).select().single()) : checar(await sb.from('propostas').insert({ ...dados, criado_por: euMesmo() }).select().single());
      if (dados.oportunidade_id) {
        const etapa = { enviada: 'proposta', aceita: 'ganho' }[dados.status];
        if (etapa) await sb.from('oportunidades').update({ etapa, probabilidade: ETAPAS[etapa].prob, valor: total, fechado_em: etapa === 'ganho' ? hojeISO() : null, atualizado_em: new Date().toISOString() }).eq('id', dados.oportunidade_id);
      }
      aviso('Proposta salva.');
      if (dados.status === 'aceita' && p?.status !== 'aceita' && modulosDe('financeiro').includes(dados.modulo)
        && confirm(`Lançar ${reais(total)} em Contas a receber do ${MODULOS[dados.modulo].curto}?`)) {
        checar(await sb.from('titulos').insert({ modulo: dados.modulo, tipo: 'receber', descricao: `Proposta nº ${String(salvo.id).padStart(4, '0')} · ${dados.titulo}`, cliente_id: dados.cliente_id, proposta_id: salvo.id, valor: total, vencimento: hojeISO(), criado_por: euMesmo() }));
        aviso('Lançado em Contas a receber.');
      }
      return true;
    },
    depois: recarregar,
  });
  const f = j.form;
  const atualizar = () => {
    const desconto = Number(String(f.elements.desconto.value || '0').replace(/\./g, '').replace(',', '.')) || 0;
    f.querySelector('#total-prop').textContent = reais(Math.max(0, lerItens(f).reduce((s, i) => s + i.qtd * i.valor, 0) - desconto));
  };
  const ligar = () => f.querySelectorAll('.item-prop').forEach((l) => {
    l.querySelector('[data-remover]').onclick = () => { l.remove(); atualizar(); };
    const d = l.querySelector('[data-c="descricao"]'), vv = l.querySelector('[data-c="valor"]');
    d.onchange = () => { const s = servicos.find((x) => x.nome === d.value); if (s && !vv.value && s.preco_referencia) { vv.value = String(s.preco_referencia).replace('.', ','); atualizar(); } };
  });
  f.querySelector('[data-mais]').onclick = () => { f.querySelector('#itens').insertAdjacentHTML('beforeend', linhaItem()); ligar(); };
  f.addEventListener('input', atualizar);
  f.elements.status.addEventListener('change', () => { f.querySelector('.motivo-perda').hidden = f.elements.status.value !== 'recusada'; });
  ligar(); atualizar();
}

function lerItens(form) {
  return [...form.querySelectorAll('.item-prop')].map((l) => ({
    descricao: l.querySelector('[data-c="descricao"]').value.trim(),
    qtd: Math.max(1, Number(l.querySelector('[data-c="qtd"]').value) || 1),
    valor: Number(String(l.querySelector('[data-c="valor"]').value || '0').replace(/\./g, '').replace(',', '.')) || 0,
  })).filter((i) => i.descricao);
}

async function imprimirProposta(p) {
  const [{ data: emp }, { data: cli }] = await Promise.all([
    sb.from('empresa').select('dados').eq('modulo', p.modulo).maybeSingle(),
    p.cliente_id ? sb.from('clientes').select('*').eq('id', p.cliente_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const e = emp?.dados || {};
  const cab = estado.textos.doc_cabecalho || '';
  const rod = estado.textos.doc_rodape || 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas';
  const w = window.open('', '_blank');
  if (!w) return aviso('Libere as janelas pop-up para imprimir.', true);
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Proposta ${String(p.id).padStart(4, '0')} · ${esc(p.titulo)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@1,800&family=Inter:wght@400;600&display=swap" rel="stylesheet">
  <style>body{font-family:Inter,sans-serif;color:#1A1A1A;margin:0;padding:40px;max-width:820px;margin:auto;font-size:11.5pt}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid #E47800;padding-bottom:14px}
  h1{font-family:Montserrat,sans-serif;font-style:italic;font-weight:800;margin:0;font-size:22pt}h2{font-family:Montserrat,sans-serif;font-style:italic;font-size:14pt;color:#A85400;margin:26px 0 8px}
  table{width:100%;border-collapse:collapse}th{background:#F5F1EB;text-align:left;padding:8px;font-size:10pt}td{padding:8px;border-bottom:1px solid #E6DED3}.d{text-align:right}
  .total{font-size:14pt;font-weight:600;text-align:right;margin-top:10px}footer{margin-top:40px;border-top:1px solid #E6DED3;padding-top:10px;font-size:9pt;color:#5E5850}
  @media print{body{padding:0}button{display:none}}</style></head><body>
  <header><div><h1>${esc(e.nome_fantasia || MODULOS[p.modulo].nome)}</h1><div style="color:#5E5850">${esc(e.slogan || '')}</div></div>
  <div style="text-align:right"><strong>PROPOSTA Nº ${String(p.id).padStart(4, '0')}</strong><br>${dataBR(p.criado_em)}${p.validade ? `<br>Válida até ${dataBR(p.validade)}` : ''}</div></header>
  ${cab ? `<p style="white-space:pre-wrap">${esc(cab)}</p>` : ''}
  <h2>Para</h2><div>${esc(cli?.nome || '—')}${cli?.empresa ? ' · ' + esc(cli.empresa) : ''}${cli?.documento ? '<br>' + esc(cli.documento) : ''}${cli?.email ? '<br>' + esc(cli.email) : ''}</div>
  <h2>${esc(p.titulo)}</h2>
  <table><thead><tr><th>Item</th><th class="d">Qtd</th><th class="d">Valor unit.</th><th class="d">Subtotal</th></tr></thead><tbody>
  ${(p.itens || []).map((i) => `<tr><td>${esc(i.descricao)}</td><td class="d">${i.qtd}</td><td class="d">${reais(i.valor)}</td><td class="d">${reais(i.qtd * i.valor)}</td></tr>`).join('')}</tbody></table>
  ${Number(p.desconto) ? `<p class="d">Desconto: ${reais(p.desconto)}</p>` : ''}<p class="total">Total: ${reais(p.total)}</p>
  ${p.condicoes ? `<h2>Condições</h2><p style="white-space:pre-wrap">${esc(p.condicoes)}</p>` : ''}
  <footer>${esc(rod)}<br>${esc([e.atendimento, e.whatsapp, e.email, e.site].filter(Boolean).join(' · '))}${e.cnpj ? '<br>CNPJ ' + esc(e.cnpj) : ''}</footer>
  <p style="text-align:center;margin-top:24px"><button onclick="print()">Imprimir ou salvar em PDF</button></p></body></html>`);
  w.document.close();
}

// ---------------- pedidos dos sites ----------------
let filtroPed = 'novo';
async function pedidos(caixa, recarregar) {
  const { data, error } = await sb.rpc('pedidos_site', { p_status: filtroPed || null });
  if (error) { caixa.innerHTML = `<p class="ruim">${esc(error.message)}</p>`; return; }
  const m = filtroModulo(AREA);
  const lista = (data || []).filter((x) => !m || x.modulo === m);
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">PEDIDOS DE ORÇAMENTO DOS SITES (${lista.length})</div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}
      <label class="campo" style="max-width:220px">SITUAÇÃO<select id="st"><option value="">Todas</option>${Object.entries(ST_PED).map(([k, [n]]) => `<option value="${k}" ${k === filtroPed ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <p class="aviso">Pedidos enviados pelo formulário de cada site. Transforme em oportunidade para acompanhar no funil.</p>
    ${lista.map((o) => `<details class="perg" data-k="${o.modulo}-${o.id}" style="padding:12px 14px"><summary style="cursor:pointer;display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      ${seloModulo(o.modulo)} <strong>${esc(o.nome)}</strong> · ${esc(o.servico)} <span class="selo" style="background:${ST_PED[o.status][1]}">${ST_PED[o.status][0]}</span><small class="sub" style="margin-left:auto">nº ${o.id} · ${new Date(o.criado_em).toLocaleString('pt-BR')}</small></summary>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
        <div class="sub">${esc([o.email, o.whatsapp, o.prazo ? 'Prazo: ' + o.prazo : ''].filter(Boolean).join(' · '))}</div>
        <p style="white-space:pre-wrap;margin:0">${esc(o.descricao)}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn principal" data-converter style="min-height:36px">VIRAR OPORTUNIDADE</button>
          <a class="btn" href="mailto:${esc(o.email)}?subject=${encodeURIComponent('Seu pedido de orçamento nº ' + o.id)}">RESPONDER POR E-MAIL</a>
          ${o.whatsapp ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/55${esc(o.whatsapp.replace(/\D/g, '').replace(/^55/, ''))}">WHATSAPP</a>` : ''}
          <select data-status class="entrada" style="max-width:180px">${Object.entries(ST_PED).map(([k, [n]]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${n}</option>`).join('')}</select>
        </div></div></details>`).join('') || '<p class="vazio">Nenhum pedido nesta situação.</p>'}
  </div></section>`;
  caixa.querySelector('#st').onchange = (e) => { filtroPed = e.target.value; recarregar(); };
  caixa.querySelectorAll('details[data-k]').forEach((d) => {
    const o = lista.find((x) => `${x.modulo}-${x.id}` === d.dataset.k);
    d.querySelector('[data-status]').onchange = async (e) => {
      const { error: er } = await sb.rpc('pedido_site_status', { p_modulo: o.modulo, p_id: o.id, p_status: e.target.value });
      if (er) return aviso(er.message, true);
      aviso('Situação atualizada.'); recarregar();
    };
    d.querySelector('[data-converter]').onclick = async () => {
      try {
        let cli = checar(await sb.from('clientes').select('id').eq('modulo', o.modulo).ilike('email', o.email).limit(1))[0];
        if (!cli) cli = checar(await sb.from('clientes').insert({ modulo: o.modulo, tipo: 'PF', nome: o.nome, email: o.email?.toLowerCase(), telefone: o.whatsapp, origem: 'Site', status: 'lead', responsavel: euMesmo(), criado_por: euMesmo() }).select('id').single());
        await sb.rpc('pedido_site_status', { p_modulo: o.modulo, p_id: o.id, p_status: 'respondido' });
        editarOp(null, recarregar, { modulo: o.modulo, titulo: `${o.servico} · ${o.nome}`, cliente_id: cli.id, origem: 'Site', etapa: 'qualificacao', pedido_site: `${o.modulo}-${o.id}` });
      } catch (e) { aviso(e.message, true); }
    };
  });
}

// ---------------- catálogo ----------------
async function catalogo(caixa, recarregar) {
  const lista = checar(await comFiltro(sb.from('servicos').select('*'), AREA).order('categoria').order('nome'));
  const admin = estado.perfil.admin_bk;
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">CATÁLOGO INTERNO DE SERVIÇOS ${admin ? '<button class="btn principal" id="novo" style="min-height:36px">+ NOVO SERVIÇO</button>' : ''}</div><div class="corpo">
    <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
    <p class="aviso">Preços de referência para montar propostas. São internos: os sites continuam sem mostrar preço.</p>
    <div class="tabela-caixa"><table><thead><tr><th>MÓDULO</th><th>SERVIÇO</th><th>CATEGORIA</th><th>UNIDADE</th><th>PREÇO DE REFERÊNCIA</th><th>SITUAÇÃO</th></tr></thead><tbody>
    ${lista.map((s) => `<tr data-id="${s.id}" class="${admin ? 'clicavel' : ''}"><td>${seloModulo(s.modulo)}</td><td><strong>${esc(s.nome)}</strong>${s.descricao ? `<br><small class="sub">${esc(s.descricao)}</small>` : ''}</td><td>${esc(s.categoria || '—')}</td><td>${esc(s.unidade)}</td><td>${s.preco_referencia != null ? reais(s.preco_referencia) : '—'}</td><td>${s.ativo ? 'Ativo' : 'Inativo'}</td></tr>`).join('')
      || '<tr><td colspan="6" class="vazio">Nenhum serviço no catálogo.</td></tr>'}
    </tbody></table></div></div></section>`;
  if (!admin) return;
  const editar = (s) => janela({
    titulo: s ? `SERVIÇO · ${s.nome}` : 'NOVO SERVIÇO',
    corpo: `${campoModulo(AREA, s?.modulo)}<label class="campo">NOME<input name="nome" required maxlength="120" value="${esc(s?.nome || '')}"></label>
      <div class="linha"><label class="campo">CATEGORIA<input name="categoria" maxlength="80" value="${esc(s?.categoria || '')}"></label><label class="campo">UNIDADE<input name="unidade" maxlength="40" value="${esc(s?.unidade || 'serviço')}"></label></div>
      <div class="linha"><label class="campo">PREÇO DE REFERÊNCIA (R$)<input name="preco" inputmode="decimal" value="${s?.preco_referencia != null ? String(s.preco_referencia).replace('.', ',') : ''}"></label>
      <label class="campo">SITUAÇÃO<select name="ativo"><option value="1">Ativo</option><option value="0" ${s && !s.ativo ? 'selected' : ''}>Inativo</option></select></label></div>
      <label class="campo">DESCRIÇÃO<textarea name="descricao" rows="2" maxlength="500">${esc(s?.descricao || '')}</textarea></label>`,
    salvar: async (fd) => {
      const dados = { modulo: val(fd, 'modulo'), nome: val(fd, 'nome'), categoria: val(fd, 'categoria'), unidade: val(fd, 'unidade') || 'serviço', preco_referencia: num(fd, 'preco'), ativo: fd.get('ativo') === '1', descricao: val(fd, 'descricao') };
      checar(s ? await sb.from('servicos').update(dados).eq('id', s.id) : await sb.from('servicos').insert(dados));
      aviso('Serviço salvo.'); return true;
    },
    depois: recarregar,
  });
  caixa.querySelector('#novo').onclick = () => editar(null);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => (tr.onclick = () => editar(lista.find((s) => s.id === Number(tr.dataset.id)))));
}

// ---------------- metas ----------------
let mesMeta = hojeISO().slice(0, 7);
async function metas(caixa, recarregar) {
  const ini = mesMeta + '-01', fim = ultimoDoMes(ini);
  const [ms, ganhos] = await Promise.all([
    comFiltro(sb.from('metas').select('*'), AREA).eq('mes', ini).then(checar),
    comFiltro(sb.from('oportunidades').select('modulo, responsavel, valor'), AREA).eq('etapa', 'ganho').gte('fechado_em', ini).lte('fechado_em', fim).then(checar),
  ]);
  const realizado = (m) => ganhos.filter((g) => g.modulo === m.modulo && g.responsavel === m.user_id).reduce((s, g) => s + Number(g.valor), 0);
  const admin = estado.perfil.admin_bk;
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">METAS DO MÊS ${admin ? '<button class="btn principal" id="nova" style="min-height:36px">+ DEFINIR META</button>' : ''}</div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}<label class="campo" style="max-width:200px">MÊS<input type="month" id="mes" value="${mesMeta}"></label></div>
    <div class="tabela-caixa"><table><thead><tr><th>MÓDULO</th><th>VENDEDOR</th><th>META</th><th>REALIZADO</th><th>ATINGIDO</th><th>COMISSÃO</th></tr></thead><tbody>
    ${ms.map((m) => { const r = realizado(m); const pct = Number(m.valor_meta) ? Math.round(r / Number(m.valor_meta) * 100) : 0; return `<tr data-id="${m.id}" class="${admin ? 'clicavel' : ''}"><td>${seloModulo(m.modulo)}</td><td>${esc(nomeMembro(m.user_id))}</td><td>${reais(m.valor_meta)}</td><td>${reais(r)}</td>
      <td><div style="background:var(--cartao-3);border-radius:99px;height:10px;min-width:120px"><div style="width:${Math.min(100, pct)}%;background:${pct >= 100 ? 'var(--verde)' : 'var(--laranja)'};height:10px;border-radius:99px"></div></div><small>${pct}%</small></td>
      <td>${reais(r * Number(m.comissao_pct) / 100)} <small class="sub">(${String(m.comissao_pct).replace('.', ',')}%)</small></td></tr>`; }).join('')
      || '<tr><td colspan="6" class="vazio">Nenhuma meta definida para este mês.</td></tr>'}
    </tbody></table></div>
    <p class="aviso">O realizado soma as oportunidades ganhas no mês em que a pessoa é a responsável.</p></div></section>`;
  caixa.querySelector('#mes').onchange = (e) => { mesMeta = e.target.value; recarregar(); };
  if (!admin) return;
  const editar = (m) => janela({
    titulo: m ? 'EDITAR META' : 'DEFINIR META',
    corpo: `${campoModulo(AREA, m?.modulo)}<label class="campo">VENDEDOR<select name="user_id" required>${opcoesMembros(estado.membros || [], m?.user_id, false)}</select></label>
      <div class="linha"><label class="campo">META DO MÊS (R$)<input name="valor_meta" inputmode="decimal" required value="${m ? String(m.valor_meta).replace('.', ',') : ''}"></label>
      <label class="campo">COMISSÃO (%)<input name="comissao_pct" inputmode="decimal" value="${m ? String(m.comissao_pct).replace('.', ',') : '0'}"></label></div>`,
    salvar: async (fd) => {
      const dados = { modulo: val(fd, 'modulo'), user_id: val(fd, 'user_id'), mes: ini, valor_meta: num(fd, 'valor_meta') || 0, comissao_pct: num(fd, 'comissao_pct') || 0 };
      checar(await sb.from('metas').upsert(m ? { ...dados, id: m.id } : dados, { onConflict: 'modulo,user_id,mes' }));
      aviso('Meta salva.'); return true;
    },
    depois: recarregar,
  });
  caixa.querySelector('#nova').onclick = () => editar(null);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => (tr.onclick = () => editar(ms.find((x) => x.id === Number(tr.dataset.id)))));
}
