// Clientes (CRM): duas bases, Clientes (contrataram: ativo/inativo) e Orçamentários (pediram orçamento: lead).
// Um orçamentário vira cliente ao contratar (botão VIROU CLIENTE ou proposta ganha em Vendas). Cadastro completo PF/PJ, ficha com histórico de contatos e tarefas, agenda de follow-ups
// e a lista de todos os módulos (só o administrador da BK).
import { sb, esc, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo, membros, nomeMembro, reais, modulosDe } from '../nucleo.js';
import { moldar, seletorFiltro, comFiltro, campoModulo, janela, val, checar, baixarCSV, opcoesMembros, euMesmo } from './comum.js';

const AREA = 'clientes';
const STATUS = { lead: ['Orçamentário', '#8A5A00'], ativo: ['Cliente ativo', '#2F6B45'], inativo: ['Cliente inativo', '#5E5850'] };
const BASES = { clientes: ['ativo', 'inativo'], orcamentarios: ['lead'] };
const TIPOS_CONTATO = { nota: 'Nota', ligacao: 'Ligação', reuniao: 'Reunião', email: 'E-mail', whatsapp: 'WhatsApp', visita: 'Visita' };
const AQUISICAO = { paga: ['Paga', '#2F6B45'], cortesia: ['Cortesia', '#8A5A00'], permuta: ['Permuta', '#23415E'] };
const ORIGENS = ['Indicação', 'Instagram', 'Site', 'WhatsApp', 'Evento', 'Google', 'Prospecção ativa', 'Cliente antigo', 'Outro'];
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

let aba = 'clientes';
let busca = '';
let filtroStatus = '';

export async function mostrar(alvo) {
  const abas = { clientes: 'CLIENTES', orcamentarios: 'ORÇAMENTÁRIOS', contratos: 'CONTRATOS', dominios: 'DOMÍNIOS', tarefas: 'TAREFAS E FOLLOW-UPS' };
  if (estado.perfil.admin_bk) abas.todos = 'TODOS OS MÓDULOS';
  const caixa = moldar(alvo, {
    titulo: 'Clientes', destaque: '· CRM', sub: 'Clientes que contrataram e orçamentários que pediram proposta, com histórico e próximos passos. Um orçamentário vira cliente ao contratar.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  await membros();
  const recarregar = () => mostrar(alvo);
  if (BASES[aba]) await cadastro(caixa, recarregar, aba);
  else await ({ contratos, dominios, tarefas, todos })[aba](caixa, recarregar);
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
    <label class="campo">RAZÃO SOCIAL (para contrato e nota fiscal)<input name="razao_social" maxlength="160" value="${esc(c.razao_social || '')}"></label>
    <div class="linha">
      <label class="campo">E-MAIL<input name="email" type="email" maxlength="200" value="${esc(c.email || '')}"></label>
      <label class="campo">TELEFONE / WHATSAPP<input name="telefone" maxlength="30" value="${esc(c.telefone || '')}" placeholder="(27) 90000-0000"></label>
    </div>
    <div class="linha">
      <label class="campo" style="flex:2 1 200px">CIDADE<input name="cidade" maxlength="80" value="${esc(c.cidade || '')}"></label>
      <label class="campo" style="max-width:110px">UF<select name="uf"><option value=""></option>${UFS.map((u) => `<option ${u === (c.uf || 'ES') ? 'selected' : ''}>${u}</option>`).join('')}</select></label>
    </div>
    <div class="linha">
      <label class="campo" style="max-width:150px">CEP<input name="cep" maxlength="9" value="${esc(c.cep || '')}" placeholder="00000-000"></label>
      <label class="campo" style="flex:3 1 240px">ENDEREÇO<input name="logradouro" maxlength="160" value="${esc(c.logradouro || '')}" placeholder="Rua, avenida…"></label>
      <label class="campo" style="max-width:110px">NÚMERO<input name="numero" maxlength="20" value="${esc(c.numero || '')}"></label>
    </div>
    <div class="linha">
      <label class="campo">COMPLEMENTO<input name="complemento" maxlength="80" value="${esc(c.complemento || '')}"></label>
      <label class="campo">BAIRRO<input name="bairro" maxlength="80" value="${esc(c.bairro || '')}"></label>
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
      <label class="campo" style="max-width:190px">AQUISIÇÃO<select name="aquisicao">${Object.entries(AQUISICAO).map(([k, [n]]) => `<option value="${k}" ${(c.aquisicao || 'paga') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    </div>
    <label class="campo">ETIQUETAS (separadas por vírgula)<input name="tags" maxlength="200" value="${esc((c.tags || []).join(', '))}" placeholder="vip, recorrente, prefeitura"></label>
    <label class="campo">OBSERVAÇÕES<textarea name="observacoes" rows="3" maxlength="2000">${esc(c.observacoes || '')}</textarea></label>`;
}
export function dadosCliente(fd) {
  return {
    modulo: val(fd, 'modulo'), tipo: val(fd, 'tipo') || 'PJ', nome: val(fd, 'nome'), contato: val(fd, 'contato'), momento: val(fd, 'momento'), objetivo: val(fd, 'objetivo'),
    servico_contratado: val(fd, 'servico_contratado'), aquisicao: val(fd, 'aquisicao') || 'paga', contratado_em: val(fd, 'contratado_em'), razao_social: val(fd, 'razao_social'), cep: val(fd, 'cep'), logradouro: val(fd, 'logradouro'),
    numero: val(fd, 'numero'), complemento: val(fd, 'complemento'), bairro: val(fd, 'bairro'), empresa: val(fd, 'empresa'), documento: val(fd, 'documento'),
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
  const { data: doms } = await sb.from('dominios').select('*').eq('cliente_id', c.id).order('vencimento');
  const zap = (c.telefone || '').replace(/\D/g, '');
  // Par rótulo/valor da ficha; campo vazio não aparece.
  const dado = (rotulo, valor, largo = false) => (valor ? `<div class="fc-dado${largo ? ' fc-largo' : ''}"><dt>${rotulo}</dt><dd>${esc(valor)}</dd></div>` : '');
  const endereco = [[c.logradouro, c.numero].filter(Boolean).join(', '), c.complemento, c.bairro].filter(Boolean).join(' · ');
  const cidade = [c.cidade, c.uf].filter(Boolean).join('/');
  const blocoCadastro = [dado('Contato', c.contato), dado('Telefone', c.telefone), dado('E-mail', c.email), dado('CPF/CNPJ', c.documento), dado('Razão social', c.razao_social), dado('Segmento', c.segmento), dado('Endereço', endereco, true), dado('Cidade', cidade), dado('CEP', c.cep), dado('Origem', c.origem)].join('');
  const blocoNegocio = [dado('Serviço contratado', c.servico_contratado), dado('Contratado em', c.contratado_em ? dataBR(c.contratado_em) : ''), dado('Momento', c.momento), dado('Objetivo', c.objetivo, true)].join('');
  const tarefasHtml = (tar.data || []).map((t) => `<li class="fc-tarefa${t.feito ? ' feita' : ''}"><label><input type="checkbox" data-tarefa="${t.id}" ${t.feito ? 'checked' : ''} aria-label="Concluir ${esc(t.titulo)}"><span>${esc(t.titulo)}</span></label><time class="fc-num ${!t.feito && t.vence_em && t.vence_em < hojeISO() ? 'ruim' : ''}">${dataBR(t.vence_em)}</time></li>`).join('');
  const j = janela({
    titulo: `${c.nome}${c.empresa ? ' · ' + c.empresa : ''}`, largura: 1000,
    corpo: `
    <div class="fc">
      <header class="fc-topo">
        <div class="fc-selos">${seloModulo(c.modulo)} <span class="selo" style="background:${STATUS[c.status][1]}">${STATUS[c.status][0]}</span>${c.aquisicao && c.aquisicao !== 'paga' ? ` <span class="selo" style="background:${AQUISICAO[c.aquisicao][1]}" title="Controle interno">${AQUISICAO[c.aquisicao][0]}</span>` : ''}</div>
        <div class="fc-acoes">
          ${c.email ? `<a class="fc-btn fantasma" href="mailto:${esc(c.email)}">E-mail</a>` : ''}
          ${zap ? `<a class="fc-btn fantasma" href="https://wa.me/${zap.length <= 11 ? '55' + zap : zap}" target="_blank" rel="noopener" title="Abrir conversa no WhatsApp">WhatsApp ↗</a>` : ''}
          <button type="button" class="fc-btn contorno" data-editar>Editar cadastro</button>
          ${c.status === 'lead' ? '<button type="button" class="fc-btn destaque" data-virou>Virou cliente</button>' : ''}
        </div>
      </header>

      <div class="fc-grade2">
        <section class="fc-card"><h3>Cadastro</h3>${blocoCadastro ? `<dl class="fc-dados">${blocoCadastro}</dl>` : '<p class="fc-vazio">Sem dados de cadastro.</p>'}</section>
        <section class="fc-card"><h3>Negócio</h3>${blocoNegocio ? `<dl class="fc-dados">${blocoNegocio}</dl>` : '<p class="fc-vazio">Ainda não contratou.</p>'}
          ${c.observacoes ? `<div class="fc-obs"><span>Observações internas</span><p>${esc(c.observacoes)}</p></div>` : ''}</section>
      </div>

      ${visao360(res.data, c, doms || [])}

      ${(doms || []).length ? `<section class="fc-card"><h3>Domínios</h3>
        <table class="fc-tab fc-recolhe"><thead><tr><th>Domínio</th><th class="num">Vencimento</th><th class="num">Situação</th></tr></thead>
        <tbody>${doms.map((d) => `<tr><td>${esc(d.dominio)}</td><td class="num">${dataBR(d.vencimento)}</td><td class="num">${seloDom(d)}</td></tr>`).join('')}</tbody></table></section>` : ''}

      <section class="fc-card"><h3>Registrar contato</h3>
        <div class="fc-form">
          <label class="fc-campo"><span>Tipo</span><select name="tipo">${Object.entries(TIPOS_CONTATO).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
          <label class="fc-campo fc-span2"><span>O que aconteceu</span><input name="descricao" maxlength="1000" placeholder="Ex.: liguei, pediu proposta para o evento de março"></label>
          <label class="fc-campo fc-span2"><span>Próximo passo <em>(opcional)</em></span><input name="tarefa" maxlength="200" placeholder="Ex.: enviar proposta"></label>
          <label class="fc-campo"><span>Para quando</span><input name="vence_em" type="date"></label>
        </div>
        <div class="fc-rodape-form"><button type="button" class="fc-btn primario" data-registrar>Registrar</button></div>
      </section>

      <div class="fc-grade2">
        <section class="fc-card"><h3>Tarefas</h3>${tarefasHtml ? `<ul class="fc-lista">${tarefasHtml}</ul>` : '<p class="fc-vazio">Nenhuma tarefa.</p>'}
          <h3>Oportunidades</h3>${(ops.data || []).length ? `<table class="fc-tab"><tbody>${ops.data.map((o) => `<tr><td>${esc(o.titulo)}<small>${esc(o.etapa)}</small></td><td class="num">${reais(o.valor)}</td></tr>`).join('')}</tbody></table>` : '<p class="fc-vazio">Nenhuma oportunidade.</p>'}
          ${(ia.data || []).length ? `<h3>Empresa de IA</h3><ul class="fc-lista">${ia.data.map((t) => `<li class="fc-hist"><div>${esc(t.titulo)}</div><small>${esc([t.ia_funcionarios?.nome, dataBR(t.criado_em), t.status.replace('_', ' ')].filter((x) => x && x !== '—').join(' · '))}</small></li>`).join('')}</ul>` : ''}</section>
        <section class="fc-card"><h3>Histórico</h3>${(hist.data || []).length ? `<ul class="fc-lista">${hist.data.map((h) => `<li class="fc-hist"><small class="fc-num">${new Date(h.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${TIPOS_CONTATO[h.tipo]} · ${esc(nomeMembro(h.autor))}</small><div>${esc(h.descricao)}</div></li>`).join('')}</ul>` : '<p class="fc-vazio">Nenhum contato registrado ainda.</p>'}</section>
      </div>
    </div>`,
  });
  const f = j.form;
  f.querySelector('[data-editar]').onclick = () => { j.fechar(); editar(c, recarregar); };
  f.querySelector('[data-novo-contrato]')?.addEventListener('click', () => { j.fechar(); editarContrato(null, () => ficha(c, recarregar), c); });
  f.querySelectorAll('[data-contrato]').forEach((b) => {
    b.onclick = () => { j.fechar(); editarContrato((res.data?.lista_contratos || []).find((k) => k.id === Number(b.dataset.contrato)), () => ficha(c, recarregar), c); };
    b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.onclick(); } };
  });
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

function visao360(r, c = {}, doms = []) {
  if (!r) return '';
  const conv = r.orcamentos_emitidos ? Math.round((r.orcamentos_aceitos / r.orcamentos_emitidos) * 100) : 0;
  const ticket = r.contratos ? r.valor_contratado / r.contratos : 0;
  const vig = (r.lista_contratos || []).filter((k) => k.status === 'vigente').sort((a, b) => (a.fim || '9999') < (b.fim || '9999') ? -1 : 1);
  const atual = vig[0];
  const kpi = (valor, rotulo, extra = '') => `<div class="fc-kpi"><span>${rotulo}</span><strong class="fc-num ${extra}">${valor}</strong></div>`;
  const situacao = atual
    ? { tom: 'ok', titulo: `Contrato vigente · ${esc(atual.numero)}`, texto: `${esc(atual.objeto)} · ${esc(TIPOS_CONTRATO[atual.tipo])} · ${dataBR(atual.inicio)} a ${atual.fim ? dataBR(atual.fim) : 'indeterminado'}`, selos: seloVig(atual) + (atual.renovacao_automatica ? ' <span class="selo" style="background:#23415E">Renovação automática</span>' : '') }
    : c.aquisicao && c.aquisicao !== 'paga'
      ? { tom: 'info', titulo: 'Sem contrato ativo', texto: `${esc(c.servico_contratado || 'Serviço')} em ${c.aquisicao === 'cortesia' ? 'cortesia' : 'permuta'}${c.contratado_em ? ', entregue em ' + dataBR(c.contratado_em) : ''}. Não gera receita nem contrato (controle interno).`, selos: '' }
      : { tom: 'alerta', titulo: 'Sem contrato ou manutenção vigente', texto: '', selos: '' };
  return `
  <section class="fc-card"><h3>Visão 360°</h3>
    <div class="fc-situacao ${situacao.tom}"><div><strong>${situacao.titulo}</strong>${situacao.texto ? `<p>${situacao.texto}</p>` : ''}</div>${situacao.selos ? `<div class="fc-selos">${situacao.selos}</div>` : ''}</div>
    <div class="fc-kpis">
      <div class="fc-grupo"><h4>Receita</h4>
        ${kpi(reais(r.valor_contratado), 'Total contratado (TCV)')}${kpi(reais(r.receita_realizada), 'Faturado (LTV)')}${kpi(reais(r.receita_recorrente_mensal), 'Recorrente mensal (MRR)')}${kpi(reais(r.a_receber), r.em_atraso > 0 ? `A receber · ${reais(r.em_atraso)} em atraso` : 'A receber', r.em_atraso > 0 ? 'ruim' : '')}</div>
      <div class="fc-grupo"><h4>Comercial</h4>
        ${kpi(r.orcamentos_emitidos, 'Orçamentos emitidos')}${kpi(reais(r.valor_orcado), 'Valor orçado')}${kpi(`${conv}%`, `Conversão (${r.orcamentos_aceitos} aprovado${r.orcamentos_aceitos === 1 ? '' : 's'})`)}</div>
      <div class="fc-grupo"><h4>Relacionamento</h4>
        ${kpi(r.contratos, 'Serviços contratados')}${kpi(reais(ticket), 'Ticket médio')}${kpi(r.cliente_desde ? dataBR(r.cliente_desde) : '—', 'Cliente desde')}</div>
    </div>
    <div class="fc-subtitulo"><h4>Contratos</h4><button type="button" class="fc-btn contorno pequeno" data-novo-contrato>+ Contrato</button></div>
    ${(r.lista_contratos || []).length ? `<table class="fc-tab fc-recolhe fc-clicavel"><thead><tr><th>Contrato</th><th>Vigência</th><th class="num">Valor</th><th class="num">Situação</th></tr></thead><tbody>
      ${r.lista_contratos.map((k) => `<tr data-contrato="${k.id}" tabindex="0" role="button"><td><strong>${esc(k.numero)}</strong> · ${esc(k.objeto)}<small>${esc(TIPOS_CONTRATO[k.tipo])}</small></td><td class="fc-num">${dataBR(k.inicio)} a ${k.fim ? dataBR(k.fim) : 'indeterminado'}</td><td class="num">${reais(k.valor_total)}${Number(k.valor_mensal) ? `<small>${reais(k.valor_mensal)}/mês</small>` : ''}</td><td class="num">${seloVig(k)}</td></tr>`).join('')}</tbody></table>` : '<p class="fc-vazio">Nenhum contrato registrado.</p>'}
    <div class="fc-subtitulo"><h4>Orçamentos</h4></div>
    ${(r.orcamentos || []).length ? `<table class="fc-tab fc-recolhe"><thead><tr><th>Proposta</th><th>Emitido</th><th class="num">Total</th><th class="num">Situação</th></tr></thead><tbody>
      ${r.orcamentos.map((o) => `<tr><td><strong>${esc(o.titulo)}</strong><small>${esc(o.itens || '—')}</small></td><td class="fc-num">${dataBR(o.criado_em)}${o.validade ? `<small>validade ${dataBR(o.validade)}</small>` : ''}</td><td class="num">${reais(o.total)}</td><td class="num"><span class="selo" style="background:${ST_ORC[o.status]?.[1] || '#5E5850'}">${esc(ST_ORC[o.status]?.[0] || o.status)}</span></td></tr>`).join('')}</tbody></table>` : '<p class="fc-vazio">Nenhum orçamento emitido. Crie em Vendas → Propostas.</p>'}
  </section>`;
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
  const jc = janela({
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
      <p class="aviso">Deixe o fim da vigência em branco para prazo indeterminado. Um contrato vigente transforma o orçamentário em cliente automaticamente.</p>
      ${k ? `<div class="ia-acoes"><button type="button" class="btn" data-doc>GERAR DOCUMENTO DO CONTRATO</button>${modulosDe('financeiro').includes(k.modulo) ? '<button type="button" class="btn" data-cobrar>GERAR COBRANÇAS NO FINANCEIRO</button>' : ''}</div>` : ''}`,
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
  const m = jc.fundo;
    m?.querySelector('[data-doc]')?.addEventListener('click', () => documentoContrato(k));
    m?.querySelector('[data-cobrar]')?.addEventListener('click', async (e) => {
      if (!confirm('Gerar os títulos a receber deste contrato no Financeiro? Parcelas já geradas não se repetem.')) return;
      e.target.disabled = true;
      try { const n = checar(await sb.rpc('contrato_gerar_cobrancas', { p_contrato: k.id })); aviso(n ? `${n} cobrança${n === 1 ? '' : 's'} lançada${n === 1 ? '' : 's'} em Contas a receber.` : 'Nenhuma cobrança nova: as parcelas já existem.'); }
      catch (err) { aviso(err.message, true); } finally { e.target.disabled = false; }
    });
}

// ---------------- documento do contrato (modelo para impressão / PDF) ----------------
async function documentoContrato(k) {
  const [{ data: emp }, { data: cli }] = await Promise.all([
    sb.from('empresa').select('dados').eq('modulo', k.modulo).maybeSingle(),
    sb.from('clientes').select('*').eq('id', k.cliente_id).maybeSingle(),
  ]);
  const e = emp?.dados || {}, c = cli || {};
  const end = [[c.logradouro, c.numero].filter(Boolean).join(', '), c.complemento, c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep ? 'CEP ' + c.cep : ''].filter(Boolean).join(', ');
  const doc = (c.documento || '').replace(/\D/g, '').length > 11 ? 'CNPJ' : 'CPF';
  const prazo = k.fim ? `de ${dataBR(k.inicio)} a ${dataBR(k.fim)}` : `a partir de ${dataBR(k.inicio)}, por prazo indeterminado`;
  const pag = k.periodicidade === 'unico' ? `${reais(k.valor_total)} (valor total), em pagamento único` : `${reais(k.valor_mensal || k.valor_total)} por mês, com cobrança ${PERIODOS[k.periodicidade].toLowerCase()}${Number(k.valor_total) ? `, totalizando ${reais(k.valor_total)} no período contratado` : ''}`;
  const w = window.open('', '_blank');
  if (!w) return aviso('Libere as janelas pop-up para gerar o documento.', true);
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Contrato ${esc(k.numero)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@1,800&family=Inter:wght@400;600&display=swap" rel="stylesheet">
  <style>body{font-family:Inter,sans-serif;color:#1A1A1A;padding:40px;max-width:820px;margin:auto;font-size:11pt;line-height:1.55}
  header{border-bottom:4px solid #E47800;padding-bottom:12px;margin-bottom:18px}h1{font-family:Montserrat,sans-serif;font-style:italic;font-weight:800;font-size:18pt;margin:0}
  h2{font-size:11pt;margin:18px 0 4px;text-transform:uppercase}p{margin:0 0 8px;text-align:justify}.ass{display:flex;gap:40px;margin-top:60px}.ass div{flex:1;border-top:1px solid #1A1A1A;padding-top:6px;text-align:center;font-size:10pt}
  .nota{font-size:9pt;color:#5E5850;border:1px dashed #C8BFB3;padding:8px;margin-top:30px}@media print{body{padding:0}.nota,button{display:none}}</style></head><body>
  <header><h1>Contrato de Prestação de Serviços nº ${esc(k.numero)}</h1><div>${esc(TIPOS_CONTRATO[k.tipo])}</div></header>
  <h2>1. Partes</h2>
  <p><strong>CONTRATADA:</strong> ${esc(e.razao_social || e.nome_fantasia || 'BK Serviços & Sistemas')}${e.cnpj ? `, inscrita no CNPJ sob o nº ${esc(e.cnpj)}` : ''}${e.nome_fantasia && e.razao_social ? `, nome fantasia ${esc(e.nome_fantasia)}` : ''}${e.email ? `, e-mail ${esc(e.email)}` : ''}${e.whatsapp ? `, telefone ${esc(e.whatsapp)}` : ''}.</p>
  <p><strong>CONTRATANTE:</strong> ${esc(c.razao_social || c.nome || '[nome do contratante]')}${c.documento ? `, inscrito(a) no ${doc} sob o nº ${esc(c.documento)}` : ', [CPF/CNPJ]'}${end ? `, com endereço em ${esc(end)}` : ', [endereço]'}${c.contato ? `, neste ato representado(a) por ${esc(c.contato)}` : ''}.</p>
  <h2>2. Objeto</h2><p>${esc(k.objeto)}${k.observacoes ? `. ${esc(k.observacoes)}` : '.'}</p>
  <h2>3. Vigência</h2><p>Este contrato vigora ${prazo}${k.renovacao_automatica ? ', renovando-se automaticamente por igual período, salvo manifestação contrária de qualquer das partes' : ''}. Qualquer das partes pode solicitar o encerramento mediante aviso prévio por escrito de ${k.aviso_previo_dias} dias.</p>
  <h2>4. Valor e forma de pagamento</h2><p>Pelos serviços, a CONTRATANTE pagará ${pag}${e.pix ? `, por Pix (chave ${esc(e.pix)}) ou boleto` : ''}. O atraso no pagamento poderá implicar multa de 2% e juros de 1% ao mês sobre o valor devido.</p>
  <h2>5. Obrigações da CONTRATADA</h2><p>Executar os serviços descritos no objeto com qualidade técnica e dentro dos prazos combinados, manter sigilo sobre as informações da CONTRATANTE e comunicar com antecedência qualquer fato que possa afetar a entrega.</p>
  <h2>6. Obrigações da CONTRATANTE</h2><p>Fornecer as informações, conteúdos, acessos e aprovações necessários à execução dos serviços, e efetuar os pagamentos nas datas acordadas.</p>
  <h2>7. Propriedade e uso do material</h2><p>Após a quitação, os materiais entregues dentro do objeto passam a ser de uso da CONTRATANTE. A CONTRATADA poderá citar o trabalho em seu portfólio, salvo pedido contrário por escrito.</p>
  <h2>8. Rescisão</h2><p>O descumprimento de qualquer cláusula permite a rescisão do contrato pela parte prejudicada, mediante notificação por escrito, ficando a CONTRATANTE responsável pelos valores dos serviços já executados.</p>
  <h2>9. Foro</h2><p>Fica eleito o foro da comarca de [cidade]/ES para dirimir questões oriundas deste contrato.</p>
  <p style="margin-top:24px">[cidade]/ES, ${new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
  <div class="ass"><div>CONTRATADA<br>${esc(e.razao_social || e.nome_fantasia || 'BK Serviços & Sistemas')}</div><div>CONTRATANTE<br>${esc(c.razao_social || c.nome || '')}</div></div>
  <div class="nota">Modelo gerado pela Área da Empresa de IA. Revise as cláusulas e os campos entre [colchetes] antes de enviar; para segurança jurídica, valide com um advogado. Para assinar digitalmente, salve em PDF e use a assinatura do gov.br (assinador.iti.br) ou a plataforma de sua preferência.</div>
  <p style="text-align:center;margin-top:20px"><button onclick="print()">Imprimir ou salvar em PDF</button></p></body></html>`);
  w.document.close();
}

// ---------------- domínios (Registro.br) ----------------
const MARCOS_DOM = [[180, '6 meses'], [30, '1 mês'], [7, '7 dias'], [1, '1 dia']];
function seloDom(d) {
  if (d.status !== 'ativo') return `<span class="selo" style="background:#5E5850">${esc({ expirado: 'Expirado', transferido: 'Transferido', cancelado: 'Cancelado' }[d.status])}</span>`;
  const n = diasAte(d.vencimento);
  if (n < 0) return `<span class="selo" style="background:#A33A2B">Vencido há ${-n} dia${n === -1 ? '' : 's'}</span>`;
  if (n <= 30) return `<span class="selo" style="background:#A33A2B">Vence em ${n} dia${n === 1 ? '' : 's'}</span>`;
  if (n <= 180) return `<span class="selo" style="background:#A85400">Vence em ${n} dias</span>`;
  return `<span class="selo" style="background:#2F6B45">${n} dias para vencer</span>`;
}

async function dominios(caixa, recarregar) {
  const lista = checar(await comFiltro(sb.from('dominios').select('*, clientes(nome)'), AREA).order('vencimento'));
  const ativos = lista.filter((d) => d.status === 'ativo');
  const ate = (n) => ativos.filter((d) => { const x = diasAte(d.vencimento); return x >= 0 && x <= n; }).length;
  caixa.innerHTML = `
  <div class="kpis">
    <div class="perg kpi"><span>DOMÍNIOS ATIVOS</span><strong>${ativos.length}</strong><small>monitorados</small></div>
    <div class="perg kpi"><span>EM 30 DIAS</span><strong class="${ate(30) ? 'ruim' : ''}">${ate(30)}</strong><small>renovar com urgência</small></div>
    <div class="perg kpi"><span>EM 6 MESES</span><strong class="${ate(180) ? 'alerta' : ''}">${ate(180)}</strong><small>avisar o cliente</small></div>
    <div class="perg kpi"><span>VENCIDOS</span><strong class="${ativos.filter((d) => diasAte(d.vencimento) < 0).length ? 'ruim' : ''}">${ativos.filter((d) => diasAte(d.vencimento) < 0).length}</strong><small>risco de perder o endereço</small></div>
  </div>
  <section class="perg moldura"><div class="faixa">DOMÍNIOS <span style="display:flex;gap:8px"><a class="btn" href="https://registro.br/painel/" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">PAINEL DO REGISTRO.BR ↗</a><button class="btn principal" id="novo" style="min-height:36px">+ NOVO DOMÍNIO</button></span></div><div class="corpo">
    <div class="tabela-caixa"><table><thead><tr><th>DOMÍNIO</th><th>CLIENTE</th><th>REGISTRADOR</th><th>TITULAR</th><th>EXPIRAÇÃO</th><th>SITUAÇÃO</th></tr></thead><tbody>
    ${lista.map((d) => `<tr class="clicavel" data-id="${d.id}" tabindex="0"><td><strong>${esc(d.dominio)}</strong>${d.renovacao_automatica ? '<br><small class="sub">renovação automática</small>' : ''}</td><td>${esc(d.clientes?.nome || 'BK Serviços & Sistemas (próprio)')}</td>
      <td>${esc(d.registrador)}</td><td>${esc(d.titular || '—')}</td><td>${dataBR(d.vencimento)}</td><td>${seloDom(d)}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum domínio monitorado.</td></tr>'}
    </tbody></table></div>
    <p class="aviso">Você recebe uma notificação no celular quando faltarem 6 meses, 1 mês, 7 dias e 1 dia para a expiração de cada domínio ativo. Depois de renovar no Registro.br, atualize aqui a nova data de expiração.</p>
  </div></section>`;
  caixa.querySelector('#novo').onclick = () => editarDominio(null, recarregar);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const abrir = () => editarDominio(lista.find((d) => d.id === Number(tr.dataset.id)), recarregar);
    tr.onclick = abrir; tr.onkeydown = (e) => { if (e.key === 'Enter') abrir(); };
  });
}

async function editarDominio(d, depois) {
  const clientes = checar(await comFiltro(sb.from('clientes').select('id, nome, modulo'), AREA).order('nome'));
  const v = { registrador: 'Registro.br', status: 'ativo', modulo: 'bk', ...(d || {}) };
  janela({
    titulo: d ? `DOMÍNIO · ${d.dominio}` : 'NOVO DOMÍNIO',
    corpo: `${d ? `<input type="hidden" name="modulo" value="${esc(d.modulo)}">` : campoModulo(AREA, v.modulo)}
      <label class="campo">DOMÍNIO<input name="dominio" required maxlength="253" value="${esc(v.dominio || '')}" placeholder="exemplo.com.br" autocapitalize="off"></label>
      <label class="campo">CLIENTE<select name="cliente_id"><option value="">BK Serviços & Sistemas (domínio próprio)</option>${clientes.map((c) => `<option value="${c.id}" ${c.id === v.cliente_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
      <div class="linha">
        <label class="campo">REGISTRADOR<input name="registrador" maxlength="60" value="${esc(v.registrador)}"></label>
        <label class="campo">TITULAR<input name="titular" maxlength="160" value="${esc(v.titular || '')}"></label>
      </div>
      <div class="linha" style="align-items:flex-end">
        <label class="campo">DATA DE EXPIRAÇÃO<input name="vencimento" type="date" required value="${esc(v.vencimento || '')}"></label>
        <label class="campo">SITUAÇÃO<select name="status">${[['ativo', 'Ativo'], ['expirado', 'Expirado'], ['transferido', 'Transferido'], ['cancelado', 'Cancelado']].map(([a, n]) => `<option value="${a}" ${a === v.status ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo" style="flex-direction:row;align-items:center;gap:8px;min-height:44px"><input type="checkbox" name="renovacao_automatica" ${v.renovacao_automatica ? 'checked' : ''} style="width:auto"> Renovação automática</label>
      </div>
      <label class="campo">OBSERVAÇÕES<textarea name="observacoes" rows="2" maxlength="1000">${esc(v.observacoes || '')}</textarea></label>
      <p class="aviso">Avisos: ${MARCOS_DOM.map(([, n]) => n).join(', ')} antes da expiração.</p>`,
    salvar: async (fd) => {
      const dom = String(val(fd, 'dominio') || '').toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
      if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(dom)) throw new Error('Domínio inválido. Ex.: exemplo.com.br');
      const dados = { modulo: val(fd, 'modulo'), dominio: dom, cliente_id: val(fd, 'cliente_id') ? Number(val(fd, 'cliente_id')) : null, registrador: val(fd, 'registrador') || 'Registro.br',
        titular: val(fd, 'titular'), vencimento: val(fd, 'vencimento'), status: val(fd, 'status'), renovacao_automatica: fd.get('renovacao_automatica') === 'on', observacoes: val(fd, 'observacoes'), atualizado_em: new Date().toISOString() };
      if (d) checar(await sb.from('dominios').update(dados).eq('id', d.id));
      else checar(await sb.from('dominios').insert(dados));
      aviso(d ? 'Domínio atualizado.' : 'Domínio cadastrado.');
      return true;
    },
    depois,
  });
}
