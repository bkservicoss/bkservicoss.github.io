// Vendas → Prospecção: empresas novas da região achadas pelo Prospector B2B (Gustavo Ramos) ou cadastradas à mão.
// A equipe envia a primeira mensagem (o sistema só abre o WhatsApp com o texto pronto), registra o retorno
// e converte em orçamentário. Regras no Claude Doc "Playbook de prospecção · BK".
import { sb, esc, dataBR, hojeISO, aviso, modulosDe } from '../nucleo.js';
import { comFiltro, janela, val, num, checar, baixarCSV } from './comum.js';

const AREA = 'vendas';
const ST = {
  novo: ['Para abordar', '#E47800'], abordado: ['Abordado', '#23415E'], respondeu: ['Respondeu', '#2F6B45'],
  convertido: ['Virou orçamentário', '#2F6B45'], descartado: ['Descartado', '#5E5850'], nao_contatar: ['Não contatar', '#B3261E'],
};
const FILTROS = {
  abordar: ['Para abordar', (q) => q.eq('status', 'novo')],
  followup: ['Follow-up para hoje', (q) => q.eq('status', 'abordado').lte('proximo_contato', hojeISO())],
  abordados: ['Abordados', (q) => q.eq('status', 'abordado')],
  respondeu: ['Responderam', (q) => q.eq('status', 'respondeu')],
  convertido: ['Viraram orçamentário', (q) => q.eq('status', 'convertido')],
  fora: ['Descartados e não contatar', (q) => q.in('status', ['descartado', 'nao_contatar'])],
  todos: ['Todos', (q) => q],
};
const CANAIS = { whatsapp: 'WhatsApp', instagram: 'Instagram', email: 'E-mail', telefone: 'Ligação', presencial: 'Presencial' };
const DESCARTE = ['Sem resposta após os follow-ups', 'Sem interesse', 'Já tem fornecedor', 'Fora do perfil', 'Empresa fechou', 'Contato não existe'];
const REGIOES = ['Serra', 'Vitória', 'Vila Velha', 'Cariacica', 'Viana', 'Guarapari', 'Fundão'];
const SEGMENTOS = ['alimentação', 'beleza e estética', 'saúde', 'pet', 'academias', 'educação', 'imobiliárias', 'moda', 'automotivo', 'construção'];

let filtro = 'abordar';
let busca = '';

const dias = (d) => (d ? Math.round((new Date(hojeISO() + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5) : null);
const somarDias = (n) => { const d = new Date(hojeISO() + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const temperatura = (p) => (p >= 70 ? ['Quente', '#E47800'] : p >= 50 ? ['Morno', '#A85400'] : ['Frio', '#5E5850']);
const fone = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? (d.length <= 11 ? '55' + d : d) : ''; };
const presenca = (v, rot) => `<span class="pr-pres ${v === true ? 'sim' : v === false ? 'nao' : ''}" title="${rot}: ${v === true ? 'tem' : v === false ? 'não tem' : 'não conferido'}">${v === true ? '✓' : v === false ? '✗' : '?'} ${rot}</span>`;
const linkSeguro = (u) => (/^https?:\/\//i.test(u || '') ? u : '');

export async function prospeccao(caixa, recarregar) {
  let q = comFiltro(sb.from('prospects').select('*'), AREA);
  q = FILTROS[filtro][1](q).order('pontuacao', { ascending: false }).order('criado_em', { ascending: false }).limit(300);
  let lista, todos;
  try {
    [lista, todos] = await Promise.all([q.then(checar), comFiltro(sb.from('prospects').select('status, proximo_contato, abordado_em, respondeu_em, criado_em'), AREA).then(checar)]);
  } catch (e) {
    if (/prospects|schema cache|does not exist/i.test(e.message || '')) {
      caixa.innerHTML = '<div class="perg"><div class="vazio">A prospecção está sendo ativada no banco. Assim que terminar, as empresas encontradas aparecem aqui.</div></div>';
      return;
    }
    throw e;
  }
  const t = busca.trim().toLowerCase();
  const vis = t ? lista.filter((p) => [p.nome, p.razao_social, p.segmento, p.cidade, p.bairro].some((x) => (x || '').toLowerCase().includes(t))) : lista;

  const cont = (fn) => todos.filter(fn).length;
  const abordadosTotal = cont((p) => p.abordado_em);
  const responderam = cont((p) => p.respondeu_em);
  const taxa = abordadosTotal ? Math.round((responderam / abordadosTotal) * 100) : 0;
  const semana = cont((p) => dias(String(p.criado_em).slice(0, 10)) <= 7);

  caixa.innerHTML = `
  <div class="kpis">
    <div class="kpi perg"><span>PARA ABORDAR</span><strong>${cont((p) => p.status === 'novo')}</strong><small>${semana} encontrados nos últimos 7 dias</small></div>
    <div class="kpi perg"><span>FOLLOW-UP PARA HOJE</span><strong class="${cont((p) => p.status === 'abordado' && p.proximo_contato && p.proximo_contato <= hojeISO()) ? 'ruim' : ''}">${cont((p) => p.status === 'abordado' && p.proximo_contato && p.proximo_contato <= hojeISO())}</strong><small>mensagens de retorno</small></div>
    <div class="kpi perg"><span>TAXA DE RESPOSTA</span><strong>${taxa}%</strong><small>${responderam} de ${abordadosTotal} abordados</small></div>
    <div class="kpi perg"><span>VIRARAM ORÇAMENTÁRIO</span><strong>${cont((p) => p.status === 'convertido')}</strong><small>desde o início</small></div>
  </div>
  <div class="pr-barra">
    <label class="campo" style="max-width:240px">MOSTRAR<select id="pr-filtro">${Object.entries(FILTROS).map(([k, [n]]) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="campo" style="flex:1;min-width:180px">BUSCAR<input id="pr-busca" value="${esc(busca)}" placeholder="Nome, segmento, cidade ou bairro"></label>
    <div class="pr-botoes">
      <button class="btn" id="pr-csv">EXPORTAR CSV</button>
      <button class="btn" id="pr-manual">+ ADICIONAR</button>
      <button class="btn principal" id="pr-buscar" style="min-height:40px">+ NOVA BUSCA</button>
    </div>
  </div>
  ${vis.length ? `<div class="pr-lista">${vis.map((p) => {
    const [tn, tc] = temperatura(p.pontuacao);
    const d = dias(p.abertura);
    const atrasado = p.status === 'abordado' && p.proximo_contato && p.proximo_contato <= hojeISO();
    return `<button class="perg moldura pr-item" data-id="${p.id}">
      <span class="pr-nota" style="background:${tc}" title="${tn}"><strong>${p.pontuacao}</strong><small>${tn}</small></span>
      <span class="pr-txt">
        <strong>${esc(p.nome)}</strong>
        <small>${esc([p.segmento, [p.bairro, p.cidade].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '—')}${d !== null ? ` · aberta há ${d} dia${d === 1 ? '' : 's'}` : ''}${p.inauguracao ? ` · inaugura ${dataBR(p.inauguracao)}` : ''}</small>
        <span class="pr-presencas">${presenca(p.tem_site, 'Site')}${presenca(p.tem_google, 'Google')}${presenca(p.tem_instagram, 'Instagram')}</span>
      </span>
      <span class="pr-fim"><span class="selo" style="background:${ST[p.status][1]}">${ST[p.status][0]}</span>${atrasado ? '<small class="ruim">follow-up hoje</small>' : p.status === 'abordado' && p.proximo_contato ? `<small>retorno ${dataBR(p.proximo_contato)}</small>` : ''}</span>
    </button>`;
  }).join('')}</div>` : `<div class="perg"><div class="vazio">${filtro === 'abordar' ? 'Nenhuma empresa esperando abordagem. Peça uma nova busca no botão acima: o Prospector traz empresas recém-abertas da região, já pontuadas e com a mensagem pronta.' : 'Nada por aqui neste filtro.'}</div></div>`}
  <p class="aviso">A rotina encontra, pontua e escreve a abordagem; quem envia é a equipe. Até 15 primeiras mensagens por dia, para o número da BK não ser marcado como spam. Quem pedir para parar vai para "Não contatar" e não volta à lista.</p>`;

  caixa.querySelector('#pr-filtro').onchange = (e) => { filtro = e.target.value; recarregar(); };
  let tempo;
  caixa.querySelector('#pr-busca').oninput = (e) => { busca = e.target.value; clearTimeout(tempo); tempo = setTimeout(() => { recarregar().then?.(() => { const i = document.getElementById('pr-busca'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 350); };
  caixa.querySelector('#pr-csv').onclick = () => baixarCSV('prospeccao.csv',
    ['Empresa', 'Razão social', 'CNPJ', 'Segmento', 'Cidade', 'Bairro', 'Abertura', 'Pontuação', 'Situação', 'Telefone', 'E-mail', 'Site', 'Instagram', 'Próximo contato'],
    vis.map((p) => [p.nome, p.razao_social, p.cnpj, p.segmento, p.cidade, p.bairro, p.abertura, p.pontuacao, ST[p.status][0], p.telefone, p.email, p.site, p.instagram, p.proximo_contato]));
  caixa.querySelector('#pr-manual').onclick = () => editar({}, recarregar);
  caixa.querySelector('#pr-buscar').onclick = () => novaBusca(recarregar);
  caixa.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => ficha(vis.find((p) => String(p.id) === b.dataset.id), recarregar)));
}

// ---------- ficha do prospect ----------
function ficha(p, recarregar) {
  const ab = p.abordagem || {};
  const tel = fone(p.telefone);
  const [tn, tc] = temperatura(p.pontuacao);
  const textos = [['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['email', 'E-mail'], ['followup1', 'Follow-up 1 (3º dia)'], ['followup2', 'Follow-up 2 (7º dia)']].filter(([k]) => ab[k]);
  const aberto = !['convertido', 'descartado', 'nao_contatar'].includes(p.status);
  const proximaMsg = p.tentativas >= 2 ? 'followup2' : p.tentativas === 1 ? 'followup1' : 'whatsapp';
  const { fechar, fundo } = janela({
    titulo: p.nome, largura: 780,
    corpo: `
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <span class="selo" style="background:${tc}">${p.pontuacao} · ${tn}</span>
        <span class="selo" style="background:${ST[p.status][1]}">${ST[p.status][0]}</span>
        ${p.tentativas ? `<span class="selo" style="background:#23415E">${p.tentativas} mensage${p.tentativas === 1 ? 'm enviada' : 'ns enviadas'}</span>` : ''}
        <button type="button" class="btn" data-editar style="margin-left:auto">EDITAR DADOS</button>
      </div>
      <dl class="pr-dados">
        ${[['Razão social', p.razao_social], ['CNPJ', p.cnpj ? p.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : ''], ['Segmento', p.segmento], ['Atividade', p.cnae], ['Porte', p.porte],
          ['Abertura', p.abertura ? `${dataBR(p.abertura)} (${dias(p.abertura)} dias)` : ''], ['Inauguração', p.inauguracao ? dataBR(p.inauguracao) : ''],
          ['Local', [p.bairro, p.cidade, p.uf].filter(Boolean).join(', ')], ['Telefone', p.telefone], ['E-mail', p.email]]
          .filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}
        ${linkSeguro(p.site) ? `<div><dt>Site</dt><dd><a href="${esc(p.site)}" target="_blank" rel="noopener">${esc(p.site)}</a></dd></div>` : ''}
        ${p.instagram ? `<div><dt>Instagram</dt><dd>${linkSeguro(p.instagram) ? `<a href="${esc(p.instagram)}" target="_blank" rel="noopener">${esc(p.instagram)}</a>` : esc(p.instagram)}</dd></div>` : ''}
      </dl>
      <div class="pr-presencas">${presenca(p.tem_site, 'Site')}${presenca(p.tem_google, 'Perfil no Google')}${presenca(p.tem_instagram, 'Instagram ativo')}</div>
      <div class="ia-acoes">
        ${p.cnpj ? `<a class="btn" href="https://cnpja.com/office/${esc(p.cnpj)}" target="_blank" rel="noopener" title="Telefone e e-mail do cadastro público do CNPJ">VER CONTATO DO CNPJ ↗</a>` : ''}
        <a class="btn" href="https://www.google.com/search?q=${encodeURIComponent([p.nome, p.cidade].filter(Boolean).join(' '))}" target="_blank" rel="noopener">PROCURAR NO GOOGLE ↗</a>
        <a class="btn" href="https://www.google.com/search?q=${encodeURIComponent('site:instagram.com ' + p.nome)}" target="_blank" rel="noopener">PROCURAR NO INSTAGRAM ↗</a>
      </div>
      ${!p.telefone && !p.email && !p.instagram ? '<p class="aviso" style="margin:0">Contato ainda não encontrado: abra a consulta do CNPJ, copie o telefone ou e-mail e salve em "Editar dados".</p>' : ''}
      ${p.motivos ? `<p style="margin:0"><strong>Por que é um bom alvo:</strong> ${esc(p.motivos)}</p>` : ''}
      ${p.servico_sugerido ? `<p style="margin:0"><strong>Serviço sugerido:</strong> ${esc(p.servico_sugerido)}</p>` : ''}
      ${linkSeguro(p.fonte_url) ? `<p class="aviso" style="margin:0">Fonte: <a href="${esc(p.fonte_url)}" target="_blank" rel="noopener">${esc(new URL(p.fonte_url).hostname)}</a></p>` : ''}
      ${textos.length ? `<fieldset class="ia-cliente"><legend>ABORDAGEM PRONTA</legend>
        <div class="pr-abas" role="tablist">${textos.map(([k, n]) => `<button type="button" class="pr-aba" role="tab" data-aba="${k}" aria-selected="${k === (ab[proximaMsg] ? proximaMsg : textos[0][0])}">${n}</button>`).join('')}</div>
        ${textos.map(([k]) => `<div class="pr-msg" data-msg="${k}" ${k === (ab[proximaMsg] ? proximaMsg : textos[0][0]) ? '' : 'hidden'}>
          ${k === 'email' && ab.email_assunto ? `<p style="margin:0 0 6px"><strong>Assunto:</strong> ${esc(ab.email_assunto)}</p>` : ''}
          <textarea rows="6" data-texto="${k}">${esc(ab[k])}</textarea>
          <div class="ia-acoes" style="margin-top:8px">
            <button type="button" class="btn" data-copiar="${k}">COPIAR</button>
            ${k !== 'instagram' && k !== 'email' && tel ? `<a class="btn" data-zap="${k}" target="_blank" rel="noopener" href="#">ABRIR NO WHATSAPP ↗</a>` : ''}
            ${k === 'email' && p.email ? `<a class="btn" href="mailto:${esc(p.email)}?subject=${encodeURIComponent(ab.email_assunto || '')}&body=${encodeURIComponent(ab.email || '')}">ABRIR NO E-MAIL ↗</a>` : ''}
            ${k === 'instagram' && linkSeguro(p.instagram) ? `<a class="btn" href="${esc(p.instagram)}" target="_blank" rel="noopener">ABRIR O INSTAGRAM ↗</a>` : ''}
          </div>
        </div>`).join('')}
        <p class="aviso" style="margin:6px 0 0">Você pode ajustar o texto antes de enviar. Nada é enviado sozinho: depois de mandar, registre abaixo.</p>
      </fieldset>` : '<p class="aviso">Sem abordagem pronta. Edite os dados ou escreva a mensagem você mesmo.</p>'}
      ${aberto ? `<fieldset class="ia-cliente"><legend>REGISTRAR</legend>
        <div class="linha">
          <label class="campo" style="max-width:200px">CANAL<select name="canal">${Object.entries(CANAIS).map(([k, n]) => `<option value="${k}" ${k === (p.canal || (tel ? 'whatsapp' : p.instagram ? 'instagram' : 'email')) ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <div class="ia-acoes" style="align-items:flex-end;flex-wrap:wrap">
            <button type="button" class="btn principal" data-enviei style="min-height:40px">${p.tentativas ? 'ENVIEI O FOLLOW-UP' : 'ENVIEI A MENSAGEM'}</button>
            <button type="button" class="btn" data-respondeu>RESPONDEU</button>
            <button type="button" class="btn" data-converter>VIROU ORÇAMENTÁRIO</button>
          </div>
        </div>
        <div class="linha">
          <label class="campo">DESCARTAR<select name="motivo"><option value="">Motivo…</option>${DESCARTE.map((m) => `<option>${m}</option>`).join('')}</select></label>
          <div class="ia-acoes" style="align-items:flex-end"><button type="button" class="btn" data-descartar>DESCARTAR</button><button type="button" class="btn perigo" data-parar>PEDIU PARA NÃO CONTATAR</button></div>
        </div>
      </fieldset>` : ''}
      ${p.cliente_id ? '<p class="aviso">Já está em Clientes → Orçamentários.</p>' : ''}
      <label class="campo">OBSERVAÇÕES<textarea name="obs" rows="2" maxlength="2000" placeholder="O que a pessoa respondeu, melhor horário, quem decide…">${esc(p.observacoes || '')}</textarea></label>
      <div class="ia-acoes"><button type="button" class="btn" data-obs>SALVAR OBSERVAÇÃO</button></div>
      ${(p.historico || []).length ? `<details><summary><strong>Histórico</strong></summary><ul class="pr-hist">${[...p.historico].reverse().map((h) => `<li>${dataBR(h.quando)} · ${esc(h.evento)}</li>`).join('')}</ul></details>` : ''}`,
  });
  const caixaJ = fundo;
  const $ = (s) => caixaJ.querySelector(s);
  const salvar = async (mud, evento, msg) => {
    try {
      mud.historico = [...(p.historico || []), { quando: new Date().toISOString(), evento }];
      checar(await sb.from('prospects').update(mud).eq('id', p.id));
      aviso(msg); fechar(); recarregar();
    } catch (e) { aviso(e.message, true); }
  };
  caixaJ.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => {
    caixaJ.querySelectorAll('[data-aba]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    caixaJ.querySelectorAll('[data-msg]').forEach((m) => (m.hidden = m.dataset.msg !== b.dataset.aba));
  }));
  caixaJ.querySelectorAll('[data-copiar]').forEach((b) => (b.onclick = async () => {
    const t = $(`[data-texto="${b.dataset.copiar}"]`).value;
    try { await navigator.clipboard.writeText(t); aviso('Texto copiado.'); } catch { aviso('Não deu para copiar: selecione o texto e copie.', true); }
  }));
  caixaJ.querySelectorAll('[data-zap]').forEach((a) => (a.onclick = () => { a.href = `https://wa.me/${tel}?text=${encodeURIComponent($(`[data-texto="${a.dataset.zap}"]`).value)}`; }));
  $('[data-editar]').onclick = () => { fechar(); editar(p, recarregar); };
  $('[data-obs]').onclick = () => salvar({ observacoes: $('[name=obs]').value.trim() || null }, 'observação atualizada', 'Observação salva.');
  if (aberto) {
    $('[data-enviei]').onclick = () => {
      const n = (p.tentativas || 0) + 1, canal = $('[name=canal]').value;
      const ultimo = n >= 3;
      salvar({ status: 'abordado', tentativas: n, canal, abordado_em: p.abordado_em || new Date().toISOString(), proximo_contato: ultimo ? null : somarDias(n === 1 ? 3 : 4) },
        `${n === 1 ? 'primeira mensagem' : `follow-up ${n - 1}`} enviada por ${CANAIS[canal]}`,
        ultimo ? 'Registrado. Foi a última tentativa: se não responder, descarte como "sem resposta".' : `Registrado. Próximo retorno em ${dataBR(somarDias(n === 1 ? 3 : 4))}.`);
    };
    $('[data-respondeu]').onclick = () => salvar({ status: 'respondeu', respondeu_em: new Date().toISOString(), proximo_contato: null }, 'respondeu', 'Boa! Quando tiver interesse, clique em "Virou orçamentário".');
    $('[data-converter]').onclick = async () => {
      try {
        checar(await sb.rpc('prospect_converter', { p_id: p.id }));
        aviso(`${p.nome} agora está em Clientes → Orçamentários.`); fechar(); recarregar();
      } catch (e) { aviso(e.message, true); }
    };
    $('[data-descartar]').onclick = () => {
      const m = $('[name=motivo]').value;
      if (!m) { aviso('Escolha o motivo do descarte.', true); return; }
      salvar({ status: 'descartado', motivo_descarte: m, proximo_contato: null }, `descartado: ${m}`, 'Prospect descartado.');
    };
    $('[data-parar]').onclick = () => { if (confirm(`${p.nome} vai para "Não contatar" e não volta mais à lista. Confirmar?`)) salvar({ status: 'nao_contatar', proximo_contato: null }, 'pediu para não ser contatado', 'Registrado: a BK não vai mais procurar esta empresa.'); };
  }
}

// ---------- cadastro manual / edição ----------
function editar(p, recarregar) {
  const mods = modulosDe(AREA);
  janela({
    titulo: p.id ? `Editar · ${p.nome}` : 'Adicionar prospect', largura: 680,
    corpo: `
      <div class="linha"><label class="campo">EMPRESA (nome fantasia)<input name="nome" required minlength="2" maxlength="160" value="${esc(p.nome || '')}"></label>
        <label class="campo">CNPJ<input name="cnpj" inputmode="numeric" maxlength="18" value="${esc(p.cnpj || '')}" placeholder="00.000.000/0000-00"></label></div>
      <div class="linha"><label class="campo">RAZÃO SOCIAL<input name="razao_social" maxlength="160" value="${esc(p.razao_social || '')}"></label>
        <label class="campo">SEGMENTO<input name="segmento" maxlength="120" value="${esc(p.segmento || '')}" placeholder="Ex.: clínica odontológica"></label></div>
      <div class="linha"><label class="campo">CIDADE<input name="cidade" maxlength="80" value="${esc(p.cidade || '')}" list="pr-cidades"></label>
        <label class="campo">BAIRRO<input name="bairro" maxlength="80" value="${esc(p.bairro || '')}"></label>
        <label class="campo" style="max-width:170px">ABERTURA<input name="abertura" type="date" value="${esc(p.abertura || '')}"></label></div>
      <datalist id="pr-cidades">${REGIOES.map((c) => `<option>${c}</option>`).join('')}</datalist>
      <div class="linha"><label class="campo">TELEFONE / WHATSAPP<input name="telefone" type="tel" maxlength="30" value="${esc(p.telefone || '')}"></label>
        <label class="campo">E-MAIL<input name="email" type="email" maxlength="200" value="${esc(p.email || '')}"></label></div>
      <div class="linha"><label class="campo">SITE<input name="site" type="url" maxlength="300" value="${esc(p.site || '')}" placeholder="https://"></label>
        <label class="campo">INSTAGRAM<input name="instagram" maxlength="200" value="${esc(p.instagram || '')}" placeholder="https://instagram.com/…"></label></div>
      <div class="linha"><label class="campo" style="max-width:160px">PONTUAÇÃO<input name="pontuacao" type="number" min="0" max="100" value="${p.pontuacao ?? 60}"></label>
        <label class="campo">SERVIÇO SUGERIDO<input name="servico_sugerido" maxlength="200" value="${esc(p.servico_sugerido || '')}" placeholder="Ex.: site institucional + perfil no Google"></label></div>
      <label class="campo">POR QUE É UM BOM ALVO<textarea name="motivos" rows="2" maxlength="1000">${esc(p.motivos || '')}</textarea></label>
      <label class="campo">PRIMEIRA MENSAGEM (WhatsApp)<textarea name="whatsapp" rows="4" maxlength="1500">${esc(p.abordagem?.whatsapp || '')}</textarea></label>
      ${mods.length > 1 && !p.id ? `<label class="campo">MÓDULO<select name="modulo">${mods.map((m) => `<option value="${m}">${m}</option>`).join('')}</select></label>` : ''}`,
    salvar: async (fd) => {
      const cnpj = (val(fd, 'cnpj') || '').replace(/\D/g, '') || null;
      if (cnpj && cnpj.length !== 14) throw new Error('O CNPJ precisa ter 14 números.');
      const site = val(fd, 'site');
      if (site && !/^https?:\/\//i.test(site)) throw new Error('O site precisa começar com http:// ou https://.');
      const dados = {
        nome: val(fd, 'nome'), cnpj, razao_social: val(fd, 'razao_social'), segmento: val(fd, 'segmento'), cidade: val(fd, 'cidade'), bairro: val(fd, 'bairro'),
        abertura: val(fd, 'abertura'), telefone: val(fd, 'telefone'), email: val(fd, 'email'), site, instagram: val(fd, 'instagram'),
        pontuacao: Math.max(0, Math.min(100, num(fd, 'pontuacao') ?? 0)), servico_sugerido: val(fd, 'servico_sugerido'), motivos: val(fd, 'motivos'),
        abordagem: { ...(p.abordagem || {}), whatsapp: val(fd, 'whatsapp') || undefined },
      };
      if (site) dados.tem_site = true;
      if (p.id) checar(await sb.from('prospects').update(dados).eq('id', p.id));
      else checar(await sb.from('prospects').insert({ ...dados, modulo: val(fd, 'modulo') || mods[0] || 'bk', fonte: 'manual', historico: [{ quando: new Date().toISOString(), evento: 'cadastrado à mão' }] }));
      aviso(p.id ? 'Dados atualizados.' : 'Prospect adicionado.');
      return true;
    },
    depois: recarregar,
  });
}

// ---------- pedir uma busca ao Prospector ----------
function novaBusca(recarregar) {
  const chips = (nome, ops, sel = []) => `<div class="ia-chips" data-grupo="${nome}">${ops.map((o) => `<button type="button" class="ia-chip" data-op="${esc(o)}" aria-pressed="${sel.includes(o)}">${esc(o)}</button>`).join('')}</div>`;
  const { form } = janela({
    titulo: 'Nova busca de empresas', largura: 640,
    corpo: `
      <p class="aviso" style="margin:0">Gustavo Ramos, o Prospector B2B, procura empresas recém-abertas e inaugurações, confere site, Google e Instagram, pontua e deixa a mensagem pronta. O resultado aparece aqui, em "Para abordar".</p>
      <div class="campo"><span>REGIÃO <b class="obr">*</b></span>${chips('regiao', REGIOES, ['Serra', 'Vitória', 'Vila Velha'])}</div>
      <div class="campo"><span>SEGMENTOS</span>${chips('segmentos', SEGMENTOS)}<small class="aviso" style="margin:0">Sem nenhum marcado, vale o que o playbook prioriza.</small></div>
      <div class="linha">
        <label class="campo">ABERTAS HÁ<select name="periodo"><option>até 3 meses</option><option selected>até 6 meses</option><option>até 12 meses</option></select></label>
        <label class="campo" style="max-width:160px">QUANTIDADE<input name="qtd" type="number" min="5" max="40" value="15"></label>
      </div>
      <div class="campo"><span>PERFIL</span>${chips('perfil', ['sem site', 'sem Google', 'Instagram parado', 'inauguração anunciada'], ['sem site'])}</div>
      <label class="campo">OBSERVAÇÕES<textarea name="obs" rows="2" maxlength="600" placeholder="Ex.: foco em clínicas de Jardim Camburi; evitar lanchonetes"></textarea></label>`,
    botao: 'PEDIR BUSCA',
    salvar: async (fd) => {
      const marcados = (g) => [...form.querySelectorAll(`[data-grupo="${g}"] [aria-pressed="true"]`)].map((b) => b.dataset.op);
      const reg = marcados('regiao');
      if (!reg.length) throw new Error('Marque pelo menos uma cidade.');
      const pedido = [
        `Região: ${reg.join(', ')}`,
        `Segmentos: ${marcados('segmentos').join(', ') || 'os prioritários do playbook'}`,
        `Abertas há: ${val(fd, 'periodo')}`,
        `Quantidade: ${num(fd, 'qtd') || 15}`,
        `Perfil: ${marcados('perfil').join(', ') || 'qualquer'}`,
        val(fd, 'obs') ? `Observações: ${val(fd, 'obs')}` : '',
        'Preciso de: lista qualificada gravada em Vendas → Prospecção, com pontuação, motivo, serviço sugerido e abordagem pronta (WhatsApp, Instagram, e-mail e dois follow-ups), seguindo o Playbook de prospecção.',
      ].filter(Boolean).join('\n');
      checar(await sb.rpc('ia_delegar', { p_funcionario: 'prospector', p_titulo: `Prospecção · ${reg.join(', ')} · ${new Date().toLocaleDateString('pt-BR')}`, p_pedido: pedido, p_prioridade: 'normal' }));
      aviso('Busca pedida. O resultado aparece aqui assim que a fila for trabalhada (de hora em hora, em horário comercial).');
      return true;
    },
    depois: recarregar,
  });
  form.querySelectorAll('.ia-chip').forEach((b) => (b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
}
