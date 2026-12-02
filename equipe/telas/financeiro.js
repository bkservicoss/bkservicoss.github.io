// Financeiro: painel, contas a receber e a pagar (com baixa e recorrência), fluxo de caixa realizado e previsto,
// DRE gerencial por módulo (inclui as receitas da loja da Storyworks e das cobranças do WebBuilder) e plano de contas.
import { sb, esc, reais, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo } from '../nucleo.js';
import { moldar, seletorFiltro, comFiltro, filtroModulo, campoModulo, janela, val, num, checar, baixarCSV, euMesmo, primeiroDoMes, ultimoDoMes } from './comum.js';

const AREA = 'financeiro';
const FORMAS = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão', transferencia: 'Transferência', dinheiro: 'Dinheiro', outro: 'Outro' };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const somaDias = (iso, d) => { const x = new Date(iso + 'T12:00:00'); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
const somaMes = (iso, n) => { const x = new Date(iso.slice(0, 7) + '-01T12:00:00'); x.setMonth(x.getMonth() + n); return x.toISOString().slice(0, 10); };
const rotuloMes = (iso) => `${MESES[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`;

let aba = 'painel';
let categorias = [];

export async function mostrar(alvo) {
  const abas = { painel: 'PAINEL', receber: 'CONTAS A RECEBER', pagar: 'CONTAS A PAGAR', fluxo: 'FLUXO DE CAIXA', dre: 'DRE GERENCIAL', categorias: 'PLANO DE CONTAS' };
  const caixa = moldar(alvo, {
    titulo: 'Financeiro', destaque: '· gestão', sub: 'Contas, fluxo de caixa e resultado de cada módulo.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  categorias = checar(await sb.from('categorias_fin').select('*').order('tipo').order('nome'));
  await ({ painel, receber: (c, r) => titulos(c, r, 'receber'), pagar: (c, r) => titulos(c, r, 'pagar'), fluxo, dre, categorias: planoContas })[aba](caixa, () => mostrar(alvo));
}

const nomeCat = (id) => categorias.find((c) => c.id === id)?.nome || '—';
const atrasado = (t) => t.status === 'aberto' && t.vencimento < hojeISO();

// ---------------- painel ----------------
async function painel(caixa, recarregar) {
  const hoje = hojeISO(), ini = primeiroDoMes(hoje), fim = ultimoDoMes(hoje);
  const [abertos, pagosMes, extras] = await Promise.all([
    comFiltro(sb.from('titulos').select('*'), AREA).eq('status', 'aberto').lte('vencimento', somaDias(hoje, 90)).order('vencimento').then(checar),
    comFiltro(sb.from('titulos').select('*'), AREA).eq('status', 'pago').gte('pago_em', ini).lte('pago_em', fim).then(checar),
    sb.rpc('receitas_modulos', { p_ini: ini, p_fim: fim }).then(checar),
  ]);
  const m = filtroModulo(AREA);
  const ext = (extras || []).filter((x) => !m || x.modulo === m);
  const soma = (a, f = (t) => Number(t.valor_pago ?? t.valor)) => a.reduce((s, t) => s + f(t), 0);
  const entradas = soma(pagosMes.filter((t) => t.tipo === 'receber')) + ext.reduce((s, x) => s + Number(x.valor), 0);
  const saidas = soma(pagosMes.filter((t) => t.tipo === 'pagar'));
  const venc = abertos.filter(atrasado);
  const prox = (dias, tipo) => abertos.filter((t) => t.tipo === tipo && t.vencimento <= somaDias(hoje, dias)).reduce((s, t) => s + Number(t.valor), 0);
  caixa.innerHTML = `
  <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
  <div class="kpis">
    <div class="perg kpi"><span>ENTRADAS NO MÊS</span><strong class="ok">${reais(entradas)}</strong><small>recebido, incluindo loja e cobranças dos módulos</small></div>
    <div class="perg kpi"><span>SAÍDAS NO MÊS</span><strong class="ruim">${reais(saidas)}</strong><small>pago</small></div>
    <div class="perg kpi"><span>RESULTADO DO MÊS</span><strong>${reais(entradas - saidas)}</strong><small>entradas − saídas</small></div>
    <div class="perg kpi"><span>EM ATRASO</span><strong class="${venc.length ? 'ruim' : ''}">${venc.length}</strong><small>${reais(soma(venc, (t) => Number(t.valor)))} vencidos</small></div>
  </div>
  <section class="perg moldura"><div class="faixa">PREVISÃO</div><div class="corpo"><div class="tabela-caixa"><table>
    <thead><tr><th></th><th>PRÓXIMOS 7 DIAS</th><th>30 DIAS</th><th>90 DIAS</th></tr></thead><tbody>
    <tr><td>A receber</td><td class="ok">${reais(prox(7, 'receber'))}</td><td class="ok">${reais(prox(30, 'receber'))}</td><td class="ok">${reais(prox(90, 'receber'))}</td></tr>
    <tr><td>A pagar</td><td class="ruim">${reais(prox(7, 'pagar'))}</td><td class="ruim">${reais(prox(30, 'pagar'))}</td><td class="ruim">${reais(prox(90, 'pagar'))}</td></tr>
    <tr><td><strong>Saldo previsto</strong></td>${[7, 30, 90].map((d) => `<td><strong>${reais(prox(d, 'receber') - prox(d, 'pagar'))}</strong></td>`).join('')}</tr>
  </tbody></table></div></div></section>
  <section class="perg moldura"><div class="faixa">VENCIDOS E PRÓXIMOS VENCIMENTOS</div><div class="corpo"><div class="tabela-caixa"><table>
    <thead><tr><th>VENCIMENTO</th><th>MÓDULO</th><th>TIPO</th><th>DESCRIÇÃO</th><th>VALOR</th></tr></thead><tbody>
    ${abertos.filter((t) => t.vencimento <= somaDias(hoje, 15)).map((t) => `<tr><td class="${atrasado(t) ? 'ruim' : ''}">${dataBR(t.vencimento)}</td><td>${seloModulo(t.modulo)}</td><td>${t.tipo === 'receber' ? 'A receber' : 'A pagar'}</td><td>${esc(t.descricao)}</td><td>${reais(t.valor)}</td></tr>`).join('')
      || '<tr><td colspan="5" class="vazio">Nada vencendo nos próximos 15 dias.</td></tr>'}
  </tbody></table></div></div></section>`;
}

// ---------------- contas a receber / a pagar ----------------
const filtrosTit = { receber: { status: 'aberto', de: '', ate: '' }, pagar: { status: 'aberto', de: '', ate: '' } };
async function titulos(caixa, recarregar, tipo) {
  const f = filtrosTit[tipo];
  let q = comFiltro(sb.from('titulos').select('*, clientes(nome)'), AREA).eq('tipo', tipo).order('vencimento');
  if (f.status === 'atrasado') q = q.eq('status', 'aberto').lt('vencimento', hojeISO());
  else if (f.status) q = q.eq('status', f.status);
  if (f.de) q = q.gte('vencimento', f.de);
  if (f.ate) q = q.lte('vencimento', f.ate);
  const lista = checar(await q);
  const total = lista.reduce((s, t) => s + Number(t.status === 'pago' ? (t.valor_pago ?? t.valor) : t.valor), 0);
  const nome = tipo === 'receber' ? 'A RECEBER' : 'A PAGAR';
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">CONTAS ${nome} · ${reais(total)} <span style="display:flex;gap:8px"><button class="btn" id="exp">EXPORTAR CSV</button><button class="btn principal" id="novo" style="min-height:36px">+ NOVA CONTA</button></span></div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}
      <label class="campo" style="max-width:180px">SITUAÇÃO<select id="st">${[['aberto', 'Em aberto'], ['atrasado', 'Em atraso'], ['pago', tipo === 'receber' ? 'Recebidas' : 'Pagas'], ['cancelado', 'Canceladas'], ['', 'Todas']].map(([k, n]) => `<option value="${k}" ${k === f.status ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="campo" style="max-width:170px">VENCE DE<input type="date" id="de" value="${f.de}"></label><label class="campo" style="max-width:170px">ATÉ<input type="date" id="ate" value="${f.ate}"></label></div>
    <div class="tabela-caixa"><table><thead><tr><th>VENCIMENTO</th><th>MÓDULO</th><th>DESCRIÇÃO</th><th>${tipo === 'receber' ? 'CLIENTE' : 'FORNECEDOR'}</th><th>CATEGORIA</th><th>VALOR</th><th>SITUAÇÃO</th><th></th></tr></thead><tbody>
    ${lista.map((t) => `<tr data-id="${t.id}"><td class="${atrasado(t) ? 'ruim' : ''}">${dataBR(t.vencimento)}</td><td>${seloModulo(t.modulo)}</td>
      <td>${esc(t.descricao)}${t.recorrente ? ' <small class="sub">↻ mensal</small>' : ''}${t.parcela ? ` <small class="sub">${esc(t.parcela)}</small>` : ''}</td>
      <td>${esc(tipo === 'receber' ? (t.clientes?.nome || '—') : (t.fornecedor || '—'))}</td><td>${esc(nomeCat(t.categoria_id))}</td><td>${reais(t.status === 'pago' ? (t.valor_pago ?? t.valor) : t.valor)}</td>
      <td>${t.status === 'pago' ? `<span class="ok">${tipo === 'receber' ? 'Recebida' : 'Paga'} ${dataBR(t.pago_em)}</span>` : t.status === 'cancelado' ? 'Cancelada' : atrasado(t) ? '<span class="ruim">Em atraso</span>' : 'Em aberto'}</td>
      <td style="white-space:nowrap">${t.status === 'aberto' ? `<button class="btn principal" data-baixar style="min-height:32px">${tipo === 'receber' ? 'RECEBER' : 'PAGAR'}</button> ` : ''}<button class="btn" data-editar style="min-height:32px">Editar</button></td></tr>`).join('')
      || '<tr><td colspan="8" class="vazio">Nenhuma conta neste filtro.</td></tr>'}
    </tbody></table></div></div></section>`;
  caixa.querySelector('#st').onchange = (e) => { f.status = e.target.value; recarregar(); };
  caixa.querySelector('#de').onchange = (e) => { f.de = e.target.value; recarregar(); };
  caixa.querySelector('#ate').onchange = (e) => { f.ate = e.target.value; recarregar(); };
  caixa.querySelector('#novo').onclick = () => editarTitulo(null, tipo, recarregar);
  caixa.querySelector('#exp').onclick = () => baixarCSV(`contas-${tipo}`, ['Vencimento', 'Módulo', 'Descrição', tipo === 'receber' ? 'Cliente' : 'Fornecedor', 'Categoria', 'Valor', 'Situação', 'Pago em', 'Forma'],
    lista.map((t) => [dataBR(t.vencimento), MODULOS[t.modulo].nome, t.descricao, tipo === 'receber' ? t.clientes?.nome : t.fornecedor, nomeCat(t.categoria_id), String(t.valor).replace('.', ','), t.status, dataBR(t.pago_em), FORMAS[t.forma] || '']));
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const t = lista.find((x) => x.id === Number(tr.dataset.id));
    tr.querySelector('[data-editar]').onclick = () => editarTitulo(t, tipo, recarregar);
    tr.querySelector('[data-baixar]')?.addEventListener('click', () => baixar(t, recarregar));
  });
}

async function editarTitulo(t, tipo, recarregar) {
  const clientes = tipo === 'receber' ? ((await comFiltro(sb.from('clientes').select('id, nome, modulo'), AREA).order('nome')).data || []) : [];
  const cats = categorias.filter((c) => c.tipo === (tipo === 'receber' ? 'receita' : 'despesa'));
  const j = janela({
    titulo: t ? 'EDITAR CONTA' : `NOVA CONTA ${tipo === 'receber' ? 'A RECEBER' : 'A PAGAR'}`, largura: 600,
    corpo: `${campoModulo(AREA, t?.modulo)}
      <label class="campo">DESCRIÇÃO<input name="descricao" required maxlength="200" value="${esc(t?.descricao || '')}"></label>
      <div class="linha"><label class="campo">VALOR (R$)<input name="valor" inputmode="decimal" required value="${t ? String(t.valor).replace('.', ',') : ''}"></label>
        <label class="campo">VENCIMENTO<input name="vencimento" type="date" required value="${t?.vencimento || hojeISO()}"></label></div>
      <div class="linha"><label class="campo">CATEGORIA<select name="categoria_id"><option value="">—</option>${cats.map((c) => `<option value="${c.id}" ${c.id === t?.categoria_id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
        ${tipo === 'receber' ? `<label class="campo">CLIENTE<select name="cliente_id"><option value="">—</option>${clientes.map((c) => `<option value="${c.id}" ${c.id === t?.cliente_id ? 'selected' : ''}>${esc(c.nome)} (${MODULOS[c.modulo].curto})</option>`).join('')}</select></label>`
          : `<label class="campo">FORNECEDOR<input name="fornecedor" maxlength="120" value="${esc(t?.fornecedor || '')}"></label>`}</div>
      ${t ? '' : `<div class="linha"><label class="campo">REPETIR<select name="repetir"><option value="0">Não repetir</option><option value="mensal">Todo mês (gera a próxima ao baixar)</option><option value="parcelas">Parcelar</option></select></label>
        <label class="campo">Nº DE PARCELAS<input name="parcelas" type="number" min="2" max="48" value="2"></label></div>`}
      <label class="campo">OBSERVAÇÕES<textarea name="observacoes" rows="2" maxlength="1000">${esc(t?.observacoes || '')}</textarea></label>
      ${t ? `<div style="display:flex;gap:8px;flex-wrap:wrap">${t.status !== 'cancelado' ? '<button type="button" class="btn perigo" data-cancelar>CANCELAR CONTA</button>' : ''}${t.status === 'pago' ? '<button type="button" class="btn" data-estornar>DESFAZER BAIXA</button>' : ''}</div>` : ''}`,
    salvar: async (fd) => {
      const base = { modulo: val(fd, 'modulo'), tipo, descricao: val(fd, 'descricao'), valor: num(fd, 'valor'), vencimento: val(fd, 'vencimento'), categoria_id: val(fd, 'categoria_id') ? Number(val(fd, 'categoria_id')) : null, observacoes: val(fd, 'observacoes') };
      if (!(base.valor > 0)) throw new Error('Informe um valor maior que zero.');
      if (tipo === 'receber') base.cliente_id = val(fd, 'cliente_id') ? Number(val(fd, 'cliente_id')) : null;
      else base.fornecedor = val(fd, 'fornecedor');
      if (t) { checar(await sb.from('titulos').update(base).eq('id', t.id)); aviso('Conta atualizada.'); return true; }
      const repetir = val(fd, 'repetir');
      if (repetir === 'parcelas') {
        const n = Math.min(48, Math.max(2, Number(val(fd, 'parcelas')) || 2));
        const cada = Math.round(base.valor / n * 100) / 100;
        const linhas = Array.from({ length: n }, (_, i) => ({ ...base, valor: i === n - 1 ? Math.round((base.valor - cada * (n - 1)) * 100) / 100 : cada, vencimento: somaMes(base.vencimento, i).slice(0, 8) + base.vencimento.slice(8), parcela: `${i + 1}/${n}`, criado_por: euMesmo() }));
        checar(await sb.from('titulos').insert(linhas));
        aviso(`${n} parcelas lançadas.`);
      } else {
        checar(await sb.from('titulos').insert({ ...base, recorrente: repetir === 'mensal', criado_por: euMesmo() }));
        aviso('Conta lançada.');
      }
      return true;
    },
    depois: recarregar,
  });
  j.form.querySelector('[data-cancelar]')?.addEventListener('click', async () => {
    if (!confirm('Cancelar esta conta? Ela sai das previsões, mas fica no histórico.')) return;
    try { checar(await sb.from('titulos').update({ status: 'cancelado' }).eq('id', t.id)); aviso('Conta cancelada.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
  });
  j.form.querySelector('[data-estornar]')?.addEventListener('click', async () => {
    try { checar(await sb.from('titulos').update({ status: 'aberto', pago_em: null, valor_pago: null, forma: null }).eq('id', t.id)); aviso('Baixa desfeita.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
  });
}

function baixar(t, recarregar) {
  janela({
    titulo: `${t.tipo === 'receber' ? 'RECEBER' : 'PAGAR'} · ${t.descricao}`, botao: 'CONFIRMAR',
    corpo: `<div class="linha"><label class="campo">DATA<input name="pago_em" type="date" required value="${hojeISO()}"></label>
      <label class="campo">VALOR (R$)<input name="valor_pago" inputmode="decimal" required value="${String(t.valor).replace('.', ',')}"></label></div>
      <label class="campo">FORMA<select name="forma">${Object.entries(FORMAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
      <p class="aviso">Juros, multa ou desconto: ajuste o valor. ${t.recorrente ? 'Como é mensal, a conta do mês seguinte é criada sozinha.' : ''}</p>`,
    salvar: async (fd) => {
      checar(await sb.from('titulos').update({ status: 'pago', pago_em: val(fd, 'pago_em'), valor_pago: num(fd, 'valor_pago'), forma: val(fd, 'forma') }).eq('id', t.id));
      if (t.recorrente) {
        const { id, criado_em, pago_em, valor_pago, forma, clientes, ...resto } = t;
        checar(await sb.from('titulos').insert({ ...resto, status: 'aberto', vencimento: somaMes(t.vencimento, 1).slice(0, 8) + t.vencimento.slice(8), criado_por: euMesmo() }));
      }
      aviso(t.tipo === 'receber' ? 'Recebimento registrado.' : 'Pagamento registrado.');
      return true;
    },
    depois: recarregar,
  });
}

// ---------------- fluxo de caixa ----------------
async function fluxo(caixa, recarregar) {
  const hoje = hojeISO();
  const ini = somaMes(hoje, -5), fim = ultimoDoMes(somaMes(hoje, 6));
  const [tits, extras] = await Promise.all([
    comFiltro(sb.from('titulos').select('tipo, status, valor, valor_pago, vencimento, pago_em, modulo'), AREA).neq('status', 'cancelado').or(`and(status.eq.pago,pago_em.gte.${ini}),and(status.eq.aberto,vencimento.lte.${fim})`).then(checar),
    sb.rpc('receitas_modulos', { p_ini: ini, p_fim: hoje }).then(checar),
  ]);
  const m = filtroModulo(AREA);
  const meses = Array.from({ length: 12 }, (_, i) => somaMes(ini, i));
  let acumulado = 0;
  const linhas = meses.map((mes) => {
    const chave = mes.slice(0, 7);
    const real = (tipo) => tits.filter((t) => t.status === 'pago' && t.tipo === tipo && (t.pago_em || '').startsWith(chave)).reduce((s, t) => s + Number(t.valor_pago ?? t.valor), 0);
    const prev = (tipo) => tits.filter((t) => t.status === 'aberto' && t.tipo === tipo && (t.vencimento < hoje ? hoje.slice(0, 7) : t.vencimento.slice(0, 7)) === chave).reduce((s, t) => s + Number(t.valor), 0);
    const ext = (extras || []).filter((x) => (!m || x.modulo === m) && (x.data || '').startsWith(chave)).reduce((s, x) => s + Number(x.valor), 0);
    const entra = real('receber') + ext + prev('receber'), sai = real('pagar') + prev('pagar');
    acumulado += entra - sai;
    return { mes, futuro: chave > hoje.slice(0, 7), atual: chave === hoje.slice(0, 7), entra, sai, saldo: entra - sai, acumulado, prevE: prev('receber'), prevS: prev('pagar') };
  });
  const maior = Math.max(1, ...linhas.map((l) => Math.max(l.entra, l.sai)));
  caixa.innerHTML = `
  <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
  <section class="perg moldura"><div class="faixa">FLUXO DE CAIXA · 6 MESES PARA TRÁS E 6 PARA FRENTE</div><div class="corpo">
    <div class="barras">${linhas.map((l) => `<div class="barra-mes ${l.futuro ? 'futuro' : ''} ${l.atual ? 'atual' : ''}" title="${rotuloMes(l.mes)}: entradas ${reais(l.entra)}, saídas ${reais(l.sai)}">
      <div class="barra-par"><span class="b-ent" style="height:${l.entra / maior * 100}%"></span><span class="b-sai" style="height:${l.sai / maior * 100}%"></span></div><small>${rotuloMes(l.mes)}</small></div>`).join('')}</div>
    <p class="aviso"><span class="legenda-ent"></span> entradas <span class="legenda-sai"></span> saídas · meses futuros e o atual incluem o que está em aberto (previsto).</p>
    <div class="tabela-caixa"><table><thead><tr><th>MÊS</th><th>ENTRADAS</th><th>SAÍDAS</th><th>SALDO DO MÊS</th><th>ACUMULADO</th></tr></thead><tbody>
    ${linhas.map((l) => `<tr style="${l.atual ? 'background:var(--cartao-2)' : ''}"><td>${rotuloMes(l.mes)}${l.futuro ? ' <small class="sub">previsto</small>' : ''}</td><td class="ok">${reais(l.entra)}</td><td class="ruim">${reais(l.sai)}</td><td><strong>${reais(l.saldo)}</strong></td><td>${reais(l.acumulado)}</td></tr>`).join('')}
    </tbody></table></div></div></section>`;
}

// ---------------- DRE gerencial ----------------
let anoDre = hojeISO().slice(0, 4);
async function dre(caixa, recarregar) {
  const ini = `${anoDre}-01-01`, fim = `${anoDre}-12-31`;
  const [tits, extras] = await Promise.all([
    comFiltro(sb.from('titulos').select('tipo, valor, valor_pago, pago_em, categoria_id, modulo'), AREA).eq('status', 'pago').gte('pago_em', ini).lte('pago_em', fim).then(checar),
    sb.rpc('receitas_modulos', { p_ini: ini, p_fim: fim }).then(checar),
  ]);
  const m = filtroModulo(AREA);
  const lojaCat = categorias.find((c) => c.nome === 'Vendas da loja (Pix)')?.id;
  const projCat = categorias.find((c) => c.nome === 'Mensalidades e assinaturas')?.id;
  const lanc = [
    ...tits.map((t) => ({ tipo: t.tipo === 'receber' ? 'receita' : 'despesa', cat: t.categoria_id, mes: Number(t.pago_em.slice(5, 7)), valor: Number(t.valor_pago ?? t.valor) })),
    ...(extras || []).filter((x) => !m || x.modulo === m).map((x) => ({ tipo: 'receita', cat: x.modulo === 'storyworks' ? lojaCat : projCat, mes: Number(x.data.slice(5, 7)), valor: Number(x.valor) })),
  ];
  const grupos = {};
  for (const l of lanc) {
    const c = categorias.find((x) => x.id === l.cat);
    const chave = `${l.tipo}|${c?.grupo || 'Sem categoria'}|${c?.nome || 'Sem categoria'}`;
    grupos[chave] ||= Array(13).fill(0);
    grupos[chave][l.mes - 1] += l.valor; grupos[chave][12] += l.valor;
  }
  const linhasDe = (tipo) => Object.entries(grupos).filter(([k]) => k.startsWith(tipo)).sort();
  const totalDe = (tipo) => Array.from({ length: 13 }, (_, i) => linhasDe(tipo).reduce((s, [, v]) => s + v[i], 0));
  const rec = totalDe('receita'), des = totalDe('despesa');
  const celulas = (arr, cls = '') => arr.map((v) => `<td class="${cls}" style="text-align:right;white-space:nowrap">${v ? reais(v) : '—'}</td>`).join('');
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">DRE GERENCIAL · REGIME DE CAIXA <button class="btn" id="exp">EXPORTAR CSV</button></div><div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorFiltro(AREA, recarregar)}<label class="campo" style="max-width:140px">ANO<input type="number" id="ano" min="2020" max="2100" value="${anoDre}"></label></div>
    <div class="tabela-caixa"><table style="font-size:13px"><thead><tr><th>CONTA</th>${MESES.map((x) => `<th style="text-align:right">${x}</th>`).join('')}<th style="text-align:right">ANO</th></tr></thead><tbody>
      <tr><td colspan="14"><strong class="ok">RECEITAS</strong></td></tr>
      ${linhasDe('receita').map(([k, v]) => `<tr><td>${esc(k.split('|')[2])} <small class="sub">${esc(k.split('|')[1])}</small></td>${celulas(v)}</tr>`).join('') || '<tr><td colspan="14" class="vazio">Sem receitas no período.</td></tr>'}
      <tr><td><strong>Total de receitas</strong></td>${celulas(rec, 'ok')}</tr>
      <tr><td colspan="14"><strong class="ruim">DESPESAS</strong></td></tr>
      ${linhasDe('despesa').map(([k, v]) => `<tr><td>${esc(k.split('|')[2])} <small class="sub">${esc(k.split('|')[1])}</small></td>${celulas(v)}</tr>`).join('') || '<tr><td colspan="14" class="vazio">Sem despesas no período.</td></tr>'}
      <tr><td><strong>Total de despesas</strong></td>${celulas(des, 'ruim')}</tr>
      <tr style="background:var(--cartao-3)"><td><strong>RESULTADO</strong></td>${celulas(rec.map((v, i) => v - des[i]))}</tr>
      <tr><td>Margem</td>${rec.map((v, i) => `<td style="text-align:right">${v ? Math.round((v - des[i]) / v * 100) + '%' : '—'}</td>`).join('')}</tr>
    </tbody></table></div>
    <p class="aviso">Considera o que foi efetivamente recebido e pago, além das vendas da loja da Storyworks e das cobranças pagas do WebBuilder.</p>
  </div></section>`;
  caixa.querySelector('#ano').onchange = (e) => { anoDre = e.target.value; recarregar(); };
  caixa.querySelector('#exp').onclick = () => baixarCSV(`dre-${anoDre}`, ['Tipo', 'Grupo', 'Conta', ...MESES, 'Ano'],
    Object.entries(grupos).map(([k, v]) => [...k.split('|'), ...v.map((x) => x.toFixed(2).replace('.', ','))]));
}

// ---------------- plano de contas ----------------
async function planoContas(caixa, recarregar) {
  const podeEditar = estado.perfil.admin_bk || (estado.perfil.equipes || []).some((e) => e.modulo === 'bk' && e.nivel === 'financeiro');
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">PLANO DE CONTAS ${podeEditar ? '<button class="btn principal" id="nova" style="min-height:36px">+ NOVA CATEGORIA</button>' : ''}</div><div class="corpo">
    <div class="colunas">${['receita', 'despesa'].map((tipo) => `<div style="flex:1 1 320px"><strong class="${tipo === 'receita' ? 'ok' : 'ruim'}">${tipo === 'receita' ? 'RECEITAS' : 'DESPESAS'}</strong>
      <table><tbody>${categorias.filter((c) => c.tipo === tipo).map((c) => `<tr><td>${esc(c.nome)}</td><td class="sub">${esc(c.grupo || '')}</td></tr>`).join('')}</tbody></table></div>`).join('')}</div>
    <p class="aviso">As categorias valem para todos os módulos e organizam a DRE.</p></div></section>`;
  caixa.querySelector('#nova')?.addEventListener('click', () => janela({
    titulo: 'NOVA CATEGORIA',
    corpo: `<label class="campo">TIPO<select name="tipo"><option value="receita">Receita</option><option value="despesa">Despesa</option></select></label>
      <label class="campo">NOME<input name="nome" required maxlength="80"></label><label class="campo">GRUPO NA DRE<input name="grupo" maxlength="80" placeholder="Ex.: Despesas operacionais"></label>`,
    salvar: async (fd) => { checar(await sb.from('categorias_fin').insert({ tipo: val(fd, 'tipo'), nome: val(fd, 'nome'), grupo: val(fd, 'grupo') })); aviso('Categoria criada.'); return true; },
    depois: recarregar,
  }));
}
