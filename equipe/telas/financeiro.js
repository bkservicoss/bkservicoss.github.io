// Financeiro: painel, vendas (bot + manuais), caixa com fechamento diário, despesas, DRE e exportação em Excel.
import { sb, esc, reais, dataBR, hojeISO, aviso, falhou, aoEnviar } from '../nucleo.js';

const SHEETJS = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
const TIPOS = { venda: 'Venda manual', entrada: 'Entrada (suprimento)', retirada: 'Retirada', despesa: 'Despesa' };
const CATEGORIAS = ['Ferramentas e assinaturas', 'Hospedagem', 'Divulgação', 'Taxas do Pix', 'Freelancer', 'Impostos', 'Outros'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

let aba = 'painel';
let periodo = { de: hojeISO().slice(0, 8) + '01', ate: hojeISO() };

const dia = (iso) => (iso || '').slice(0, 10);
const diaLocal = (ts) => (ts ? new Date(new Date(ts).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');

async function carregar(de, ate) {
  const ini = new Date(de + 'T00:00:00').toISOString(), fim = new Date(ate + 'T23:59:59').toISOString();
  const [p, l, f, c] = await Promise.all([
    sb.from('pedidos').select('id, codigo, item_nome, categoria, total, status, pago_em').in('status', ['pago', 'entregue']).gte('pago_em', ini).lte('pago_em', fim).order('pago_em', { ascending: false }),
    sb.from('lancamentos').select('*').gte('data', de).lte('data', ate).order('data', { ascending: false }),
    sb.from('fechamentos').select('*').gte('data', de).lte('data', ate).order('data', { ascending: false }),
    sb.from('cad_clientes').select('id, nome').order('nome'),
  ]);
  for (const r of [p, l, f, c]) if (r.error) throw r.error;
  const pedidos = p.data.map((x) => ({ data: diaLocal(x.pago_em), descricao: `${x.item_nome}${x.codigo ? ' · ' + x.codigo : ''}`, categoria: x.categoria || 'Encomenda', valor: Number(x.total), origem: 'Discord' }));
  return { pedidos, lanc: l.data, fech: f.data, clientes: c.data };
}

function resumo(d) {
  const soma = (arr) => arr.reduce((s, x) => s + Number(x.valor), 0);
  const vendasBot = soma(d.pedidos);
  const vendasMan = soma(d.lanc.filter((x) => x.tipo === 'venda'));
  const despesas = soma(d.lanc.filter((x) => x.tipo === 'despesa'));
  const entradas = soma(d.lanc.filter((x) => x.tipo === 'entrada'));
  const retiradas = soma(d.lanc.filter((x) => x.tipo === 'retirada'));
  const qtd = d.pedidos.length + d.lanc.filter((x) => x.tipo === 'venda').length;
  const receita = vendasBot + vendasMan;
  return { vendasBot, vendasMan, receita, despesas, entradas, retiradas, lucro: receita - despesas, qtd, ticket: qtd ? receita / qtd : 0 };
}

export async function mostrar(alvo) {
  let d;
  try { d = await carregar(periodo.de, periodo.ate); } catch (e) { return falhou(e, 'carregar o financeiro'); }
  const r = resumo(d);
  alvo.innerHTML = `
  <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;justify-content:space-between">
    <h1 style="font-size:26px;color:#A85400;margin:0">LIVRO-CAIXA</h1>
    <form id="periodo" class="linha" style="align-items:flex-end">
      <label class="campo" style="color:#5E5850">DE<input type="date" name="de" value="${periodo.de}" required></label>
      <label class="campo" style="color:#5E5850">ATÉ<input type="date" name="ate" value="${periodo.ate}" required></label>
      <button class="btn">APLICAR</button>
      <button class="btn principal" type="button" id="excel">EXPORTAR EXCEL</button>
    </form>
  </div>
  <div class="abas" role="tablist">${['painel', 'vendas', 'caixa', 'despesas', 'dre'].map((a) => `<button role="tab" data-aba="${a}" class="${a === aba ? 'ativo' : ''}" aria-selected="${a === aba}">${{ painel: 'PAINEL', vendas: 'VENDAS', caixa: 'CAIXA DO DIA', despesas: 'DESPESAS', dre: 'DRE' }[a]}</button>`).join('')}</div>
  <div id="aba"></div>`;

  alvo.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => { aba = b.dataset.aba; mostrar(alvo); }));
  aoEnviar(alvo.querySelector('#periodo'), async (fd) => {
    if (fd.get('de') > fd.get('ate')) return aviso('A data inicial é depois da final.', true);
    periodo = { de: fd.get('de'), ate: fd.get('ate') };
    mostrar(alvo);
  });
  alvo.querySelector('#excel').onclick = () => exportar(d, r);
  const box = alvo.querySelector('#aba');
  ({ painel, vendas, caixa, despesas, dre })[aba](box, d, r, alvo);
}

function kpi(rotulo, valor, sub = '') {
  return `<div class="perg kpi"><span>${rotulo}</span><strong>${valor}</strong>${sub ? `<small>${sub}</small>` : ''}</div>`;
}

function painel(box, d, r) {
  // receita por categoria
  const porCat = {};
  for (const x of [...d.pedidos, ...d.lanc.filter((l) => l.tipo === 'venda').map((l) => ({ ...l, categoria: l.categoria || 'Venda manual' }))]) porCat[x.categoria] = (porCat[x.categoria] || 0) + Number(x.valor);
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  box.innerHTML = `
  <div class="kpis">
    ${kpi('RECEITA', reais(r.receita), `${r.qtd} venda(s)`)}
    ${kpi('DESPESAS', reais(r.despesas))}
    ${kpi('LUCRO', `<span class="${r.lucro >= 0 ? 'ok' : 'ruim'}">${reais(r.lucro)}</span>`, r.receita ? `Margem ${Math.round((r.lucro / r.receita) * 100)}%` : '')}
    ${kpi('TICKET MÉDIO', reais(r.ticket))}
  </div>
  <div class="colunas">
    <section class="perg moldura" style="flex:3 1 420px"><div class="faixa">ÚLTIMOS 6 MESES</div><div class="corpo" id="grafico"><span class="aviso">Carregando…</span></div></section>
    <section class="perg moldura" style="flex:2 1 300px"><div class="faixa">RECEITA POR SERVIÇO</div><div class="corpo">
      ${cats.length ? cats.map(([c, v]) => `<div class="attr" style="grid-template-columns:1fr 2fr auto"><span>${esc(c)}</span><div class="barra"><div style="width:${Math.round((v / cats[0][1]) * 100)}%"></div></div><strong>${reais(v)}</strong></div>`).join('') : '<div class="vazio">Sem vendas no período.</div>'}
    </div></section>
  </div>`;
  grafico(box.querySelector('#grafico'));
}

async function grafico(el) {
  const hoje = new Date();
  const ini = new Date(hoje.getFullYear(), hoje.getMonth() - 5, 1);
  const iniISO = `${ini.getFullYear()}-${String(ini.getMonth() + 1).padStart(2, '0')}-01`;
  try {
    const d = await carregar(iniISO, hojeISO());
    const meses = Array.from({ length: 6 }, (_, i) => { const m = new Date(ini.getFullYear(), ini.getMonth() + i, 1); return { chave: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`, nome: MESES[m.getMonth()], rec: 0, desp: 0 }; });
    const achar = (data) => meses.find((m) => data.startsWith(m.chave));
    d.pedidos.forEach((x) => { const m = achar(x.data); if (m) m.rec += x.valor; });
    d.lanc.forEach((x) => { const m = achar(x.data); if (!m) return; if (x.tipo === 'venda') m.rec += Number(x.valor); if (x.tipo === 'despesa') m.desp += Number(x.valor); });
    const max = Math.max(1, ...meses.map((m) => Math.max(m.rec, m.desp)));
    el.innerHTML = `<div class="grafico" role="img" aria-label="Receita e despesas dos últimos 6 meses">${meses.map((m) => `
      <div class="mes" title="${m.nome}: receita ${reais(m.rec)}, despesas ${reais(m.desp)}"><div class="barras">
        <div style="height:${Math.round((m.rec / max) * 160)}px;background:#E47800"></div><div style="height:${Math.round((m.desp / max) * 160)}px;background:#7A1F1F"></div>
      </div><span>${m.nome}</span></div>`).join('')}</div>
      <p class="aviso" style="text-align:center"><span style="color:#B07500">■</span> Receita &nbsp; <span style="color:#7A1F1F">■</span> Despesas</p>`;
  } catch (e) { el.innerHTML = '<span class="aviso">Não foi possível montar o gráfico.</span>'; }
}

function formLancamento(tipos, d) {
  return `
  <form id="novo" class="linha" style="align-items:flex-end">
    <label class="campo">TIPO<select name="tipo">${tipos.map((t) => `<option value="${t}">${TIPOS[t]}</option>`).join('')}</select></label>
    <label class="campo">DATA<input type="date" name="data" value="${hojeISO()}" required></label>
    <label class="campo" style="flex:2 1 220px">DESCRIÇÃO<input name="descricao" required maxlength="200"></label>
    ${tipos.includes('despesa') ? `<label class="campo">CATEGORIA<select name="categoria">${CATEGORIAS.map((c) => `<option>${c}</option>`).join('')}</select></label>`
      : `<label class="campo">CLIENTE<select name="cliente_id"><option value="">—</option>${d.clientes.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join('')}</select></label>`}
    <label class="campo">VALOR (R$)<input name="valor" inputmode="decimal" required placeholder="0,00"></label>
    <button class="btn principal">LANÇAR</button>
  </form>`;
}

function ligarLancamento(box, alvo) {
  aoEnviar(box.querySelector('#novo'), async (fd) => {
    const valor = Number(String(fd.get('valor')).replace(/\./g, '').replace(',', '.'));
    if (!(valor > 0)) return aviso('Informe um valor maior que zero.', true);
    const reg = { tipo: fd.get('tipo'), data: fd.get('data'), descricao: fd.get('descricao').trim(), valor, categoria: fd.get('categoria') || null, cliente_id: fd.get('cliente_id') ? Number(fd.get('cliente_id')) : null };
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from('lancamentos').insert({ ...reg, criado_por: user.id });
    if (error) return falhou(error, 'lançar');
    aviso('Lançado.');
    mostrar(alvo);
  });
  box.querySelectorAll('[data-excluir]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Excluir este lançamento?')) return;
    const { error } = await sb.from('lancamentos').delete().eq('id', Number(b.dataset.excluir));
    if (error) return falhou(error, 'excluir');
    mostrar(alvo);
  }));
}

const linhaLanc = (x) => `<tr><td>${dataBR(x.data)}</td><td>${esc(TIPOS[x.tipo] || x.tipo)}</td><td>${esc(x.descricao)}</td><td>${esc(x.categoria || '—')}</td>
  <td class="${x.tipo === 'despesa' || x.tipo === 'retirada' ? 'ruim' : 'ok'}" style="text-align:right">${reais(x.valor)}</td>
  <td><button class="btn" data-excluir="${x.id}" style="min-height:30px">Excluir</button></td></tr>`;

function tabela(cab, linhas, vazio) {
  return `<div class="tabela-caixa"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas || `<tr><td colspan="${cab.length}" class="vazio">${vazio}</td></tr>`}</tbody></table></div>`;
}

function vendas(box, d, r, alvo) {
  const manuais = d.lanc.filter((x) => x.tipo === 'venda');
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">VENDA MANUAL</div><div class="corpo">${formLancamento(['venda'], d)}
    <p class="aviso">As encomendas pagas pelo Pix do bot entram sozinhas. Use a venda manual para o que foi vendido fora do bot.</p></div></section>
  <section class="perg moldura"><div class="faixa">VENDAS DO PERÍODO · ${reais(r.receita)}</div><div class="corpo">
    ${tabela(['DATA', 'ORIGEM', 'DESCRIÇÃO', 'SERVIÇO', 'VALOR', ''],
      [...d.pedidos.map((x) => `<tr><td>${dataBR(x.data)}</td><td><span class="selo" style="background:#23415E">Discord</span></td><td>${esc(x.descricao)}</td><td>${esc(x.categoria)}</td><td class="ok" style="text-align:right">${reais(x.valor)}</td><td></td></tr>`),
       ...manuais.map((x) => `<tr><td>${dataBR(x.data)}</td><td><span class="selo" style="background:#5E4317">Manual</span></td><td>${esc(x.descricao)}</td><td>${esc(x.categoria || 'Venda manual')}</td><td class="ok" style="text-align:right">${reais(x.valor)}</td><td><button class="btn" data-excluir="${x.id}" style="min-height:30px">Excluir</button></td></tr>`)].join(''),
      'Nenhuma venda no período.')}
  </div></section>`;
  ligarLancamento(box, alvo);
}

async function caixa(box, d, r, alvo) {
  const hoje = hojeISO();
  const ini = new Date(hoje + 'T00:00:00').toISOString(), fim = new Date(hoje + 'T23:59:59').toISOString();
  const [{ data: ped }, { data: lan }, { data: fe }] = await Promise.all([
    sb.from('pedidos').select('total').in('status', ['pago', 'entregue']).gte('pago_em', ini).lte('pago_em', fim),
    sb.from('lancamentos').select('*').eq('data', hoje).order('criado_em'),
    sb.from('fechamentos').select('*').eq('data', hoje).maybeSingle(),
  ]);
  const s = (t) => (lan || []).filter((x) => x.tipo === t).reduce((a, x) => a + Number(x.valor), 0);
  const pix = (ped || []).reduce((a, x) => a + Number(x.total), 0);
  const esperado = pix + s('venda') + s('entrada') - s('retirada') - s('despesa');
  box.innerHTML = `
  <div class="kpis">${kpi('PIX DO BOT', reais(pix))}${kpi('VENDAS MANUAIS', reais(s('venda')))}${kpi('ENTRADAS', reais(s('entrada')))}${kpi('SAÍDAS', reais(s('retirada') + s('despesa')), 'Retiradas + despesas')}${kpi('SALDO ESPERADO', reais(esperado))}</div>
  <section class="perg moldura"><div class="faixa">MOVIMENTO DE HOJE · ${dataBR(hoje)}</div><div class="corpo">
    ${formLancamento(['entrada', 'retirada', 'venda'], d)}
    ${tabela(['DATA', 'TIPO', 'DESCRIÇÃO', 'CATEGORIA', 'VALOR', ''], (lan || []).map(linhaLanc).join(''), 'Nenhum lançamento hoje.')}
  </div></section>
  <section class="perg moldura"><div class="faixa">FECHAMENTO DO DIA</div><div class="corpo">
    ${fe ? `<p>Caixa fechado: esperado <strong>${reais(fe.esperado)}</strong>, informado <strong>${reais(fe.informado)}</strong>,
      diferença <strong class="${Number(fe.informado) - Number(fe.esperado) === 0 ? 'ok' : 'alerta'}">${reais(Number(fe.informado) - Number(fe.esperado))}</strong>.${fe.observacao ? ` Obs.: ${esc(fe.observacao)}` : ''}</p>
      <button class="btn" id="reabrir">REABRIR O CAIXA</button>`
    : `<form id="fechar" class="linha" style="align-items:flex-end">
        <label class="campo">SALDO CONFERIDO (R$)<input name="informado" inputmode="decimal" required value="${esperado.toFixed(2).replace('.', ',')}"></label>
        <label class="campo" style="flex:2 1 240px">OBSERVAÇÃO<input name="observacao" maxlength="300"></label>
        <button class="btn principal">FECHAR O CAIXA</button></form>`}
  </div></section>
  <section class="perg moldura"><div class="faixa">FECHAMENTOS DO PERÍODO</div><div class="corpo">
    ${tabela(['DATA', 'ESPERADO', 'INFORMADO', 'DIFERENÇA', 'OBSERVAÇÃO'], d.fech.map((f) => { const dif = Number(f.informado) - Number(f.esperado); return `<tr><td>${dataBR(f.data)}</td><td>${reais(f.esperado)}</td><td>${reais(f.informado)}</td><td class="${dif === 0 ? 'ok' : 'alerta'}">${reais(dif)}</td><td>${esc(f.observacao || '')}</td></tr>`; }).join(''), 'Nenhum fechamento no período.')}
  </div></section>`;
  ligarLancamento(box, alvo);
  const fechar = box.querySelector('#fechar');
  if (fechar) aoEnviar(fechar, async (fd) => {
    const informado = Number(String(fd.get('informado')).replace(/\./g, '').replace(',', '.'));
    if (!(informado >= 0)) return aviso('Informe o saldo conferido.', true);
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from('fechamentos').insert({ data: hoje, esperado: Number(esperado.toFixed(2)), informado, observacao: fd.get('observacao').trim() || null, criado_por: user.id });
    if (error) return falhou(error, 'fechar o caixa');
    aviso('Caixa fechado.');
    mostrar(alvo);
  });
  const reabrir = box.querySelector('#reabrir');
  if (reabrir) reabrir.onclick = async () => {
    if (!confirm('Reabrir o caixa de hoje? O fechamento será apagado.')) return;
    const { error } = await sb.from('fechamentos').delete().eq('data', hoje);
    if (error) return falhou(error, 'reabrir');
    mostrar(alvo);
  };
}

function despesas(box, d, r, alvo) {
  const lista = d.lanc.filter((x) => x.tipo === 'despesa');
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">NOVA DESPESA</div><div class="corpo">${formLancamento(['despesa'], d)}</div></section>
  <section class="perg moldura"><div class="faixa">DESPESAS DO PERÍODO · ${reais(r.despesas)}</div><div class="corpo">
    ${tabela(['DATA', 'TIPO', 'DESCRIÇÃO', 'CATEGORIA', 'VALOR', ''], lista.map(linhaLanc).join(''), 'Nenhuma despesa no período.')}
  </div></section>`;
  ligarLancamento(box, alvo);
}

function linhasDRE(d, r) {
  const porCat = {};
  d.lanc.filter((x) => x.tipo === 'despesa').forEach((x) => (porCat[x.categoria || 'Outros'] = (porCat[x.categoria || 'Outros'] || 0) + Number(x.valor)));
  return [
    ['(+) Receita de encomendas (Pix do bot)', r.vendasBot],
    ['(+) Receita de vendas manuais', r.vendasMan],
    ['(=) RECEITA BRUTA', r.receita, true],
    ...Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => [`(−) ${c}`, -v]),
    ['(=) TOTAL DE DESPESAS', -r.despesas, true],
    ['(=) RESULTADO DO PERÍODO', r.lucro, true],
  ];
}

function dre(box, d, r) {
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">DRE · ${dataBR(periodo.de)} A ${dataBR(periodo.ate)}</div><div class="corpo">
    <div class="tabela-caixa"><table><tbody>
    ${linhasDRE(d, r).map(([n, v, forte]) => `<tr style="${forte ? 'background:#E6DBC2;font-weight:700' : ''}"><td>${esc(n)}</td><td class="${v < 0 ? 'ruim' : ''}" style="text-align:right">${reais(v)}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="aviso">Entradas (${reais(r.entradas)}) e retiradas (${reais(r.retiradas)}) movimentam o caixa, mas não são receita nem despesa, por isso ficam fora do DRE.</p>
  </div></section>`;
}

async function exportar(d, r) {
  try {
    aviso('Montando a planilha…');
    const XLSX = await import(SHEETJS);
    const wb = XLSX.utils.book_new();
    const vendasAba = [...d.pedidos.map((x) => ({ Data: x.data, Origem: 'Discord', Descrição: x.descricao, Serviço: x.categoria, Valor: x.valor })),
      ...d.lanc.filter((x) => x.tipo === 'venda').map((x) => ({ Data: x.data, Origem: 'Manual', Descrição: x.descricao, Serviço: x.categoria || 'Venda manual', Valor: Number(x.valor) }))];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vendasAba.length ? vendasAba : [{ Data: '', Origem: '', Descrição: 'Sem vendas', Serviço: '', Valor: 0 }]), 'Vendas');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(d.lanc.map((x) => ({ Data: x.data, Tipo: TIPOS[x.tipo], Descrição: x.descricao, Categoria: x.categoria || '', Valor: Number(x.valor) }))), 'Lançamentos');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(d.fech.map((f) => ({ Data: f.data, Esperado: Number(f.esperado), Informado: Number(f.informado), Diferença: Number(f.informado) - Number(f.esperado), Observação: f.observacao || '' }))), 'Fechamentos');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Linha', 'Valor'], ...linhasDRE(d, r).map(([n, v]) => [n, Number(v.toFixed(2))])]), 'DRE');
    XLSX.writeFile(wb, `bk-financeiro-${periodo.de}-a-${periodo.ate}.xlsx`);
  } catch (e) { aviso('Não foi possível gerar a planilha: ' + e.message, true); }
}

// usado nos testes de mesa
export const _interno = { resumo, linhasDRE, dia };
