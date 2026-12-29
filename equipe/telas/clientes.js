// Clientes (CRM): duas bases, Clientes (contrataram: ativo/inativo) e Orçamentários (pediram orçamento: lead).
// Um orçamentário vira cliente ao contratar (botão VIROU CLIENTE ou proposta ganha em Vendas). Cadastro completo PF/PJ, ficha com histórico de contatos e tarefas, agenda de follow-ups
// e a lista de todos os módulos (só o administrador da BK).
import { sb, esc, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo, membros, nomeMembro, reais } from '../nucleo.js';
import { moldar, seletorFiltro, comFiltro, campoModulo, janela, val, checar, baixarCSV, opcoesMembros, euMesmo } from './comum.js';

const AREA = 'clientes';
const STATUS = { lead: ['Orçamentário', '#8A5A00'], ativo: ['Cliente ativo', '#2F6B45'], inativo: ['Cliente inativo', '#5E5850'] };
const BASES = { clientes: ['ativo', 'inativo'], orcamentarios: ['lead'] };
const TIPOS_CONTATO = { nota: 'Nota', ligacao: 'Ligação', reuniao: 'Reunião', email: 'E-mail', whatsapp: 'WhatsApp', visita: 'Visita' };
const ORIGENS = ['Indicação', 'Instagram', 'Site', 'WhatsApp', 'Evento', 'Google', 'Prospecção ativa', 'Cliente antigo', 'Outro'];
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

let aba = 'clientes';
let busca = '';
let filtroStatus = '';

export async function mostrar(alvo) {
  const abas = { clientes: 'CLIENTES', orcamentarios: 'ORÇAMENTÁRIOS', contratos: 'CONTRATOS', tarefas: 'TAREFAS E FOLLOW-UPS' };
  if (estado.perfil.admin_bk) abas.todos = 'TODOS OS MÓDULOS';
  const caixa = moldar(alvo, {
    titulo: 'Clientes', destaque: '· CRM', sub: 'Clientes que contrataram e orçamentários que pediram proposta, com histórico e próximos passos. Um orçamentário vira cliente ao contratar.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  await membros();
  const recarregar = () => mostrar(alvo);
  if (BASES[aba]) await cadastro(caixa, recarregar, aba);
  else await ({ contratos, tarefas, todos })[aba](caixa, recarregar);
}

// ---------------- cadastro ----------------
async function cadastro(caixa, recarregar, base = 'clientes') {
  const orc = base === 'orcamentarios';
  let q = comFiltro(sb.from('clientes').select('*'), AREA).in('status', BASES[base]).order(orc ? 'criado_em' : 'nome', { ascending: !orc });
  if (filtroStatus && BASES[base].includes(filtroStatus)) q = q.eq('status', filtroStatus);
  const lista = checar(await q);
  const termo = busca.toLowerCase();
  const vis = termo ? lista.filter((c) => `${c.nome} ${c.contato || ''} ${c.empresa || ''} ${c.email || ''} ${c.telefone || ''} ${c.documento || ''} ${(c.tags || []).join(' ')}`.toLowerCase().includes(termo)) : lista;
  const cont = (s) => lista.filter((c) => c.status === s).length;
  caixa.innerHTML = `
  <div class="kpis">${orc ? `
    <div class="perg kpi"><span>ORÇAMENTÁRIOS</span><strong>${lista.length}</strong><small>pediram orçamento e ainda não contrataram</small></div>
    <div class="perg kpi"><span>NOVOS EM 30 DIAS</span><strong>${lista.filter((c) => Date.now() - new Date(c.criado_em) < 30 * 864e5).length}</strong><small>entraram no último mês</small></div>` : `
    <div class="perg kpi"><span>CLIENTES</span><strong>${lista.length}</strong><small>contrataram um serviço</small></div>
    <div class="perg kpi"><span>ATIVOS</span><strong>${cont('ativo')}</strong><small>com relacionamento em andamento</small></div>
    <div class="perg kpi"><span>INATIVOS</span><strong>${cont('inativo')}</strong><small>para reativar</small></div>`}
  </div>
  <section class="perg moldura"><div class="faixa">${orc ? 'ORÇAMENTÁRIOS' : 'CLIENTES'} <span style="display:flex;gap:8px"><button class="btn" id="exportar">EXPORTAR CSV</button><button class="btn principal" id="novo" style="min-height:36px">${orc ? '+ NOVO ORÇAMENTÁRIO' : '+ NOVO CLIENTE'}</button></span></div>
  <div class="corpo">
    <div class="linha" style="align-items:flex-end">
      ${seletorFiltro(AREA, recarregar)}
      <label class="campo" style="flex:2 1 260px">BUSCAR<input id="busca" value="${esc(busca)}" placeholder="Nome, empresa, e-mail, telefone, CPF/CNPJ ou etiqueta"></label>
      ${orc ? '' : `<label class="campo" style="max-width:200px">SITUAÇÃO<select id="f-status"><option value="">Todas</option>${Object.entries(STATUS).filter(([k]) => BASES[base].includes(k)).map(([k, [n]]) => `<option value="${k}" ${k === filtroStatus ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`}
    </div>
    <div class="tabela-caixa"><table><thead><tr><th>MÓDULO</th><th>NOME</th><th>CONTATO</th><th>TELEFONE / E-MAIL</th><th>CIDADE</th><th>${orc ? 'MOMENTO' : 'SERVIÇO CONTRATADO'}</th><th>${orc ? 'DESDE' : 'SITUAÇÃO'}</th><th>RESPONSÁVEL</th></tr></thead><tbody>
    ${vis.map((c) => `<tr class="clicavel" data-id="${c.id}" tabindex="0">
      <td>${seloModulo(c.modulo)}</td><td><strong>${esc(c.nome)}</strong>${(c.tags || []).length ? `<br><small class="sub">${c.tags.map(esc).join(' · ')}</small>` : ''}</td>
      <td>${esc(c.contato || '—')}</td><td>${esc([c.telefone, c.email].filter(Boolean).join(' · ') || '—')}</td>
      <td>${esc([c.cidade, c.uf].filter(Boolean).join('/') || '—')}</td><td>${esc((orc ? c.momento : c.servico_contratado) || '—')}</td>
      <td>${orc ? dataBR(c.criado_em) : `<span class="selo" style="background:${STATUS[c.status][1]}">${STATUS[c.status][0]}</span>`}</td><td>${esc(nomeMembro(c.responsavel))}</td></tr>`).join('')
      || `<tr><td colspan="8" class="vazio">${orc ? 'Nenhum orçamentário. Eles entram aqui ao delegar uma proposta na Empresa de IA ou em + NOVO ORÇAMENTÁRIO.' : 'Nenhum cliente por aqui. Um orçamentário vira cliente ao contratar.'}</td></tr>`}
    </tbody></table></div>
  </div></section>`;
  const b = caixa.querySelector('#busca');
  b.oninput = () => { busca = b.value; clearTimeout(b._t); b._t = setTimeout(() => { cadastro(caixa, recarregar).then(() => { const n = caixa.querySelector('#busca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 300); };
  caixa.querySelector('#f-status')?.addEventListener('change', (e) => { filtroStatus = e.target.value; recarregar(); });
  caixa.querySelector('#novo').onclick = () => editar(null, recarregar, orc ? 'lead' : 'ativo');
  caixa.querySelector('#exportar').onclick = () => baixarCSV(orc ? 'orcamentarios' : 'clientes', ['Módulo', 'Tipo', 'Nome', 'Contato', 'Empresa', 'CPF/CNPJ', 'E-mail', 'Telefone', 'Cidade', 'UF', 'Segmento', 'Origem', 'Etiquetas', 'Situação', 'Responsável', 'Desde'],
    vis.map((c) => [MODULOS[c.modulo].nome, c.tipo, c.nome, c.contato, c.empresa, c.documento, c.email, c.telefone, c.cidade, c.uf, c.segmento, c.origem, (c.tags || []).join(', '), STATUS[c.status][0], nomeMembro(c.responsavel), dataBR(c.criado_em)]));
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const abrir = () => ficha(lista.find((c) => c.id === Number(tr.dataset.id)), recarregar);
    tr.onclick = abrir; tr.onkeydown = (e) => { if (e.key === 'Enter') abrir(); };
  });
}

export function formCliente(c = {}) {
  return `
    ${campoModulo(AREA, c.modulo)}
    <div class="linha">
      <label class="campo" style="max-width:120px">TIPO<select name="tipo"><option value="PJ" ${c.tipo !== 'PF' ? 'selected' : ''}>Empresa</option><option value="PF" ${c.tipo === 'PF' ? 'selected' : ''}>Pessoa</option></select></label>
      <label class="campo" style="flex:2 1 220px">NOME (empresa ou pessoa)<input name="nome" required maxlength="120" value="${esc(c.nome || '')}"></label>
      <label class="campo" style="flex:2 1 200px">CONTATO (quem decide)<input name="contato" maxlength="120" value="${esc(c.contato || '')}" placeholder="Ex.: Iranildo Lopes"></label>
    </div>
    <div class="linha">
      <label class="campo">EMPRESA / ENTIDADE<input name="empresa" maxlength="120" value="${esc(c.empresa || '')}"></label>
      <label class="campo">CPF / CNPJ<input name="documento" maxlength="20" value="${esc(c.documento || '')}"></label>
    </div>
    <div class="linha">
      <label class="campo">E-MAIL<input name="email" type="email" maxlength="200" value="${esc(c.email || '')}"></label>
      <label class="campo">TELEFONE / WHATSAPP<input name="telefone" maxlength="30" value="${esc(c.telefone || '')}" placeholder="(27) 90000-0000"></label>
    </div>
    <div class="linha">
      <label class="campo" style="flex:2 1 200px">CIDADE<input name="cidade" maxlength="80" value="${esc(c.cidade || '')}"></label>
      <label class="campo" style="max-width:110px">UF<select name="uf"><option value=""></option>${UFS.map((u) => `<option ${u === (c.uf || 'ES') ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
    </div>
    <div class="linha">
      <label class="campo">SEGMENTO<input name="segmento" maxlength="80" value="${esc(c.segmento || '')}" placeholder="Comércio, entidade, evento…"></label>
      <label class="campo">ORIGEM<select name="origem"><option value=""></option>${ORIGENS.map((o) => `<option ${o === c.origem ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
    </div>
    <div class="linha">
      <label class="campo">SITUAÇÃO<select name="status">${Object.entries(STATUS).map(([k, [n]]) => `<option value="${k}" ${k === (c.status || 'lead') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="campo">RESPONSÁVEL<select name="responsavel">${opcoesMembros(estado.membros || [], c.responsavel || euMesmo())}</select></label>
    </div>
    <div class="linha">
      <label class="campo">MOMENTO<input name="momento" maxlength="200" value="${esc(c.momento || '')}" placeholder="Acabou de abrir, vai inaugurar em…"></label>
      <label class="campo">OBJETIVO<input name="objetivo" maxlength="500" value="${esc(c.objetivo || '')}" placeholder="Aparecer no Google, vender mais…"></label>
    </div>
    <div class="linha">
      <label class="campo">SERVIÇO CONTRATADO<input name="servico_contratado" maxlength="200" value="${esc(c.servico_contratado || '')}" placeholder="Só para clientes. Ex.: Site institucional"></label>
      <label class="campo" style="max-width:190px">CONTRATOU EM<input name="contratado_em" type="date" value="${esc(c.contratado_em || '')}"></label>
    </div>
    <label class="campo">ETIQUETAS (separadas por vírgula)<input name="tags" maxlength="200" value="${esc((c.tags || []).join(', '))}" placeholder="vip, recorrente, prefeitura"></label>
    <label class="campo">OBSERVAÇÕES<textarea name="observacoes" rows="3" maxlength="2000">${esc(c.observacoes || '')}</textarea></label>`;
}
export function dadosCliente(fd) {
  return {
    modulo: val(fd, 'modulo'), tipo: val(fd, 'tipo') || 'PJ', nome: val(fd, 'nome'), contato: val(fd, 'contato'), momento: val(fd, 'momento'), objetivo: val(fd, 'objetivo'),
    servico_contratado: val(fd, 'servico_contratado'), contratado_em: val(fd, 'contratado_em'), empresa: val(fd, 'empresa'), documento: val(fd, 'documento'),
    email: val(fd, 'email')?.toLowerCase() || null, telefone: val(fd, 'telefone'), cidade: val(fd, 'cidade'), uf: val(fd, 'uf'),
    segmento: val(fd, 'segmento'), origem: val(fd, 'origem'), status: val(fd, 'status') || 'lead', responsavel: val(fd, 'responsavel'),
    tags: String(fd.get('tags') || '').split(',').map((t) => t.trim()).filter(Boolean).slice(0, 12), observacoes: val(fd, 'observacoes'),
    atualizado_em: new Date().toISOString(),
  };
}

function editar(c, recarregar, statusNovo = 'lead') {
  janela({
    titulo: c ? `EDITAR · ${c.nome}` : (statusNovo === 'lead' ? 'NOVO ORÇAMENTÁRIO' : 'NOVO CLIENTE'), largura: 680, corpo: formCliente(c || { status: statusNovo }),
    salvar: async (fd) => {
      const dados = dadosCliente(fd);
      if (c) checar(await sb.from('clientes').update(dados).eq('id', c.id));
      else checar(await sb.from('clientes').insert({ ...dados, criado_por: euMesmo() }));
      aviso(c ? 'Cadastro atualizado.' : 'Cadastrado.');
      return true;
    },
    depois: recarregar,
  });
}

// ---------------- ficha do cliente ----------------
async function ficha(c, recarregar) {
  const [hist, tar, ops, ia, res] = await Promise.all([
    sb.from('interacoes').select('*').eq('cliente_id', c.id).order('quando', { ascending: false }).limit(50),
    sb.from('tarefas').select('*').eq('cliente_id', c.id).order('feito').order('vence_em'),
    sb.from('oportunidades').select('id, titulo, etapa, valor').eq('cliente_id', c.id).order('criado_em', { ascending: false }),
    sb.from('ia_tarefas').select('id, titulo, status, criado_em, ia_funcionarios(nome, cargo)').eq('cliente_id', c.id).order('criado_em', { ascending: false }).limit(20),
    sb.rpc('cliente_resumo', { p_cliente: c.id }),
  ]);
  const zap = (c.telefone || '').replace(/\D/g, '');
  const j = janela({
    titulo: `${c.nome}${c.empresa ? ' · ' + c.empresa : ''}`, largura: 760,
    corpo: `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${seloModulo(c.modulo)} <span class="selo" style="background:${STATUS[c.status][1]}">${STATUS[c.status][0]}</span>
        ${c.email ? `<a class="btn" href="mailto:${esc(c.email)}">E-MAIL</a>` : ''}
        ${zap ? `<a class="btn" href="https://wa.me/${zap.length <= 11 ? '55' + zap : zap}" target="_blank" rel="noopener">WHATSAPP</a>` : ''}
        <button type="button" class="btn" data-editar>EDITAR CADASTRO</button>
        ${c.status === 'lead' ? '<button type="button" class="btn principal" data-virou style="min-height:40px">VIROU CLIENTE</button>' : ''}</div>
      ${c.contato || c.servico_contratado || c.momento || c.objetivo ? `<p style="margin:0">${[c.contato ? `<strong>Contato:</strong> ${esc(c.contato)}` : '', c.servico_contratado ? `<strong>Contratou:</strong> ${esc(c.servico_contratado)}${c.contratado_em ? ' em ' + dataBR(c.contratado_em) : ''}` : '', c.momento ? `<strong>Momento:</strong> ${esc(c.momento)}` : '', c.objetivo ? `<strong>Objetivo:</strong> ${esc(c.objetivo)}` : ''].filter(Boolean).join(' · ')}</p>` : ''}
      <p class="aviso">${esc([c.documento, c.email, c.telefone, [c.cidade, c.uf].filter(Boolean).join('/'), c.segmento, c.origem ? 'Origem: ' + c.origem : ''].filter(Boolean).join(' · '))}</p>
      ${c.observacoes ? `<p style="margin:0;white-space:pre-wrap">${esc(c.observacoes)}</p>` : ''}
      ${visao360(res.data)}
      <fieldset style="border:1px solid var(--linha);border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:10px"><legend style="font-weight:700">REGISTRAR CONTATO</legend>
        <div class="linha" style="align-items:flex-end"><label class="campo" style="max-width:160px">TIPO<select name="tipo">${Object.entries(TIPOS_CONTATO).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <label class="campo" style="flex:3 1 260px">O QUE ACONTECEU<input name="descricao" maxlength="1000" placeholder="Ex.: liguei, pediu proposta para o evento de março"></label></div>
        <div class="linha" style="align-items:flex-end"><label class="campo" style="flex:3 1 260px">PRÓXIMO PASSO (opcional)<input name="tarefa" maxlength="200" placeholder="Ex.: enviar proposta"></label>
        <label class="campo" style="max-width:170px">PARA QUANDO<input name="vence_em" type="date"></label>
        <button type="button" class="btn principal" data-registrar style="min-height:42px">REGISTRAR</button></div>
      </fieldset>
      <div class="colunas">
        <div style="flex:1 1 300px"><strong>Tarefas</strong>${(tar.data || []).map((t) => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--linha)"><input type="checkbox" data-tarefa="${t.id}" ${t.feito ? 'checked' : ''} aria-label="Concluir ${esc(t.titulo)}"><span style="${t.feito ? 'text-decoration:line-through;color:var(--tinta-suave)' : ''}">${esc(t.titulo)}</span><small class="${!t.feito && t.vence_em && t.vence_em < hojeISO() ? 'ruim' : 'sub'}" style="margin-left:auto">${dataBR(t.vence_em)}</small></div>`).join('') || '<p class="aviso">Nenhuma tarefa.</p>'}
          ${(ia.data || []).length ? `<strong style="display:block;margin-top:14px">Empresa de IA</strong>${ia.data.map((t) => `<div style="padding:4px 0">${esc(t.titulo)} · <small class="sub">${esc(t.ia_funcionarios?.nome || '')} · ${dataBR(t.criado_em)} · ${esc(t.status.replace('_', ' '))}</small></div>`).join('')}` : ''}
          <strong style="display:block;margin-top:14px">Oportunidades</strong>${(ops.data || []).map((o) => `<div style="padding:4px 0">${esc(o.titulo)} · <small class="sub">${esc(o.etapa)} · ${Number(o.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</small></div>`).join('') || '<p class="aviso">Nenhuma oportunidade.</p>'}</div>
        <div style="flex:1 1 320px"><strong>Histórico</strong>${(hist.data || []).map((h) => `<div style="padding:8px 0;border-bottom:1px solid var(--linha)"><small class="sub">${new Date(h.quando).toLocaleString('pt-BR')} · ${TIPOS_CONTATO[h.tipo]} · ${esc(nomeMembro(h.autor))}</small><div style="white-space:pre-wrap">${esc(h.descricao)}</div></div>`).join('') || '<p class="aviso">Nenhum contato registrado ainda.</p>'}</div>
      </div>`,
  });
  const f = j.form;
  f.querySelector('[data-editar]').onclick = () => { j.fechar(); editar(c, recarregar); };
  f.querySelector('[data-novo-contrato]')?.addEventListener('click', () => { j.fechar(); editarContrato(null, () => ficha(c, recarregar), c); });
  f.querySelectorAll('[data-contrato]').forEach((b) => (b.onclick = () => { j.fechar(); editarContrato((res.data?.lista_contratos || []).find((k) => k.id === Number(b.dataset.contrato)), () => ficha(c, recarregar), c); }));
  f.querySelector('[data-virou]')?.addEventListener('click', () => {
    j.fechar();
    janela({
      titulo: `${c.nome} VIROU CLIENTE`,
      corpo: `<label class="campo">SERVIÇO CONTRATADO<input name="servico" required maxlength="200" placeholder="Ex.: Site institucional, Plano Crescimento"></label>
        <label class="campo" style="max-width:200px">CONTRATOU EM<input name="data" type="date" required value="${hojeISO()}"></label>
        <p class="aviso">Ele sai de Orçamentários e passa para Clientes, com o serviço e a data registrados no histórico.</p>`,
      botao: 'CONFIRMAR',
      salvar: async (fd) => {
        const servico = val(fd, 'servico'), data = val(fd, 'data');
        checar(await sb.from('clientes').update({ status: 'ativo', servico_contratado: servico, contratado_em: data, atualizado_em: new Date().toISOString() }).eq('id', c.id));
        await sb.from('interacoes').insert({ cliente_id: c.id, modulo: c.modulo, tipo: 'nota', descricao: `Virou cliente: contratou ${servico}.`, autor: euMesmo() });
        aviso(`${c.nome} agora é cliente.`); aba = 'clientes'; return true;
      },
      depois: recarregar,
    });
  });
  f.querySelector('[data-registrar]').onclick = async () => {
    const descricao = f.elements.descricao.value.trim(), tarefa = f.elements.tarefa.value.trim();
    if (!descricao && !tarefa) return aviso('Escreva o contato ou o próximo passo.', true);
    try {
      if (descricao) checar(await sb.from('interacoes').insert({ cliente_id: c.id, modulo: c.modulo, tipo: f.elements.tipo.value, descricao, autor: euMesmo() }));
      if (tarefa) checar(await sb.from('tarefas').insert({ modulo: c.modulo, cliente_id: c.id, titulo: tarefa, tipo: f.elements.tipo.value === 'nota' ? 'tarefa' : f.elements.tipo.value, vence_em: f.elements.vence_em.value || null, responsavel: c.responsavel || euMesmo(), criado_por: euMesmo() }));
      aviso('Registrado.');
      j.fechar(); ficha(c, recarregar);
    } catch (e) { aviso(e.message, true); }
  };
  f.querySelectorAll('[data-tarefa]').forEach((cb) => (cb.onchange = async () => {
    try { checar(await sb.from('tarefas').update({ feito: cb.checked, feito_em: cb.checked ? new Date().toISOString() : null }).eq('id', Number(cb.dataset.tarefa))); }
    catch (e) { aviso(e.message, true); cb.checked = !cb.checked; }
  }));
}

// ---------------- tarefas ----------------
let verTarefas = 'minhas';
async function tarefas(caixa, recarregar) {
  let q = comFiltro(sb.from('tarefas').select('*, clientes(nome)'), AREA).eq('feito', false).order('vence_em', { ascending: true, nullsFirst: false });
  if (verTarefas === 'minhas') q = q.eq('responsavel', euMesmo());
  const lista = checar(await q);
  const hoje = hojeISO();
  const grupos = [
    ['ATRASADAS', lista.filter((t) => t.vence_em && t.vence_em < hoje), 'ruim'],
    ['HOJE', lista.filter((t) => t.vence_em === hoje), 'alerta'],
    ['PRÓXIMAS', lista.filter((t) => t.vence_em && t.vence_em > hoje), ''],
    ['SEM DATA', lista.filter((t) => !t.vence_em), ''],
  ];
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">AGENDA DE FOLLOW-UPS <button class="btn principal" id="nova" style="min-height:36px">+ NOVA TAREFA</button></div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}
      <label class="campo" style="max-width:220px">MOSTRAR<select id="ver"><option value="minhas" ${verTarefas === 'minhas' ? 'selected' : ''}>Só as minhas</option><option value="todas" ${verTarefas === 'todas' ? 'selected' : ''}>Da equipe toda</option></select></label></div>
    ${grupos.map(([nome, itens, cls]) => itens.length ? `<div><strong class="${cls}">${nome} (${itens.length})</strong>
      ${itens.map((t) => `<div style="display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--linha)">
        <input type="checkbox" data-id="${t.id}" aria-label="Concluir ${esc(t.titulo)}">${seloModulo(t.modulo)}
        <span><strong>${esc(t.titulo)}</strong>${t.clientes ? ` · ${esc(t.clientes.nome)}` : ''}</span>
        <small class="sub" style="margin-left:auto">${esc(nomeMembro(t.responsavel))} · ${dataBR(t.vence_em)}</small></div>`).join('')}</div>` : '').join('') || '<p class="vazio">Nada pendente. Bom trabalho.</p>'}
  </div></section>`;
  caixa.querySelector('#ver').onchange = (e) => { verTarefas = e.target.value; recarregar(); };
  caixa.querySelectorAll('input[data-id]').forEach((cb) => (cb.onchange = async () => {
    try { checar(await sb.from('tarefas').update({ feito: true, feito_em: new Date().toISOString() }).eq('id', Number(cb.dataset.id))); aviso('Tarefa concluída.'); recarregar(); }
    catch (e) { aviso(e.message, true); cb.checked = false; }
  }));
  caixa.querySelector('#nova').onclick = async () => {
    const clientes = checar(await comFiltro(sb.from('clientes').select('id, nome, modulo'), AREA).order('nome'));
    janela({
      titulo: 'NOVA TAREFA', corpo: `${campoModulo(AREA)}
        <label class="campo">O QUE FAZER<input name="titulo" required maxlength="200"></label>
        <div class="linha"><label class="campo">TIPO<select name="tipo">${['tarefa', 'ligacao', 'reuniao', 'email', 'whatsapp', 'visita'].map((t) => `<option value="${t}">${t === 'tarefa' ? 'Tarefa' : TIPOS_CONTATO[t]}</option>`).join('')}</select></label>
        <label class="campo">PARA QUANDO<input name="vence_em" type="date" value="${hoje}"></label></div>
        <label class="campo">CLIENTE (opcional)<select name="cliente_id"><option value="">—</option>${clientes.map((c) => `<option value="${c.id}">${esc(c.nome)} (${MODULOS[c.modulo].curto})</option>`).join('')}</select></label>
        <label class="campo">RESPONSÁVEL<select name="responsavel">${opcoesMembros(estado.membros || [], euMesmo(), false)}</select></label>`,
      salvar: async (fd) => {
        checar(await sb.from('tarefas').insert({ modulo: val(fd, 'modulo'), titulo: val(fd, 'titulo'), tipo: val(fd, 'tipo'), vence_em: val(fd, 'vence_em'), cliente_id: val(fd, 'cliente_id') ? Number(val(fd, 'cliente_id')) : null, responsavel: val(fd, 'responsavel'), criado_por: euMesmo() }));
        aviso('Tarefa criada.'); return true;
      },
      depois: recarregar,
    });
  };
}

// ---------------- todos os módulos (administrador da BK) ----------------
const COR_NOME = { 'BK Serviços & Sistemas': '#E47800', 'BK Storyworks': '#8A5A00', 'BK WebBuilder': '#A85400', iLerta: '#E83B16' };
async function todos(caixa) {
  const { data, error } = await sb.rpc('todos_clientes');
  if (error) { caixa.innerHTML = `<p class="ruim">Não foi possível listar: ${esc(error.message)}</p>`; return; }
  const lista = data || [];
  const modulos = [...new Set(lista.map((x) => x.modulo))].sort();
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">TODOS OS CLIENTES (${lista.length}) <button class="btn" id="exp">EXPORTAR CSV</button></div><div class="corpo">
    <p class="aviso">Clientes do CRM da Área da Equipe e dos painéis de cada módulo. Cada módulo só enxerga os próprios; aqui é só leitura.</p>
    <div class="linha" style="align-items:flex-end"><label class="campo" style="flex:2 1 260px">BUSCAR<input id="b" placeholder="Nome ou contato"></label>
      <label class="campo" style="max-width:260px">MÓDULO<select id="m"><option value="">Todos</option>${modulos.map((m) => `<option>${esc(m)}</option>`).join('')}</select></label></div>
    <div class="tabela-caixa"><table><thead><tr><th>MÓDULO</th><th>NOME</th><th>CONTATO</th><th>DETALHES</th><th>ORIGEM</th><th>DESDE</th></tr></thead><tbody>
    ${lista.map((x) => `<tr data-m="${esc(x.modulo)}" data-b="${esc(`${x.nome} ${x.contato || ''}`.toLowerCase())}"><td><span class="selo" style="background:${COR_NOME[x.modulo] || '#5E5850'}">${esc(x.modulo)}</span></td>
      <td>${esc(x.nome)}</td><td>${esc(x.contato || '—')}</td><td>${esc(x.detalhe || '—')}</td><td>${esc(x.origem)}</td><td>${dataBR(x.criado_em)}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum cliente ainda.</td></tr>'}
    </tbody></table></div></div></section>`;
  const filtrar = () => {
    const b = caixa.querySelector('#b').value.trim().toLowerCase(), m = caixa.querySelector('#m').value;
    caixa.querySelectorAll('tr[data-m]').forEach((tr) => { tr.hidden = (m && tr.dataset.m !== m) || (b && !tr.dataset.b.includes(b)); });
  };
  caixa.querySelector('#b').oninput = filtrar;
  caixa.querySelector('#m').onchange = filtrar;
  caixa.querySelector('#exp').onclick = () => baixarCSV('todos-os-clientes', ['Módulo', 'Origem', 'Nome', 'Contato', 'Detalhes', 'Desde'], lista.map((x) => [x.modulo, x.origem, x.nome, x.contato, x.detalhe, dataBR(x.criado_em)]));
}

// ---------------- contratos e visão 360° ----------------
const TIPOS_CONTRATO = { projeto: 'Projeto (escopo fechado)', recorrente: 'Serviço recorrente', manutencao: 'Manutenção', suporte: 'Suporte técnico' };
const PERIODOS = { unico: 'Pagamento único', mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' };
const ST_CONTRATO = { rascunho: ['Em elaboração', '#8C857C'], vigente: ['Vigente', '#2F6B45'], suspenso: ['Suspenso', '#A85400'], encerrado: ['Encerrado', '#5E5850'], cancelado: ['Rescindido', '#A33A2B'] };
const ST_ORC = { rascunho: ['Em elaboração', '#8C857C'], enviada: ['Enviado', '#23415E'], aceita: ['Aprovado', '#2F6B45'], recusada: ['Recusado', '#A33A2B'] };
const diasAte = (d) => (d ? Math.round((new Date(d + 'T12:00:00') - new Date(hojeISO() + 'T12:00:00')) / 864e5) : null);

/** Situação da vigência: vigente, a vencer (dentro do aviso prévio), vencido ou prazo indeterminado. */
export function vigencia(k) {
  if (k.status !== 'vigente') return { texto: ST_CONTRATO[k.status][0], cor: ST_CONTRATO[k.status][1], dias: null };
  const d = diasAte(k.fim);
  if (d === null) return { texto: 'Vigente · prazo indeterminado', cor: '#2F6B45', dias: null };
  if (d < 0) return { texto: `Vencido há ${-d} dia${d === -1 ? '' : 's'}`, cor: '#A33A2B', dias: d };
  if (d <= (k.aviso_previo_dias ?? 30)) return { texto: `A vencer em ${d} dia${d === 1 ? '' : 's'}`, cor: '#A85400', dias: d };
  return { texto: `Vigente · ${d} dias restantes`, cor: '#2F6B45', dias: d };
}
const seloVig = (k) => { const v = vigencia(k); return `<span class="selo" style="background:${v.cor}">${esc(v.texto)}</span>`; };

function visao360(r) {
  if (!r) return '';
  const conv = r.orcamentos_emitidos ? Math.round((r.orcamentos_aceitos / r.orcamentos_emitidos) * 100) : 0;
  const ticket = r.contratos ? r.valor_contratado / r.contratos : 0;
  const vig = (r.lista_contratos || []).filter((k) => k.status === 'vigente').sort((a, b) => (a.fim || '9999') < (b.fim || '9999') ? -1 : 1);
  const atual = vig[0];
  return `
  <fieldset class="c360"><legend>VISÃO 360° DO CLIENTE</legend>
    <div class="c360-kpis">
      <div><strong>${r.contratos}</strong><small>serviços contratados</small></div>
      <div><strong>${reais(r.valor_contratado)}</strong><small>valor total contratado (TCV)</small></div>
      <div><strong>${reais(r.receita_realizada)}</strong><small>faturamento realizado (LTV)</small></div>
      <div><strong>${reais(ticket)}</strong><small>ticket médio por contrato</small></div>
      <div><strong>${reais(r.receita_recorrente_mensal)}</strong><small>receita recorrente mensal (MRR)</small></div>
      <div><strong>${r.orcamentos_emitidos}</strong><small>orçamentos emitidos</small></div>
      <div><strong>${reais(r.valor_orcado)}</strong><small>valor total orçado</small></div>
      <div><strong>${conv}%</strong><small>taxa de conversão (${r.orcamentos_aceitos} aprovado${r.orcamentos_aceitos === 1 ? '' : 's'})</small></div>
      <div><strong class="${r.em_atraso > 0 ? 'ruim' : ''}">${reais(r.a_receber)}</strong><small>a receber${r.em_atraso > 0 ? ` · ${reais(r.em_atraso)} em atraso` : ''}</small></div>
      <div><strong>${r.cliente_desde ? dataBR(r.cliente_desde) : '—'}</strong><small>cliente desde</small></div>
    </div>
    <div class="c360-vig">${atual
      ? `<strong>Contrato vigente:</strong> ${esc(atual.numero)} · ${esc(atual.objeto)} · ${esc(TIPOS_CONTRATO[atual.tipo])} · vigência ${dataBR(atual.inicio)} a ${atual.fim ? dataBR(atual.fim) : 'indeterminada'} ${seloVig(atual)}${atual.renovacao_automatica ? ' <span class="selo" style="background:#23415E">Renovação automática</span>' : ''}`
      : '<strong>Sem contrato ou manutenção vigente.</strong>'}</div>
    <div class="colunas">
      <div style="flex:1 1 320px"><strong>Contratos</strong> <button type="button" class="btn" data-novo-contrato style="min-height:30px;padding:0 10px;margin-left:6px">+ CONTRATO</button>
        ${(r.lista_contratos || []).map((k) => `<button type="button" class="c360-item" data-contrato="${k.id}"><span><strong>${esc(k.numero)}</strong> · ${esc(k.objeto)}</span><small>${esc(TIPOS_CONTRATO[k.tipo])} · ${dataBR(k.inicio)} a ${k.fim ? dataBR(k.fim) : 'indeterminado'} · ${reais(k.valor_total)}${Number(k.valor_mensal) ? ` (${reais(k.valor_mensal)}/mês)` : ''}</small>${seloVig(k)}</button>`).join('') || '<p class="aviso">Nenhum contrato registrado.</p>'}</div>
      <div style="flex:1 1 320px"><strong>Orçamentos (propostas comerciais)</strong>
        ${(r.orcamentos || []).map((o) => `<div class="c360-item"><span><strong>${esc(o.titulo)}</strong></span><small>${esc(o.itens || '—')} · emitido em ${dataBR(o.criado_em)}${o.validade ? ` · validade ${dataBR(o.validade)}` : ''} · <b>${reais(o.total)}</b></small><span class="selo" style="background:${ST_ORC[o.status]?.[1] || '#5E5850'}">${esc(ST_ORC[o.status]?.[0] || o.status)}</span></div>`).join('') || '<p class="aviso">Nenhum orçamento emitido. Crie em Vendas → Propostas.</p>'}</div>
    </div>
  </fieldset>`;
}

async function contratos(caixa, recarregar) {
  const lista = checar(await comFiltro(sb.from('contratos').select('*, clientes(nome, contato)'), AREA).order('inicio', { ascending: false }));
  const vig = lista.filter((k) => k.status === 'vigente');
  const aVencer = vig.filter((k) => { const d = diasAte(k.fim); return d !== null && d >= 0 && d <= (k.aviso_previo_dias ?? 30); });
  const vencidos = vig.filter((k) => { const d = diasAte(k.fim); return d !== null && d < 0; });
  const mrr = vig.filter((k) => !k.fim || diasAte(k.fim) >= 0).reduce((s, k) => s + Number(k.valor_mensal || 0), 0);
  caixa.innerHTML = `
  <div class="kpis">
    <div class="perg kpi"><span>VIGENTES</span><strong>${vig.length}</strong><small>contratos e manutenções ativos</small></div>
    <div class="perg kpi"><span>A VENCER</span><strong class="${aVencer.length ? 'alerta' : ''}">${aVencer.length}</strong><small>dentro do aviso prévio</small></div>
    <div class="perg kpi"><span>VENCIDOS</span><strong class="${vencidos.length ? 'ruim' : ''}">${vencidos.length}</strong><small>renovar ou encerrar</small></div>
    <div class="perg kpi"><span>MRR</span><strong>${reais(mrr)}</strong><small>receita recorrente mensal</small></div>
  </div>
  <section class="perg moldura"><div class="faixa">CONTRATOS <span style="display:flex;gap:8px"><button class="btn" id="exp">EXPORTAR CSV</button><button class="btn principal" id="novo" style="min-height:36px">+ NOVO CONTRATO</button></span></div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}</div>
    <div class="tabela-caixa"><table><thead><tr><th>Nº</th><th>CLIENTE</th><th>OBJETO</th><th>MODALIDADE</th><th>VIGÊNCIA</th><th>VALOR</th><th>SITUAÇÃO</th></tr></thead><tbody>
    ${lista.map((k) => `<tr class="clicavel" data-id="${k.id}" tabindex="0"><td><strong>${esc(k.numero)}</strong></td><td>${esc(k.clientes?.nome || '—')}${k.clientes?.contato ? `<br><small class="sub">${esc(k.clientes.contato)}</small>` : ''}</td>
      <td>${esc(k.objeto)}</td><td>${esc(TIPOS_CONTRATO[k.tipo])}<br><small class="sub">${esc(PERIODOS[k.periodicidade])}</small></td>
      <td>${dataBR(k.inicio)} a ${k.fim ? dataBR(k.fim) : 'indeterminado'}</td><td>${reais(k.valor_total)}${Number(k.valor_mensal) ? `<br><small class="sub">${reais(k.valor_mensal)}/mês</small>` : ''}</td><td>${seloVig(k)}</td></tr>`).join('')
      || '<tr><td colspan="7" class="vazio">Nenhum contrato registrado. Use + NOVO CONTRATO ou a ficha do cliente.</td></tr>'}
    </tbody></table></div></div></section>`;
  caixa.querySelector('#novo').onclick = () => editarContrato(null, recarregar);
  caixa.querySelector('#exp').onclick = () => baixarCSV('contratos', ['Nº', 'Cliente', 'Objeto', 'Modalidade', 'Periodicidade', 'Início', 'Fim', 'Valor total', 'Valor mensal', 'Renovação automática', 'Situação'],
    lista.map((k) => [k.numero, k.clientes?.nome, k.objeto, TIPOS_CONTRATO[k.tipo], PERIODOS[k.periodicidade], dataBR(k.inicio), k.fim ? dataBR(k.fim) : 'Indeterminado', String(k.valor_total).replace('.', ','), String(k.valor_mensal).replace('.', ','), k.renovacao_automatica ? 'Sim' : 'Não', vigencia(k).texto]));
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const abrir = () => editarContrato(lista.find((k) => k.id === Number(tr.dataset.id)), recarregar);
    tr.onclick = abrir; tr.onkeydown = (e) => { if (e.key === 'Enter') abrir(); };
  });
}

async function editarContrato(k, depois, cliente = null) {
  const clientes = checar(await comFiltro(sb.from('clientes').select('id, nome, modulo, status'), AREA).order('nome'));
  let propostas = [];
  try { propostas = checar(await sb.from('propostas').select('id, titulo, total, cliente_id').order('criado_em', { ascending: false }).limit(200)); } catch { /* sem acesso a Vendas */ }
  const v = { tipo: 'projeto', periodicidade: 'unico', status: 'vigente', aviso_previo_dias: 30, inicio: hojeISO(), cliente_id: cliente?.id, modulo: cliente?.modulo, ...(k || {}) };
  janela({
    titulo: k ? `CONTRATO ${k.numero}` : 'NOVO CONTRATO', largura: 700,
    corpo: `${k ? `<input type="hidden" name="modulo" value="${esc(k.modulo)}">` : campoModulo(AREA, v.modulo)}
      <label class="campo">CONTRATANTE<select name="cliente_id" required><option value=""></option>${clientes.map((c) => `<option value="${c.id}" ${c.id === v.cliente_id ? 'selected' : ''}>${esc(c.nome)} (${STATUS[c.status][0].toLowerCase()})</option>`).join('')}</select></label>
      <label class="campo">OBJETO DO CONTRATO<input name="objeto" required minlength="3" maxlength="200" value="${esc(v.objeto || '')}" placeholder="Ex.: Desenvolvimento e manutenção do site institucional"></label>
      <div class="linha">
        <label class="campo">MODALIDADE<select name="tipo">${Object.entries(TIPOS_CONTRATO).map(([a, n]) => `<option value="${a}" ${a === v.tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo">PERIODICIDADE DE COBRANÇA<select name="periodicidade">${Object.entries(PERIODOS).map(([a, n]) => `<option value="${a}" ${a === v.periodicidade ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <div class="linha">
        <label class="campo">VALOR TOTAL DO CONTRATO (R$)<input name="valor_total" inputmode="decimal" value="${esc(String(v.valor_total ?? '').replace('.', ','))}" placeholder="0,00"></label>
        <label class="campo">VALOR MENSAL (R$, se recorrente)<input name="valor_mensal" inputmode="decimal" value="${esc(String(v.valor_mensal ?? '').replace('.', ','))}" placeholder="0,00"></label>
      </div>
      <div class="linha">
        <label class="campo">INÍCIO DA VIGÊNCIA<input name="inicio" type="date" required value="${esc(v.inicio)}"></label>
        <label class="campo">FIM DA VIGÊNCIA<input name="fim" type="date" value="${esc(v.fim || '')}"></label>
        <label class="campo" style="max-width:170px">AVISO PRÉVIO (dias)<input name="aviso_previo_dias" type="number" min="0" max="365" value="${esc(v.aviso_previo_dias)}"></label>
      </div>
      <div class="linha" style="align-items:flex-end">
        <label class="campo">SITUAÇÃO<select name="status">${Object.entries(ST_CONTRATO).map(([a, [n]]) => `<option value="${a}" ${a === v.status ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo" style="flex-direction:row;align-items:center;gap:8px;min-height:44px"><input type="checkbox" name="renovacao_automatica" ${v.renovacao_automatica ? 'checked' : ''} style="width:auto"> Renovação automática</label>
      </div>
      ${propostas.length ? `<label class="campo">ORÇAMENTO DE ORIGEM (opcional)<select name="proposta_id"><option value="">—</option>${propostas.map((p) => `<option value="${p.id}" ${p.id === v.proposta_id ? 'selected' : ''}>${esc(p.titulo)} · ${reais(p.total)}</option>`).join('')}</select></label>` : ''}
      <label class="campo">LINK DO CONTRATO ASSINADO (opcional)<input name="documento_url" type="url" maxlength="500" value="${esc(v.documento_url || '')}" placeholder="https://… (Drive, Docs, assinatura digital)"></label>
      <label class="campo">OBSERVAÇÕES / CLÁUSULAS RELEVANTES<textarea name="observacoes" rows="3" maxlength="2000">${esc(v.observacoes || '')}</textarea></label>
      <p class="aviso">Deixe o fim da vigência em branco para prazo indeterminado. Um contrato vigente transforma o orçamentário em cliente automaticamente.</p>`,
    salvar: async (fd) => {
      const n = (x) => { const t = val(fd, x); return t ? Number(t.replace(/\./g, '').replace(',', '.')) || 0 : 0; };
      const url = val(fd, 'documento_url');
      if (url && !/^https:\/\//i.test(url)) throw new Error('O link do contrato precisa começar com https://');
      const dados = { modulo: val(fd, 'modulo'), cliente_id: Number(val(fd, 'cliente_id')), objeto: val(fd, 'objeto'), tipo: val(fd, 'tipo'), periodicidade: val(fd, 'periodicidade'),
        valor_total: n('valor_total'), valor_mensal: n('valor_mensal'), inicio: val(fd, 'inicio'), fim: val(fd, 'fim'), aviso_previo_dias: Number(val(fd, 'aviso_previo_dias') || 30),
        status: val(fd, 'status'), renovacao_automatica: fd.get('renovacao_automatica') === 'on', proposta_id: val(fd, 'proposta_id') ? Number(val(fd, 'proposta_id')) : null,
        documento_url: url, observacoes: val(fd, 'observacoes') };
      if (dados.fim && dados.fim < dados.inicio) throw new Error('O fim da vigência não pode ser antes do início.');
      if (k) checar(await sb.from('contratos').update(dados).eq('id', k.id));
      else checar(await sb.from('contratos').insert(dados));
      aviso(k ? 'Contrato atualizado.' : 'Contrato registrado.');
      return true;
    },
    depois,
  });
}
