// Clientes (CRM): duas bases, Clientes (contrataram: ativo/inativo) e Orçamentários (pediram orçamento: lead).
// Um orçamentário vira cliente ao contratar (botão VIROU CLIENTE ou proposta ganha em Vendas). Cadastro completo PF/PJ, ficha com histórico de contatos e tarefas, agenda de follow-ups
// e a lista de todos os módulos (só o administrador da BK).
import { sb, esc, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo, membros, nomeMembro } from '../nucleo.js';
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
  const abas = { clientes: 'CLIENTES', orcamentarios: 'ORÇAMENTÁRIOS', tarefas: 'TAREFAS E FOLLOW-UPS' };
  if (estado.perfil.admin_bk) abas.todos = 'TODOS OS MÓDULOS';
  const caixa = moldar(alvo, {
    titulo: 'Clientes', destaque: '· CRM', sub: 'Clientes que contrataram e orçamentários que pediram proposta, com histórico e próximos passos. Um orçamentário vira cliente ao contratar.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  await membros();
  const recarregar = () => mostrar(alvo);
  if (BASES[aba]) await cadastro(caixa, recarregar, aba);
  else await ({ tarefas, todos })[aba](caixa, recarregar);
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
  const [hist, tar, ops, ia] = await Promise.all([
    sb.from('interacoes').select('*').eq('cliente_id', c.id).order('quando', { ascending: false }).limit(50),
    sb.from('tarefas').select('*').eq('cliente_id', c.id).order('feito').order('vence_em'),
    sb.from('oportunidades').select('id, titulo, etapa, valor').eq('cliente_id', c.id).order('criado_em', { ascending: false }),
    sb.from('ia_tarefas').select('id, titulo, status, criado_em, ia_funcionarios(nome, cargo)').eq('cliente_id', c.id).order('criado_em', { ascending: false }).limit(20),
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
