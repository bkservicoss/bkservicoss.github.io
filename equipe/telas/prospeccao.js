// Vendas → Prospecção: empresas novas da região achadas pelo Prospector B2B (Gustavo Ramos) ou cadastradas à mão.
// Os FuncionArIos entregam o dossiê pronto (mercado, presença digital, dores, roteiro, objeções); a equipe faz o
// contato e relata o resultado (prospect_relatar), e o Prospector refina o dossiê. Regras no Claude Doc "Playbook de prospecção · BK".
import { sb, esc, dataBR, hojeISO, aviso, modulosDe } from '../nucleo.js';
import { comFiltro, janela, val, num, checar, baixarCSV } from './comum.js';

const AREA = 'vendas';
const ST = {
  novo: ['Para abordar', '#E47800'], abordado: ['Abordado', '#23415E'], respondeu: ['Respondeu', '#2F6B45'],
  convertido: ['Virou orçamentário', '#2F6B45'], descartado: ['Descartado', '#5E5850'], nao_contatar: ['Não contatar', '#B3261E'],
};
const FILTROS = {
  abordar: ['Para abordar', (q) => q.eq('status', 'novo')],
  followup: ['Retornos para hoje', (q) => q.eq('status', 'abordado').lte('proximo_contato', hojeISO())],
  abordados: ['Abordados', (q) => q.eq('status', 'abordado')],
  respondeu: ['Responderam', (q) => q.eq('status', 'respondeu')],
  convertido: ['Viraram orçamentário', (q) => q.eq('status', 'convertido')],
  fora: ['Descartados e não contatar', (q) => q.in('status', ['descartado', 'nao_contatar'])],
  todos: ['Todos', (q) => q],
};
// Situação do site (migração 027): calculada pela data de hoje a partir de site_atualizado_em.
const SITES = {
  todos: ['Todos', '#5E5850'], sem_site: ['Sem site', '#B3261E'], desatualizado_1a: ['Desatualizado há +1 ano', '#A85400'],
  desatualizado_6m: ['Desatualizado há +6 meses', '#E47800'], em_dia: ['Site em dia', '#2F6B45'], a_conferir: ['Site: data a conferir', '#23415E'],
};
const somaMeses = (iso, m) => { const d = new Date(hojeISO() + 'T12:00:00'); d.setMonth(d.getMonth() - m); return d.toISOString().slice(0, 10); };
const situacaoSite = (p) => {
  if (p.tem_site === false || (p.tem_site == null && !p.site)) return 'sem_site';
  if (!p.site_atualizado_em) return 'a_conferir';
  if (p.site_atualizado_em < somaMeses(null, 12)) return 'desatualizado_1a';
  if (p.site_atualizado_em < somaMeses(null, 6)) return 'desatualizado_6m';
  return 'em_dia';
};
const mesesDesde = (iso) => { const a = new Date(iso + 'T12:00:00'), b = new Date(hojeISO() + 'T12:00:00'); return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); };
const seloSite = (p) => {
  const s = situacaoSite(p);
  const extra = (s === 'desatualizado_6m' || s === 'desatualizado_1a' || s === 'em_dia') ? ` · última atualização há ${mesesDesde(p.site_atualizado_em)} meses` : '';
  return `<span class="pr-site" style="--cor:${SITES[s][1]}">${SITES[s][0]}${extra}</span>`;
};
const CANAIS = { whatsapp: 'WhatsApp', instagram: 'Instagram', email: 'E-mail', telefone: 'Ligação', presencial: 'Presencial' };
const REGIOES = ['Serra', 'Vitória', 'Vila Velha', 'Cariacica', 'Viana', 'Guarapari', 'Fundão'];
const SEGMENTOS = ['alimentação', 'beleza e estética', 'saúde', 'pet', 'academias', 'educação', 'imobiliárias', 'moda', 'automotivo', 'construção'];

let filtro = 'abordar';
let filtroSite = 'todos';
let busca = '';

const dias = (d) => (d ? Math.round((new Date(hojeISO() + 'T12:00:00') - new Date(d + 'T12:00:00')) / 864e5) : null);
const temperatura = (p) => (p >= 70 ? ['Quente', '#E47800'] : p >= 50 ? ['Morno', '#A85400'] : ['Frio', '#5E5850']);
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
  const porTexto = t ? lista.filter((p) => [p.nome, p.razao_social, p.segmento, p.cidade, p.bairro].some((x) => (x || '').toLowerCase().includes(t))) : lista;
  const vis = filtroSite === 'todos' ? porTexto : porTexto.filter((p) => situacaoSite(p) === filtroSite);
  const contSite = (k) => (k === 'todos' ? porTexto.length : porTexto.filter((p) => situacaoSite(p) === k).length);

  const cont = (fn) => todos.filter(fn).length;
  const abordadosTotal = cont((p) => p.abordado_em);
  const responderam = cont((p) => p.respondeu_em);
  const taxa = abordadosTotal ? Math.round((responderam / abordadosTotal) * 100) : 0;
  const semana = cont((p) => dias(String(p.criado_em).slice(0, 10)) <= 7);

  caixa.innerHTML = `
  <div class="kpis">
    <div class="kpi perg"><span>PARA ABORDAR</span><strong>${cont((p) => p.status === 'novo')}</strong><small>${semana} encontrados nos últimos 7 dias</small></div>
    <div class="kpi perg"><span>RETORNOS PARA HOJE</span><strong class="${cont((p) => p.status === 'abordado' && p.proximo_contato && p.proximo_contato <= hojeISO()) ? 'ruim' : ''}">${cont((p) => p.status === 'abordado' && p.proximo_contato && p.proximo_contato <= hojeISO())}</strong><small>contatos combinados ou de retomada</small></div>
    <div class="kpi perg"><span>TAXA DE RESPOSTA</span><strong>${taxa}%</strong><small>${responderam} de ${abordadosTotal} contatados</small></div>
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
  <div class="pr-sites" role="group" aria-label="Situação do site">${Object.entries(SITES).map(([k, [n, c]]) => `<button type="button" class="pr-site-filtro" data-site="${k}" aria-pressed="${k === filtroSite}" style="--cor:${c}">${n} <b>${contSite(k)}</b></button>`).join('')}</div>
  ${vis.length ? `<div class="pr-lista">${vis.map((p) => {
    const [tn, tc] = temperatura(p.pontuacao);
    const d = dias(p.abertura);
    const atrasado = p.status === 'abordado' && p.proximo_contato && p.proximo_contato <= hojeISO();
    return `<button class="perg moldura pr-item" data-id="${p.id}">
      <span class="pr-nota" style="background:${tc}" title="${tn}"><strong>${p.pontuacao}</strong><small>${tn}</small></span>
      <span class="pr-txt">
        <strong>${esc(p.nome)}</strong>
        <small>${esc([p.segmento, [p.bairro, p.cidade].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '—')}${d !== null ? ` · aberta há ${d} dia${d === 1 ? '' : 's'}` : ''}${p.inauguracao ? ` · inaugura ${dataBR(p.inauguracao)}` : ''}</small>
        <span class="pr-presencas">${presenca(p.tem_site, 'Site')}${presenca(p.tem_google, 'Google')}${presenca(p.tem_instagram, 'Instagram')}<span class="pr-pres ${p.dossie?.resumo ? 'sim' : ''}">${p.dossie?.resumo ? '📋 Dossiê pronto' : '⏳ Dossiê em preparação'}</span></span>
        ${seloSite(p)}
      </span>
      <span class="pr-fim"><span class="selo" style="background:${ST[p.status][1]}">${ST[p.status][0]}</span>${atrasado ? '<small class="ruim">retorno hoje</small>' : p.status === 'abordado' && p.proximo_contato ? `<small>retorno ${dataBR(p.proximo_contato)}</small>` : ''}</span>
    </button>`;
  }).join('')}</div>` : `<div class="perg"><div class="vazio">${filtro === 'abordar' ? 'Nenhuma empresa esperando abordagem. Peça uma nova busca no botão acima: o Prospector traz empresas recém-abertas da região, já pontuadas e com o dossiê completo.' : 'Nada por aqui neste filtro.'}</div></div>`}
  <p class="aviso">Os FuncionArIos encontram, analisam e deixam o dossiê pronto; a equipe faz o contato e relata como foi. Nada é enviado pela rotina. Quem pedir para parar vai para "Não contatar" e não volta à lista.</p>`;

  caixa.querySelector('#pr-filtro').onchange = (e) => { filtro = e.target.value; recarregar(); };
  caixa.querySelectorAll('[data-site]').forEach((b) => (b.onclick = () => { filtroSite = b.dataset.site; recarregar(); }));
  let tempo;
  caixa.querySelector('#pr-busca').oninput = (e) => { busca = e.target.value; clearTimeout(tempo); tempo = setTimeout(() => { recarregar().then?.(() => { const i = document.getElementById('pr-busca'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 350); };
  caixa.querySelector('#pr-csv').onclick = () => baixarCSV('prospeccao.csv',
    ['Empresa', 'Razão social', 'CNPJ', 'Segmento', 'Cidade', 'Bairro', 'Abertura', 'Pontuação', 'Situação', 'Telefone', 'E-mail', 'Site', 'Situação do site', 'Site atualizado em', 'Instagram', 'Próximo contato'],
    vis.map((p) => [p.nome, p.razao_social, p.cnpj, p.segmento, p.cidade, p.bairro, p.abertura, p.pontuacao, ST[p.status][0], p.telefone, p.email, p.site, SITES[situacaoSite(p)][0], p.site_atualizado_em, p.instagram, p.proximo_contato]));
  caixa.querySelector('#pr-manual').onclick = () => editar({}, recarregar);
  caixa.querySelector('#pr-buscar').onclick = () => novaBusca(recarregar);
  caixa.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => ficha(vis.find((p) => String(p.id) === b.dataset.id), recarregar)));
}

// ---------- dossiê do prospect ----------
// Os FuncionArIos montam a curadoria (equipe.prospects.dossie); a equipe só faz o contato e relata o resultado.
const RESULTADOS = {
  nao_atendeu: ['Não atendeu / sem resposta', '#5E5850'], retornar: ['Pediu para retornar depois', '#23415E'],
  interessado: ['Demonstrou interesse', '#2F6B45'], reuniao: ['Reunião ou visita marcada', '#2F6B45'],
  sem_interesse: ['Sem interesse', '#8A5A00'], nao_contatar: ['Pediu para não ser procurado', '#B3261E'],
};
const lista = (itens) => (Array.isArray(itens) && itens.length ? `<ul class="pr-pontos">${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : '');
const texto = (t) => (t ? `<p class="pr-p">${esc(t)}</p>` : '');

function ficha(p, recarregar) {
  const d = p.dossie || {};
  const ab = p.abordagem || {};
  const temDossie = Boolean(d.resumo || d.mercado || d.roteiro);
  const [tn, tc] = temperatura(p.pontuacao);
  const aberto = !['convertido', 'descartado', 'nao_contatar'].includes(p.status);
  const cnpjFmt = p.cnpj ? p.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : '';
  const dado = (k, v, html = false) => (v ? `<div class="fc-dado"><dt>${k}</dt><dd>${html ? v : esc(v)}</dd></div>` : '');
  const telLink = (p.telefone || '').replace(/\D/g, '');
  const canalSug = d.canal_ideal && CANAIS[d.canal_ideal] ? d.canal_ideal : p.telefone ? 'telefone' : 'presencial';
  const relatos = (p.historico || []).filter((h) => h.evento === 'relato').reverse();
  const outros = (p.historico || []).filter((h) => h.evento !== 'relato').reverse();
  const objecoes = Array.isArray(d.objecoes) ? d.objecoes.filter((o) => o && (o.objecao || o.resposta)) : [];
  const fontes = Array.isArray(d.fontes) ? d.fontes.filter((f) => f && linkSeguro(f.url)) : [];
  const chips = (grupo, ops, sel) => `<div class="ia-chips" data-grupo="${grupo}" role="radiogroup">${Object.entries(ops).map(([k, n]) => `<button type="button" class="ia-chip" data-op="${k}" role="radio" aria-pressed="${k === sel}" aria-checked="${k === sel}">${esc(Array.isArray(n) ? n[0] : n)}</button>`).join('')}</div>`;

  const { fechar, fundo } = janela({
    titulo: p.nome, largura: 1000,
    corpo: `
    <div class="fc">
      <header class="fc-topo">
        <div class="fc-selos"><span class="selo" style="background:${tc}">${p.pontuacao} · ${tn}</span><span class="selo" style="background:${ST[p.status][1]}">${ST[p.status][0]}</span>
          ${p.tentativas ? `<span class="selo" style="background:#23415E">${p.tentativas} contato${p.tentativas === 1 ? '' : 's'}</span>` : ''}
          ${p.proximo_contato && aberto ? `<span class="selo" style="background:${p.proximo_contato <= hojeISO() ? '#B3261E' : '#5E5850'}">Retorno ${dataBR(p.proximo_contato)}</span>` : ''}</div>
        <div class="fc-acoes"><button type="button" class="fc-btn contorno" data-editar>Editar dados</button></div>
      </header>

      ${d.proximo_passo && aberto ? `<div class="fc-situacao alerta"><div><strong>Próximo passo sugerido</strong><p>${esc(d.proximo_passo)}</p></div></div>` : ''}

      <div class="fc-grade2">
        <section class="fc-card"><h3>Empresa</h3><dl class="fc-dados">
          ${dado('Razão social', p.razao_social)}${dado('CNPJ', cnpjFmt)}${dado('Segmento', p.segmento)}${dado('Porte', p.porte)}
          ${dado('Abertura', p.abertura ? `${dataBR(p.abertura)} · há ${dias(p.abertura)} dias` : '')}${dado('Inauguração', p.inauguracao ? dataBR(p.inauguracao) : '')}
          ${dado('Local', [p.bairro, p.cidade, p.uf].filter(Boolean).join(', '))}${dado('Atividade', p.cnae)}
        </dl></section>
        <section class="fc-card"><h3>Como falar com eles</h3><dl class="fc-dados">
          ${dado('Telefone', p.telefone ? `<a href="tel:+${telLink.length <= 11 ? '55' + telLink : telLink}" class="fc-num">${esc(p.telefone)}</a>` : '', true)}
          ${dado('E-mail', p.email)}
          ${dado('Instagram', p.instagram ? (linkSeguro(p.instagram) ? `<a href="${esc(p.instagram)}" target="_blank" rel="noopener">${esc(p.instagram.replace(/^https?:\/\/(www\.)?/, ''))}</a>` : esc(p.instagram)) : '', true)}
          ${dado('Site', linkSeguro(p.site) ? `<a href="${esc(p.site)}" target="_blank" rel="noopener">${esc(p.site.replace(/^https?:\/\/(www\.)?/, ''))}</a>` : '', true)}
          ${dado('Melhor canal', d.canal_ideal ? CANAIS[d.canal_ideal] || d.canal_ideal : '')}${dado('Melhor horário', d.melhor_horario)}
          ${dado('Quem decide', d.decisor)}
        </dl>
        ${!p.telefone && !p.email && !p.instagram ? '<p class="fc-vazio">Contato ainda não encontrado. O Prospector completa na próxima rodada.</p>' : ''}
        <div class="pr-presencas">${presenca(p.tem_site, 'Site')}${presenca(p.tem_google, 'Google')}${presenca(p.tem_instagram, 'Instagram')}</div>
        <div class="pr-site-ficha">${seloSite(p)}${p.site_atualizado_em ? `<small>Última atualização percebida: ${dataBR(p.site_atualizado_em)}${p.site_evidencia ? ` (${esc(p.site_evidencia)})` : ''}${p.site_conferido_em ? ` · conferido em ${dataBR(p.site_conferido_em)}` : ''}</small>` : ''}</div></section>
      </div>

      <section class="fc-card"><h3>Dossiê</h3>
        ${temDossie ? `
          ${d.resumo ? `<div class="pr-bloco"><h4>Resumo</h4>${texto(d.resumo)}</div>` : ''}
          <div class="fc-grade2 pr-sem-borda">
            ${d.mercado ? `<div class="pr-bloco"><h4>Mercado e concorrência</h4>${texto(d.mercado)}</div>` : ''}
            ${d.presenca ? `<div class="pr-bloco"><h4>Presença digital</h4>${texto(d.presenca)}</div>` : ''}
          </div>
          <div class="fc-grade2 pr-sem-borda">
            ${Array.isArray(d.dores) && d.dores.length ? `<div class="pr-bloco"><h4>Dores prováveis</h4>${lista(d.dores)}</div>` : ''}
            ${d.oportunidade || p.servico_sugerido ? `<div class="pr-bloco"><h4>O que a BK pode oferecer</h4>${texto(d.oportunidade || p.servico_sugerido)}</div>` : ''}
          </div>
          ${Array.isArray(d.aprendizados) && d.aprendizados.length ? `<div class="pr-bloco"><h4>O que já sabemos dos contatos</h4>${lista(d.aprendizados)}</div>` : ''}`
        : `<div class="fc-situacao info"><div><strong>Dossiê em preparação</strong><p>O Prospector monta a análise completa na próxima rodada da fila.</p></div></div>
          ${p.motivos ? `<div class="pr-bloco"><h4>Por que é um bom alvo</h4>${texto(p.motivos)}</div>` : ''}
          ${p.servico_sugerido ? `<div class="pr-bloco"><h4>Serviço indicado</h4>${texto(p.servico_sugerido)}</div>` : ''}`}
      </section>

      <section class="fc-card"><h3>Roteiro de contato</h3>
        ${d.abertura || ab.whatsapp ? `<div class="pr-fala"><span>Como abrir a conversa</span><p>${esc(d.abertura || ab.whatsapp)}</p></div>` : ''}
        <div class="fc-grade2 pr-sem-borda">
          ${Array.isArray(d.roteiro) && d.roteiro.length ? `<div class="pr-bloco"><h4>Passo a passo</h4><ol class="pr-pontos">${d.roteiro.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>` : ''}
          ${Array.isArray(d.perguntas) && d.perguntas.length ? `<div class="pr-bloco"><h4>Perguntas para entender a necessidade</h4>${lista(d.perguntas)}</div>` : ''}
        </div>
        ${objecoes.length ? `<div class="pr-bloco"><h4>Se disserem…</h4><table class="fc-tab"><tbody>${objecoes.map((o) => `<tr><td class="pr-obj">“${esc(o.objecao || '')}”</td><td>${esc(o.resposta || '')}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${!d.abertura && !ab.whatsapp && !(d.roteiro || []).length ? '<p class="fc-vazio">O roteiro chega junto com o dossiê.</p>' : ''}
        ${fontes.length ? `<p class="pr-fontes">Fontes: ${fontes.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo || new URL(f.url).hostname)}</a>`).join(' · ')}</p>` : linkSeguro(p.fonte_url) ? `<p class="pr-fontes">Fonte: <a href="${esc(p.fonte_url)}" target="_blank" rel="noopener">${esc(new URL(p.fonte_url).hostname)}</a></p>` : ''}
      </section>

      ${aberto ? `<section class="fc-card"><h3>Relatar o contato</h3>
        <p class="fc-vazio">Fez o contato? Conte como foi. A base atualiza na hora e o Prospector refina o dossiê com o que você relatar.</p>
        <div class="pr-campo"><span>Como você fez o contato</span>${chips('canal', CANAIS, canalSug)}</div>
        <div class="pr-campo"><span>Como foi</span>${chips('resultado', RESULTADOS, '')}</div>
        <div class="fc-form">
          <label class="fc-campo fc-span2"><span>O que aconteceu <em>(quem atendeu, o que disse, objeções)</em></span><textarea name="relato" rows="3" maxlength="2000" placeholder="Ex.: falei com a dona, gostou da ideia do Google, pediu para voltar depois do dia 10"></textarea></label>
          <label class="fc-campo"><span>Retorno combinado <em>(opcional)</em></span><input name="retorno" type="date" min="${hojeISO()}"></label>
        </div>
        <div class="fc-rodape-form"><button type="button" class="fc-btn primario" data-relatar>Enviar relato</button></div>
      </section>` : p.cliente_id ? '<div class="fc-situacao ok"><div><strong>Já está em Clientes → Orçamentários</strong><p>O acompanhamento segue pela ficha do cliente.</p></div></div>' : ''}

      ${relatos.length || outros.length ? `<section class="fc-card"><h3>Histórico</h3><ul class="fc-lista">
        ${relatos.map((h) => `<li class="fc-hist"><small class="fc-num">${new Date(h.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(CANAIS[h.canal] || h.canal || '')} · ${esc(RESULTADOS[h.resultado]?.[0] || h.resultado || '')}${h.retorno ? ` · retorno ${dataBR(h.retorno)}` : ''}</small>${h.texto ? `<div>${esc(h.texto)}</div>` : ''}</li>`).join('')}
        ${outros.map((h) => `<li class="fc-hist"><small class="fc-num">${dataBR(h.quando)}</small><div>${esc(h.evento)}</div></li>`).join('')}
      </ul></section>` : ''}
    </div>`,
  });
  const $ = (s) => fundo.querySelector(s);
  $('[data-editar]').onclick = () => { fechar(); editar(p, recarregar); };
  fundo.querySelectorAll('[data-grupo]').forEach((g) => g.querySelectorAll('.ia-chip').forEach((b) => (b.onclick = () => {
    g.querySelectorAll('.ia-chip').forEach((x) => { x.setAttribute('aria-pressed', String(x === b)); x.setAttribute('aria-checked', String(x === b)); });
  })));
  $('[data-relatar]')?.addEventListener('click', async (ev) => {
    const escolha = (g) => fundo.querySelector(`[data-grupo="${g}"] [aria-pressed="true"]`)?.dataset.op;
    const canal = escolha('canal'), resultado = escolha('resultado');
    if (!canal) return aviso('Escolha como foi feito o contato.', true);
    if (!resultado) return aviso('Escolha como foi o contato.', true);
    if (resultado === 'nao_contatar' && !confirm(`${p.nome} vai para "Não contatar" e não volta mais à lista. Confirmar?`)) return;
    const relato = $('[name=relato]').value.trim(), retorno = $('[name=retorno]').value || null;
    ev.currentTarget.disabled = true;
    try {
      const r = checar(await sb.rpc('prospect_relatar', { p_id: p.id, p_canal: canal, p_resultado: resultado, p_relato: relato || null, p_retorno: retorno }));
      aviso(r?.cliente_id ? `Relato salvo. ${p.nome} agora está em Clientes → Orçamentários.` : r?.proximo_contato ? `Relato salvo. Próximo contato em ${dataBR(r.proximo_contato)}.` : 'Relato salvo. O Prospector atualiza o dossiê.');
      fechar(); recarregar();
    } catch (e) { aviso(e.message, true); ev.currentTarget.disabled = false; }
  });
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
      <div class="linha"><label class="campo" style="max-width:190px">TEM SITE?<select name="tem_site"><option value="" ${p.tem_site == null ? 'selected' : ''}>Não conferido</option><option value="sim" ${p.tem_site === true ? 'selected' : ''}>Sim</option><option value="nao" ${p.tem_site === false ? 'selected' : ''}>Não</option></select></label>
        <label class="campo">SITE<input name="site" type="url" maxlength="300" value="${esc(p.site || '')}" placeholder="https://"></label></div>
      <div class="linha"><label class="campo" style="max-width:220px">ÚLTIMA ATUALIZAÇÃO DO SITE<input name="site_atualizado_em" type="date" max="${hojeISO()}" value="${esc(p.site_atualizado_em || '')}"></label>
        <label class="campo">COMO SE SABE A DATA<input name="site_evidencia" maxlength="300" value="${esc(p.site_evidencia || '')}" placeholder="Ex.: último post do blog; © 2023 no rodapé"></label></div>
      <label class="campo">INSTAGRAM<input name="instagram" maxlength="200" value="${esc(p.instagram || '')}" placeholder="https://instagram.com/…"></label>
      <div class="linha"><label class="campo" style="max-width:160px">PONTUAÇÃO<input name="pontuacao" type="number" min="0" max="100" value="${p.pontuacao ?? 60}"></label>
        <label class="campo">SERVIÇO SUGERIDO<input name="servico_sugerido" maxlength="200" value="${esc(p.servico_sugerido || '')}" placeholder="Ex.: site institucional + perfil no Google"></label></div>
      <label class="campo">POR QUE É UM BOM ALVO<textarea name="motivos" rows="2" maxlength="1000">${esc(p.motivos || '')}</textarea></label>
      <label class="campo">COMO ABRIR A CONVERSA<textarea name="whatsapp" rows="4" maxlength="1500">${esc(p.abordagem?.whatsapp || '')}</textarea></label>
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
      const temSite = val(fd, 'tem_site');
      dados.tem_site = site ? true : temSite === 'sim' ? true : temSite === 'nao' ? false : null;
      dados.site_atualizado_em = dados.tem_site === false ? null : val(fd, 'site_atualizado_em');
      dados.site_evidencia = dados.tem_site === false ? null : val(fd, 'site_evidencia');
      if (dados.site_atualizado_em && dados.site_atualizado_em > hojeISO()) throw new Error('A última atualização do site não pode ser no futuro.');
      if (dados.site_atualizado_em !== (p.site_atualizado_em || null)) dados.site_conferido_em = hojeISO();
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
      <p class="aviso" style="margin:0">Gustavo Ramos, o Prospector B2B, procura empresas recém-abertas e inaugurações, confere site, Google e Instagram, pontua e monta o dossiê de cada uma: mercado, presença digital, dores, serviço indicado e roteiro de contato. O resultado aparece aqui, em "Para abordar".</p>
      <div class="campo"><span>REGIÃO <b class="obr">*</b></span>${chips('regiao', REGIOES, ['Serra'])}</div>
      <div class="campo"><span>SEGMENTOS</span>${chips('segmentos', SEGMENTOS)}<small class="aviso" style="margin:0">Sem nenhum marcado, vale o que o playbook prioriza.</small></div>
      <div class="linha">
        <label class="campo">ABERTAS HÁ<select name="periodo"><option>até 3 meses</option><option selected>até 6 meses</option><option>até 12 meses</option></select></label>
        <label class="campo" style="max-width:160px">QUANTIDADE<input name="qtd" type="number" min="5" max="40" value="15"></label>
      </div>
      <div class="campo"><span>PERFIL</span>${chips('perfil', ['sem site', 'site desatualizado há +6 meses', 'site desatualizado há +1 ano', 'sem Google', 'Instagram parado', 'inauguração anunciada'], ['sem site'])}</div>
      <label class="campo">OBSERVAÇÕES<textarea name="obs" rows="2" maxlength="600" placeholder="Ex.: foco em clínicas de Laranjeiras; evitar lanchonetes"></textarea></label>`,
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
        'Preciso de: lista qualificada gravada em Vendas → Prospecção, com pontuação, situação do site (tem_site, site, site_atualizado_em = última atualização percebida e site_evidencia = de onde saiu a data), contato da empresa e dossiê completo (resumo, análise de mercado, presença digital, dores prováveis, serviço indicado, roteiro de contato, perguntas, objeções com respostas e fontes), seguindo o Playbook de prospecção.',
      ].filter(Boolean).join('\n');
      checar(await sb.rpc('ia_delegar', { p_funcionario: 'prospector', p_titulo: `Prospecção · ${reg.join(', ')} · ${new Date().toLocaleDateString('pt-BR')}`, p_pedido: pedido, p_prioridade: 'normal' }));
      aviso('Busca pedida. O resultado aparece aqui assim que a fila for trabalhada (de hora em hora, em horário comercial).');
      return true;
    },
    depois: recarregar,
  });
  form.querySelectorAll('.ia-chip').forEach((b) => (b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
}
