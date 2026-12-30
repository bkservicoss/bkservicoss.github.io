// Concorrência: raio-X mensal feito pelo Bruno Azevedo (FuncionArIo `concorrencia`, 2º andar da Empresa de IA).
// Só administrador e os níveis marcados em Administrativo → Permissões (padrão: vendedor) veem a área; as políticas
// do banco (migrações 023 e 024) conferem o mesmo. Guarda o método, a base de concorrentes (equipe.concorrentes)
// e o resultado de cada mês.
import { sb, esc, dataBR, aviso } from '../nucleo.js';
import { moldar, janela, val, checar } from './comum.js';
import { md } from './empresa.js';

const GRUPOS = { direto: 'Concorrente direto', referencia: 'Referência nacional', cliente_ideal: 'Cliente ideal' };
const COR_GRUPO = { direto: '#A85400', referencia: '#23415E', cliente_ideal: '#2F6B45' };
const ST_TAREFA = { na_fila: ['Na fila', '#5E5850'], em_andamento: ['Em produção', '#23415E'], pronta: ['Pronto para aprovar', '#8A5A00'], aprovada: ['Aprovado', '#2F6B45'], erro: ['Precisa de ajuda', '#B3261E'], cancelada: ['Cancelado', '#5E5850'] };
const seguro = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
const mesAno = (d) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const lista = (arr) => (Array.isArray(arr) && arr.length ? `<ul class="pr-pontos">${arr.map((x) => `<li>${esc(typeof x === 'string' ? x : x?.texto || '')}</li>`).join('')}</ul>` : '<p class="fc-vazio">—</p>');

let aba = 'raiox';
let escolhido = null;

export async function mostrar(alvo) {
  const caixa = moldar(alvo, {
    titulo: 'Concorrência', destaque: '· raio-X do mercado',
    sub: 'O que concorrentes e referências fazem que dá resultado, e o que a BK muda na pauta, nos anúncios, no site e nas vendas. Área restrita.',
    abas: { raiox: 'RAIO-X', base: 'BASE DE CONCORRENTES', metodo: 'MÉTODO' }, aba,
    aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  try { await ({ raiox, base, metodo })[aba](caixa, () => mostrar(alvo)); }
  catch (e) { caixa.innerHTML = `<div class="perg"><div class="vazio">${esc(e.message)}</div></div>`; }
}

// ---------------- raio-X ----------------
async function raiox(caixa, recarregar) {
  const [relatorios, tarefas] = await Promise.all([
    sb.from('concorrencia_raiox').select('*').order('referencia', { ascending: false }).limit(24).then(checar),
    sb.from('ia_tarefas').select('id, titulo, status, comentario, criado_em, concluido_em').eq('funcionario_id', 'concorrencia').order('criado_em', { ascending: false }).limit(1).then(checar),
  ]);
  const t = tarefas[0];
  const r = relatorios.find((x) => x.id === escolhido) || relatorios[0];
  const st = t ? ST_TAREFA[t.status] || [t.status, '#5E5850'] : null;
  caixa.innerHTML = `
  <div class="fc">
    <div class="fc-topo">
      <div class="fc-selos">${relatorios.length > 1 ? `<label class="fc-campo" style="min-width:220px"><span>Mês</span><select id="cx-mes">${relatorios.map((x) => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(mesAno(x.referencia))}</option>`).join('')}</select></label>` : ''}</div>
      <div class="fc-acoes"><button type="button" class="fc-btn primario" id="cx-pedir">Pedir raio-X agora</button></div>
    </div>
    ${t ? `<div class="fc-situacao ${t.status === 'erro' ? 'alerta' : t.status === 'aprovada' ? 'ok' : 'info'}">
      <div><strong>Último pedido: ${esc(t.titulo)}</strong><p><span class="selo" style="background:${st[1]}">${st[0]}</span> ${t.status === 'erro' && t.comentario ? esc(t.comentario) : t.status === 'pronta' ? 'Aprove em Empresa de IA → Tarefas para ele entrar aqui.' : t.status === 'na_fila' || t.status === 'em_andamento' ? 'A fila trabalha de hora em hora, das 8h às 19h.' : ''}</p></div>
      ${t.status === 'erro' ? '<div class="fc-acoes"><button type="button" class="fc-btn contorno" id="cx-perfis">Completar a base</button><button type="button" class="fc-btn contorno" id="cx-devolver">Devolver ao Bruno</button></div>' : ''}
    </div>` : ''}
    ${r ? relatorio(r) : `<section class="fc-card"><h3>Nenhum raio-X concluído ainda</h3><p class="fc-vazio">Quando o Bruno Azevedo terminar um raio-X e você aprovar, o resultado aparece aqui: ranking das estratégias, ajustes na pauta, estratégias de venda, ideia de anúncio, melhoria no site e lacunas.</p></section>`}
  </div>`;
  caixa.querySelector('#cx-mes')?.addEventListener('change', (e) => { escolhido = Number(e.target.value); recarregar(); });
  caixa.querySelector('#cx-pedir').onclick = () => pedir(recarregar);
  caixa.querySelector('#cx-perfis')?.addEventListener('click', () => { aba = 'base'; recarregar(); });
  caixa.querySelector('#cx-devolver')?.addEventListener('click', () => janela({
    titulo: 'Devolver o raio-X ao Bruno', largura: 560,
    corpo: `<label class="campo">O QUE MUDOU OU O QUE ELE DEVE FAZER<textarea name="c" rows="4" required maxlength="1500" placeholder="Ex.: completei o @ e o site de 6 concorrentes na Base de concorrentes; use só o que abrir sem login."></textarea></label>`,
    botao: 'DEVOLVER',
    salvar: async (fd) => { checar(await sb.rpc('ia_decidir', { p_id: t.id, p_acao: 'devolver', p_comentario: val(fd, 'c') })); aviso('Devolvido. Volta para a fila na próxima hora.'); return true; },
    depois: recarregar,
  }));
}

function relatorio(r) {
  const rank = Array.isArray(r.ranking) ? r.ranking : [];
  const fontes = (Array.isArray(r.fontes) ? r.fontes : []).filter((f) => seguro(f?.url));
  return `
  <section class="fc-card"><h3>${esc(r.titulo || 'Raio-X de ' + mesAno(r.referencia))}</h3>${r.resumo ? `<p class="pr-p">${esc(r.resumo)}</p>` : ''}</section>
  <section class="fc-card"><h3>Estratégias de melhor desempenho observado</h3>
    ${rank.length ? `<ol class="cx-rank">${rank.map((e, i) => `<li>
      <div class="cx-rank-topo"><span class="cx-pos">${i + 1}</span><strong>${esc(e.estrategia || '')}</strong><span class="cx-nota fc-num">${Number(e.nota) || 0}</span></div>
      <div class="cx-barra" aria-hidden="true"><span style="width:${Math.max(0, Math.min(100, Number(e.nota) || 0))}%"></span></div>
      ${e.porque ? `<p class="pr-p">${esc(e.porque)}</p>` : ''}
      ${Array.isArray(e.exemplos) && e.exemplos.length ? `<p class="pr-fontes">Exemplos: ${e.exemplos.filter((x) => seguro(x?.url)).map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.titulo || new URL(x.url).hostname)}</a>`).join(' · ')}</p>` : ''}
    </li>`).join('')}</ol>` : '<p class="fc-vazio">Sem ranking neste mês.</p>'}
  </section>
  <div class="fc-grade2">
    <section class="fc-card"><h3>Ajustes na pauta</h3>${lista(r.ajustes_pauta)}<p class="pr-fontes">A rotina Conteúdo da semana aplica estes ajustes.</p></section>
    <section class="fc-card"><h3>Estratégias de venda</h3>${lista(r.estrategias_venda)}<p class="pr-fontes">Para o Comercial e a Prospecção.</p></section>
  </div>
  <div class="fc-grade2">
    <section class="fc-card"><h3>Ideia de anúncio</h3>${r.anuncio ? `<p class="pr-p">${esc(r.anuncio)}</p>` : '<p class="fc-vazio">—</p>'}</section>
    <section class="fc-card"><h3>Melhoria no site</h3>${r.melhoria_site ? `<p class="pr-p">${esc(r.melhoria_site)}</p>` : '<p class="fc-vazio">—</p>'}</section>
  </div>
  <div class="fc-grade2">
    <section class="fc-card"><h3>Lacunas que a BK pode ocupar</h3>${lista(r.lacunas)}</section>
    <section class="fc-card"><h3>Números da BK</h3>${r.numeros_bk ? `<p class="pr-p">${esc(r.numeros_bk)}</p>` : '<p class="fc-vazio">Ligue o Instagram da BK no Windsor.ai para entrar aqui.</p>'}</section>
  </div>
  ${fontes.length ? `<section class="fc-card"><h3>Fontes</h3><p class="pr-fontes">${fontes.map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.titulo || new URL(f.url).hostname)}</a>`).join(' · ')}</p></section>` : ''}`;
}

function pedir(recarregar) {
  const chips = (g, ops, sel) => `<div class="ia-chips" data-grupo="${g}">${ops.map((o) => `<button type="button" class="ia-chip" data-op="${esc(o)}" aria-pressed="${sel.includes(o)}">${esc(o)}</button>`).join('')}</div>`;
  const { form } = janela({
    titulo: 'Pedir um raio-X ao Bruno Azevedo', largura: 620,
    corpo: `<p class="aviso" style="margin:0">Ele usa os concorrentes ativos da Base e o Método. Só dados públicos; nada é copiado.</p>
      <div class="campo"><span>REDES</span>${chips('redes', ['Instagram', 'TikTok', 'YouTube', 'site', 'anúncios da Meta'], ['Instagram', 'site', 'anúncios da Meta'])}</div>
      <div class="campo"><span>PERÍODO</span>${chips('periodo', ['últimos 30 dias', 'últimos 60 dias', 'últimos 90 dias'], ['últimos 30 dias'])}</div>
      <div class="campo"><span>FOCO</span>${chips('foco', ['engajamento', 'pedidos de orçamento', 'estratégias de venda', 'anúncios', 'site'], ['engajamento', 'estratégias de venda'])}</div>
      <label class="campo">OBSERVAÇÕES<textarea name="obs" rows="2" maxlength="600" placeholder="Ex.: olhar com atenção quem vende vídeo institucional"></textarea></label>`,
    botao: 'PEDIR',
    salvar: async (fd) => {
      const m = (g) => [...form.querySelectorAll(`[data-grupo="${g}"] [aria-pressed="true"]`)].map((b) => b.dataset.op);
      const pedido = ['Marca: BK Serviços & Sistemas', 'Concorrentes: os ativos da Base de concorrentes (equipe.concorrentes)', 'Região: Serra, Vitória, Vila Velha, Brasil',
        `Redes: ${m('redes').join(', ') || 'Instagram, site'}`, `Período: ${m('periodo')[0] || 'últimos 30 dias'}`, `Objetivo: ${m('foco').join(', ') || 'engajamento'}`,
        val(fd, 'obs') ? `Observações: ${val(fd, 'obs')}` : '',
        'Preciso de: raio-X seguindo o Método da área Concorrência, gravado em equipe.concorrencia_raiox: ranking das 5 estratégias com links, 3 ajustes na pauta, estratégias de venda, 1 ideia de anúncio, 1 melhoria no site e lacunas. Só dados públicos, nada copiado, nada de número inventado.'].filter(Boolean).join('\n');
      const mes = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      checar(await sb.rpc('ia_delegar', { p_funcionario: 'concorrencia', p_titulo: `Raio-X da concorrência · BK · ${mes}`, p_pedido: pedido, p_prioridade: 'normal' }));
      aviso('Pedido na fila. A rotina trabalha de hora em hora, das 8h às 19h.'); return true;
    },
    depois: recarregar,
  });
  form.querySelectorAll('.ia-chip').forEach((b) => (b.onclick = () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
}

// ---------------- base de concorrentes (equipe.concorrentes) ----------------
const AMEACA = { alta: ['Ameaça alta', '#B3261E'], media: ['Ameaça média', '#A85400'], baixa: ['Ameaça baixa', '#5E5850'] };
let filtroGrupo = '';
let busca = '';

async function base(caixa, recarregar) {
  const todos = checar(await sb.from('concorrentes').select('*').order('ativo', { ascending: false }).order('nome'));
  const t = busca.trim().toLowerCase();
  const lista = todos.filter((p) => (!filtroGrupo || p.grupo === filtroGrupo) && (!t || [p.nome, p.cidade, p.bairro, p.segmento, p.servicos].some((x) => (x || '').toLowerCase().includes(t))));
  const faltando = todos.filter((p) => p.ativo && p.grupo === 'direto' && (!p.instagram || !p.site)).length;
  caixa.innerHTML = `
  <div class="fc">
    <div class="kpis">${Object.entries(GRUPOS).map(([k, n]) => `<div class="perg kpi"><span>${n.toUpperCase()}</span><strong>${todos.filter((p) => p.ativo && p.grupo === k).length}</strong><small>ativos na base</small></div>`).join('')}
      <div class="perg kpi"><span>AMEAÇA ALTA</span><strong class="${todos.some((p) => p.ativo && p.ameaca === 'alta') ? 'ruim' : ''}">${todos.filter((p) => p.ativo && p.ameaca === 'alta').length}</strong><small>concorrentes</small></div></div>
    <div class="fc-topo">
      <div class="fc-form" style="grid-template-columns:repeat(2,minmax(0,1fr));flex:1;min-width:260px">
        <label class="fc-campo"><span>Buscar</span><input id="cx-busca" value="${esc(busca)}" placeholder="Nome, cidade, segmento ou serviço"></label>
        <label class="fc-campo"><span>Grupo</span><select id="cx-grupo"><option value="">Todos</option>${Object.entries(GRUPOS).map(([k, n]) => `<option value="${k}" ${k === filtroGrupo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <div class="fc-acoes"><button type="button" class="fc-btn primario" id="cx-novo">Adicionar concorrente</button></div>
    </div>
    ${faltando ? `<div class="fc-situacao alerta"><div><strong>${faltando} concorrente${faltando > 1 ? 's' : ''} direto${faltando > 1 ? 's' : ''} sem @ do Instagram ou site</strong><p>Sem isso o Bruno não consegue medir o desempenho. Abra a ficha e complete.</p></div></div>` : ''}
    <section class="fc-card"><h3>Base de concorrentes</h3>
      ${lista.length ? `<div class="cx-lista">${lista.map((p) => `<button type="button" class="cx-item" data-id="${p.id}" style="${p.ativo ? '' : 'opacity:.5'}">
        <span class="cx-item-nome"><strong>${esc(p.nome)}</strong><small>${esc([p.segmento, [p.bairro, p.cidade].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '—')}</small></span>
        <span class="cx-item-selos"><span class="selo" style="background:${COR_GRUPO[p.grupo]}">${GRUPOS[p.grupo]}</span>${p.ameaca ? `<span class="selo" style="background:${AMEACA[p.ameaca][1]}">${AMEACA[p.ameaca][0]}</span>` : ''}${p.origem === 'ia' ? '<span class="selo" style="background:#6B4FA0">IA · conferir</span>' : ''}${!p.instagram || !p.site ? '<span class="selo" style="background:#B3261E">faltam dados</span>' : ''}</span>
      </button>`).join('')}</div>` : '<p class="fc-vazio">Nada encontrado.</p>'}
    </section>
  </div>`;
  let tempo;
  caixa.querySelector('#cx-busca').oninput = (e) => { busca = e.target.value; clearTimeout(tempo); tempo = setTimeout(() => recarregar(), 350); };
  caixa.querySelector('#cx-grupo').onchange = (e) => { filtroGrupo = e.target.value; recarregar(); };
  caixa.querySelector('#cx-novo').onclick = () => editar({}, recarregar);
  caixa.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => ficha(todos.find((p) => p.id === Number(b.dataset.id)), recarregar)));
}

function ficha(p, recarregar) {
  const dado = (k, v, html = false) => (v ? `<div class="fc-dado"><dt>${k}</dt><dd>${html ? v : esc(v)}</dd></div>` : '');
  const link = (u, t) => (seguro(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t || u.replace(/^https?:\/\/(www\.)?/, ''))}</a>` : '');
  const cnpj = p.cnpj ? p.cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : '';
  const insta = p.instagram ? `https://www.instagram.com/${p.instagram.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '')}/` : '';
  const hist = (Array.isArray(p.historico) ? p.historico : []).slice().reverse();
  const j = janela({
    titulo: p.nome, largura: 1000,
    corpo: `
    <div class="fc">
      <header class="fc-topo"><div class="fc-selos"><span class="selo" style="background:${COR_GRUPO[p.grupo]}">${GRUPOS[p.grupo]}</span>${p.ameaca ? `<span class="selo" style="background:${AMEACA[p.ameaca][1]}">${AMEACA[p.ameaca][0]}</span>` : ''}${p.origem === 'ia' ? '<span class="selo" style="background:#6B4FA0">Achado pela IA · conferir</span>' : ''}${p.ativo ? '' : '<span class="selo" style="background:#5E5850">Fora dos próximos raio-X</span>'}</div>
        <div class="fc-acoes"><button type="button" class="fc-btn contorno" data-editar>Editar ficha</button></div></header>
      <div class="fc-grade2">
        <section class="fc-card"><h3>Empresa</h3><dl class="fc-dados">${dado('Razão social', p.razao_social)}${dado('CNPJ', cnpj)}${dado('Segmento', p.segmento)}${dado('Porte', p.porte)}${dado('Abertura', p.abertura ? dataBR(p.abertura) : '')}${dado('Local', [p.bairro, p.cidade, p.uf].filter(Boolean).join(', '))}${dado('Telefone comercial', p.telefone)}${dado('E-mail comercial', p.email)}</dl>
          ${p.servicos ? `<div class="fc-obs"><span>Serviços que oferece</span><p>${esc(p.servicos)}</p></div>` : ''}</section>
        <section class="fc-card"><h3>Presença digital</h3><dl class="fc-dados">${dado('Instagram', insta ? link(insta, p.instagram) : '<span class="ruim">não informado</span>', true)}${dado('Site', p.site ? link(p.site) : '<span class="ruim">não informado</span>', true)}${dado('TikTok', p.tiktok)}${dado('YouTube', link(p.youtube), true)}${dado('LinkedIn', link(p.linkedin), true)}${dado('Seguidores (Instagram)', p.seguidores ? p.seguidores.toLocaleString('pt-BR') : '')}${dado('Perfil no Google', p.tem_google === true ? 'Tem' : p.tem_google === false ? 'Não tem' : '')}${dado('Onde foi achado', link(p.url), true)}</dl></section>
      </div>
      <section class="fc-card"><h3>Análise</h3>
        <div class="fc-grade2 pr-sem-borda">
          <div class="pr-bloco"><h4>Pontos fortes</h4>${p.pontos_fortes ? `<p class="pr-p">${esc(p.pontos_fortes)}</p>` : '<p class="fc-vazio">—</p>'}</div>
          <div class="pr-bloco"><h4>Pontos fracos</h4>${p.pontos_fracos ? `<p class="pr-p">${esc(p.pontos_fracos)}</p>` : '<p class="fc-vazio">—</p>'}</div>
          <div class="pr-bloco"><h4>Como vende</h4>${p.como_vende ? `<p class="pr-p">${esc(p.como_vende)}</p>` : '<p class="fc-vazio">—</p>'}</div>
          <div class="pr-bloco"><h4>Público</h4>${p.publico ? `<p class="pr-p">${esc(p.publico)}</p>` : '<p class="fc-vazio">—</p>'}</div>
        </div>
        ${p.motivo ? `<div class="fc-obs"><span>Por que observar</span><p>${esc(p.motivo)}</p></div>` : ''}
        ${p.observacoes ? `<div class="fc-obs"><span>Observações internas</span><p>${esc(p.observacoes)}</p></div>` : ''}
        ${p.ultima_analise ? `<p class="pr-fontes">Última análise no raio-X: ${dataBR(p.ultima_analise)}</p>` : ''}
      </section>
      ${hist.length ? `<section class="fc-card"><h3>Histórico</h3><ul class="fc-lista">${hist.map((h) => `<li class="fc-hist"><small class="fc-num">${dataBR(h.quando)}${h.por ? ' · ' + esc(h.por) : ''}</small><div>${esc(h.texto || h.evento || '')}</div></li>`).join('')}</ul></section>` : ''}
    </div>`,
  });
  j.form.querySelector('[data-editar]').onclick = () => { j.fechar(); editar(p, recarregar); };
}

function editar(p, recarregar) {
  const sel = (nome, ops, atual) => `<select name="${nome}"><option value=""></option>${Object.entries(ops).map(([k, n]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${Array.isArray(n) ? n[0] : n}</option>`).join('')}</select>`;
  const j = janela({
    titulo: p.id ? `Editar · ${p.nome}` : 'Adicionar concorrente', largura: 760,
    corpo: `
      <div class="campo"><span>GRUPO</span><div class="ia-chips" data-grupo="grupo">${Object.entries(GRUPOS).map(([k, n]) => `<button type="button" class="ia-chip" data-op="${k}" aria-pressed="${k === (p.grupo || 'direto')}">${n}</button>`).join('')}</div></div>
      <div class="linha"><label class="campo">NOME FANTASIA<input name="nome" required minlength="2" maxlength="120" value="${esc(p.nome || '')}"></label>
        <label class="campo">RAZÃO SOCIAL<input name="razao_social" maxlength="160" value="${esc(p.razao_social || '')}"></label></div>
      <div class="linha"><label class="campo">CNPJ<input name="cnpj" inputmode="numeric" maxlength="18" value="${esc(p.cnpj || '')}" placeholder="00.000.000/0000-00"></label>
        <label class="campo">SEGMENTO<input name="segmento" maxlength="120" value="${esc(p.segmento || '')}" placeholder="Ex.: agência de marketing"></label>
        <label class="campo">PORTE${sel('porte', { MEI: 'MEI', ME: 'ME', EPP: 'EPP', Demais: 'Demais' }, p.porte)}</label></div>
      <label class="campo">SERVIÇOS QUE OFERECE<input name="servicos" maxlength="1000" value="${esc(p.servicos || '')}"></label>
      <div class="linha"><label class="campo">CIDADE<input name="cidade" maxlength="80" value="${esc(p.cidade || '')}"></label>
        <label class="campo">BAIRRO<input name="bairro" maxlength="80" value="${esc(p.bairro || '')}"></label>
        <label class="campo">ABERTURA<input name="abertura" type="date" value="${esc(p.abertura || '')}"></label></div>
      <div class="linha"><label class="campo">TELEFONE COMERCIAL<input name="telefone" type="tel" maxlength="30" value="${esc(p.telefone || '')}"></label>
        <label class="campo">E-MAIL COMERCIAL<input name="email" type="email" maxlength="200" value="${esc(p.email || '')}"></label></div>
      <div class="linha"><label class="campo">INSTAGRAM<input name="instagram" maxlength="120" value="${esc(p.instagram || '')}" placeholder="@perfil"></label>
        <label class="campo">SEGUIDORES<input name="seguidores" type="number" min="0" value="${p.seguidores ?? ''}"></label>
        <label class="campo">SITE<input name="site" type="url" maxlength="300" value="${esc(p.site || '')}" placeholder="https://"></label></div>
      <div class="linha"><label class="campo">TIKTOK<input name="tiktok" maxlength="120" value="${esc(p.tiktok || '')}" placeholder="@perfil"></label>
        <label class="campo">YOUTUBE<input name="youtube" type="url" maxlength="300" value="${esc(p.youtube || '')}" placeholder="https://"></label>
        <label class="campo">LINKEDIN<input name="linkedin" type="url" maxlength="300" value="${esc(p.linkedin || '')}" placeholder="https://"></label></div>
      <div class="linha"><label class="campo">AMEAÇA PARA A BK${sel('ameaca', AMEACA, p.ameaca)}</label>
        <label class="campo">PERFIL NO GOOGLE<select name="tem_google"><option value=""></option><option value="1" ${p.tem_google === true ? 'selected' : ''}>Tem</option><option value="0" ${p.tem_google === false ? 'selected' : ''}>Não tem</option></select></label></div>
      <label class="campo">PÚBLICO<input name="publico" maxlength="500" value="${esc(p.publico || '')}"></label>
      <div class="linha"><label class="campo">PONTOS FORTES<textarea name="pontos_fortes" rows="2" maxlength="1500">${esc(p.pontos_fortes || '')}</textarea></label>
        <label class="campo">PONTOS FRACOS<textarea name="pontos_fracos" rows="2" maxlength="1500">${esc(p.pontos_fracos || '')}</textarea></label></div>
      <label class="campo">COMO VENDE (ofertas, chamadas, canais)<textarea name="como_vende" rows="2" maxlength="1500">${esc(p.como_vende || '')}</textarea></label>
      <label class="campo">POR QUE OBSERVAR<input name="motivo" maxlength="500" value="${esc(p.motivo || '')}"></label>
      <label class="campo">OBSERVAÇÕES INTERNAS<textarea name="observacoes" rows="2" maxlength="2000">${esc(p.observacoes || '')}</textarea></label>
      <label class="campo">ONDE FOI ACHADO (link)<input name="url" type="url" maxlength="500" value="${esc(p.url || '')}" placeholder="https://"></label>
      <label class="campo" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="ativo" value="1" ${p.ativo === false ? '' : 'checked'} style="width:auto"> Observar nos próximos raio-X</label>
      ${p.id ? '<div><button type="button" class="btn perigo" data-excluir>EXCLUIR DA BASE</button></div>' : ''}`,
    salvar: async (fd) => {
      const grupo = j.form.querySelector('[data-grupo="grupo"] [aria-pressed="true"]')?.dataset.op || 'direto';
      for (const k of ['site', 'url', 'youtube', 'linkedin']) if (val(fd, k) && !/^https?:\/\//i.test(val(fd, k))) throw new Error('Os links precisam começar com http:// ou https://.');
      const cnpj = (val(fd, 'cnpj') || '').replace(/\D/g, '') || null;
      if (cnpj && cnpj.length !== 14) throw new Error('O CNPJ precisa ter 14 números.');
      const g = val(fd, 'tem_google');
      const campos = ['nome', 'razao_social', 'segmento', 'porte', 'servicos', 'cidade', 'bairro', 'abertura', 'telefone', 'email', 'instagram', 'site', 'tiktok', 'youtube', 'linkedin', 'ameaca', 'publico', 'pontos_fortes', 'pontos_fracos', 'como_vende', 'motivo', 'observacoes', 'url'];
      const dados = Object.fromEntries(campos.map((k) => [k, val(fd, k)]));
      Object.assign(dados, { grupo, cnpj, seguidores: val(fd, 'seguidores') ? Number(val(fd, 'seguidores')) : null, tem_google: g === '1' ? true : g === '0' ? false : null, ativo: fd.get('ativo') === '1', origem: 'dono',
        historico: [...(p.historico || []), { quando: new Date().toISOString(), texto: p.id ? 'Ficha atualizada pela equipe' : 'Cadastrado pela equipe' }] });
      checar(p.id ? await sb.from('concorrentes').update(dados).eq('id', p.id) : await sb.from('concorrentes').insert(dados));
      aviso('Concorrente salvo.'); return true;
    },
    depois: recarregar,
  });
  j.form.querySelectorAll('[data-grupo="grupo"] .ia-chip').forEach((b) => (b.onclick = () => j.form.querySelectorAll('[data-grupo="grupo"] .ia-chip').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
  j.form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
    if (!confirm(`Excluir ${p.nome} da base?`)) return;
    try { checar(await sb.from('concorrentes').delete().eq('id', p.id)); aviso('Excluído da base.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
  });
}

// ---------------- método ----------------
async function metodo(caixa, recarregar) {
  const { data } = await sb.from('concorrencia_metodo').select('*').eq('id', 1).maybeSingle();
  caixa.innerHTML = `
  <div class="fc">
    <div class="fc-topo"><div class="fc-selos">${data ? `<span class="aviso">Atualizado em ${dataBR(data.atualizado_em)}</span>` : ''}</div>
      <div class="fc-acoes"><button type="button" class="fc-btn contorno" id="cx-editar">Editar método</button></div></div>
    <section class="fc-card cx-metodo">${data ? md(data.texto) : '<p class="fc-vazio">Método ainda não cadastrado.</p>'}
      <p class="pr-fontes">O Bruno segue este texto em todo raio-X. Mude aqui e o próximo já sai com a mudança.</p></section>
  </div>`;
  caixa.querySelector('#cx-editar').onclick = () => janela({
    titulo: 'Editar método do raio-X', largura: 820,
    corpo: `<label class="campo">MÉTODO (títulos com ##, listas com -)<textarea name="texto" rows="22" required maxlength="30000">${esc(data?.texto || '')}</textarea></label>`,
    salvar: async (fd) => { checar(await sb.from('concorrencia_metodo').upsert({ id: 1, texto: val(fd, 'texto'), atualizado_em: new Date().toISOString() })); aviso('Método salvo.'); return true; },
    depois: recarregar,
  });
}
