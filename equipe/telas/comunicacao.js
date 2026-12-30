// Comunicação: calendário editorial (posts por canal e status, com as peças dos andares 2 e 3 da Empresa de IA
// sincronizadas pela migração 021), campanhas com período e orçamento,
// modelos de mensagem para WhatsApp e e-mail, mural de avisos da equipe e link de divulgação de cada site
// (prévia que o WhatsApp mostra ao colar o link: título, texto e imagem, mais a mensagem do link wa.me).
import { sb, esc, reais, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo, membros, nomeMembro, modulosDe } from '../nucleo.js';
import { moldar, seletorFiltro, comFiltro, campoModulo, janela, val, num, checar, opcoesMembros, euMesmo } from './comum.js';
import { BUCKET } from '../config.js';

const AREA = 'comunicacao';
const CANAIS = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp', email: 'E-mail', site: 'Site/blog', discord: 'Discord' };
const FORMATOS = ['Post', 'Carrossel', 'Reels', 'Stories', 'Vídeo', 'Live', 'Artigo', 'Newsletter', 'Anúncio'];
const ST_POST = { ideia: ['Ideia', '#5E5850'], producao: ['Em produção', '#23415E'], aprovacao: ['Aprovação', '#8A5A00'], agendado: ['Agendado', '#A85400'], publicado: ['Publicado', '#2F6B45'] };
const ST_CAMP = { planejada: ['Planejada', '#5E5850'], ativa: ['Ativa', '#E47800'], encerrada: ['Encerrada', '#2F6B45'] };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

let aba = 'calendario';
let mes = hojeISO().slice(0, 7);

export async function mostrar(alvo) {
  const abas = { calendario: 'CALENDÁRIO EDITORIAL', campanhas: 'CAMPANHAS', modelos: 'MODELOS DE MENSAGEM', divulgacao: 'LINK DE DIVULGAÇÃO', acessos: 'ACESSOS DO SITE', convite: 'CONVITE QR', mural: 'MURAL DA EQUIPE' };
  const caixa = moldar(alvo, {
    titulo: 'Comunicação', destaque: '· marketing', sub: 'Planeje, produza e acompanhe o que cada módulo publica e comunica.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  await membros();
  await ({ calendario, campanhas, modelos, divulgacao, acessos, convite, mural })[aba](caixa, () => mostrar(alvo));
}

// ---------------- calendário ----------------
async function calendario(caixa, recarregar) {
  const ini = `${mes}-01`;
  const d = new Date(ini + 'T12:00:00'); d.setMonth(d.getMonth() + 1);
  const fim = d.toISOString().slice(0, 10);
  const [posts, camps] = await Promise.all([
    comFiltro(sb.from('posts').select('*'), AREA).gte('publicar_em', ini).lt('publicar_em', fim).order('publicar_em').then(checar),
    comFiltro(sb.from('campanhas').select('id, nome, modulo'), AREA).neq('status', 'encerrada').then(checar),
  ]);
  const semData = checar(await comFiltro(sb.from('posts').select('*'), AREA).is('publicar_em', null).order('criado_em', { ascending: false }).limit(30));
  const primeiro = new Date(ini + 'T12:00:00');
  const total = new Date(primeiro.getFullYear(), primeiro.getMonth() + 1, 0).getDate();
  const vazios = primeiro.getDay();
  const doDia = (n) => posts.filter((p) => new Date(p.publicar_em).getDate() === n);
  const cont = (s) => posts.filter((p) => p.status === s).length;
  caixa.innerHTML = `
  <div class="kpis">${Object.entries(ST_POST).map(([k, [n]]) => `<div class="perg kpi"><span>${n.toUpperCase()}</span><strong>${cont(k)}</strong><small>no mês</small></div>`).join('')}</div>
  <section class="perg moldura"><div class="faixa">CALENDÁRIO <span style="display:flex;gap:8px;align-items:center"><button class="btn" data-mes="-1" aria-label="Mês anterior">‹</button>
    <strong>${new Date(ini + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</strong><button class="btn" data-mes="1" aria-label="Próximo mês">›</button>
    <button class="btn principal" id="novo" style="min-height:36px">+ NOVO POST</button></span></div><div class="corpo">
    <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
    <div class="calendario">${DIAS.map((x) => `<div class="cal-cab">${x}</div>`).join('')}${'<div class="cal-dia vazio-dia"></div>'.repeat(vazios)}
      ${Array.from({ length: total }, (_, i) => i + 1).map((n) => `<div class="cal-dia ${`${mes}-${String(n).padStart(2, '0')}` === hojeISO() ? 'hoje' : ''}" data-dia="${n}"><small>${n}</small>
        ${doDia(n).map((p) => `<button class="cal-post${p.ia_tarefa_id ? ' cal-ia' : ''}" data-id="${p.id}" style="border-left-color:${ST_POST[p.status][1]}" title="${esc((p.ia_tarefa_id ? 'Peça da Empresa de IA · ' : '') + ST_POST[p.status][0] + ' · ' + p.titulo)}">${esc(p.formato || CANAIS[p.canal] || p.canal)} · ${esc(p.titulo)}</button>`).join('')}</div>`).join('')}</div>
    <div class="cal-legenda">${Object.entries(ST_POST).map(([, [n, c]]) => `<span style="--c:${c}">${n}</span>`).join('')}<span class="cal-legenda-ia">Peça dos andares 2 e 3 da Empresa de IA</span></div>
    <p class="aviso">As peças da Empresa de IA (Conteúdo e Audiovisual) entram aqui sozinhas e mudam de situação com a tarefa: em produção, aprovação, agendado. Clique num dia vazio para criar um post nele. Tudo aparece também na Agenda da semana.</p>
  </div></section>
  <section class="perg moldura"><div class="faixa">BANCO DE IDEIAS (SEM DATA)</div><div class="corpo">
    ${semData.map((p) => `<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--linha)">${seloModulo(p.modulo)}<button class="cal-post" data-id="${p.id}" style="border-left-color:${ST_POST[p.status][1]};flex:1">${esc(CANAIS[p.canal] || p.canal)} · ${esc(p.titulo)}</button></div>`).join('') || '<p class="aviso">Sem ideias guardadas. Crie um post sem data para guardar uma ideia.</p>'}
  </div></section>`;
  const todos = [...posts, ...semData];
  caixa.querySelectorAll('[data-mes]').forEach((b) => (b.onclick = () => { const x = new Date(`${mes}-01T12:00:00`); x.setMonth(x.getMonth() + Number(b.dataset.mes)); mes = x.toISOString().slice(0, 7); recarregar(); }));
  caixa.querySelector('#novo').onclick = () => editarPost(null, camps, recarregar);
  caixa.querySelectorAll('.cal-post').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); editarPost(todos.find((p) => p.id === Number(b.dataset.id)), camps, recarregar); }));
  caixa.querySelectorAll('.cal-dia[data-dia]').forEach((dEl) => (dEl.onclick = () => editarPost({ publicar_em: `${mes}-${String(dEl.dataset.dia).padStart(2, '0')}T10:00` }, camps, recarregar)));
}

function editarPost(p, camps, recarregar) {
  const novo = !p?.id;
  const quando = p?.publicar_em ? (p.publicar_em.length === 16 ? p.publicar_em : new Date(new Date(p.publicar_em).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)) : '';
  const j = janela({
    titulo: novo ? 'NOVO POST' : `POST · ${p.titulo}`, largura: 640,
    corpo: `${campoModulo(AREA, p?.modulo)}
      <label class="campo">TÍTULO / TEMA<input name="titulo" required maxlength="160" value="${esc(p?.titulo || '')}"></label>
      <div class="linha"><label class="campo">CANAL<select name="canal">${Object.entries(CANAIS).map(([k, n]) => `<option value="${k}" ${k === (p?.canal || 'instagram') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo">FORMATO<select name="formato"><option value=""></option>${FORMATOS.map((f) => `<option ${f === p?.formato ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
        <label class="campo">SITUAÇÃO<select name="status">${Object.entries(ST_POST).map(([k, [n]]) => `<option value="${k}" ${k === (p?.status || 'ideia') ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="linha"><label class="campo">PUBLICAR EM<input name="publicar_em" type="datetime-local" value="${quando}"></label>
        <label class="campo">RESPONSÁVEL<select name="responsavel">${opcoesMembros(estado.membros || [], p?.responsavel || euMesmo())}</select></label></div>
      <label class="campo">CAMPANHA<select name="campanha_id"><option value="">—</option>${camps.map((c) => `<option value="${c.id}" ${c.id === p?.campanha_id ? 'selected' : ''}>${esc(c.nome)} (${MODULOS[c.modulo].curto})</option>`).join('')}</select></label>
      <label class="campo">LEGENDA / ROTEIRO<textarea name="texto" rows="5" maxlength="5000">${esc(p?.texto || '')}</textarea></label>
      <label class="campo">LINK (arte, vídeo ou post publicado)<input name="link" type="url" maxlength="500" value="${esc(p?.link || '')}" placeholder="https://"></label>
      ${p?.ia_tarefa_id ? `<div class="c-ia"><strong>Peça da Empresa de IA</strong><span>O texto completo, as fontes e a aprovação ficam em Empresa de IA → Tarefas. A situação muda sozinha quando a peça fica pronta ou é aprovada; marque "Publicado" quando ela for ao ar.</span><a class="btn" href="#/empresa">VER NA EMPRESA DE IA</a></div>` : ''}
      ${novo || p?.ia_tarefa_id ? '' : '<div><button type="button" class="btn perigo" data-excluir>EXCLUIR POST</button></div>'}`,
    salvar: async (fd) => {
      const q = val(fd, 'publicar_em');
      const link = val(fd, 'link');
      if (link && !/^https?:\/\//i.test(link)) throw new Error('O link precisa começar com http:// ou https://');
      const dados = { modulo: val(fd, 'modulo'), titulo: val(fd, 'titulo'), canal: val(fd, 'canal'), formato: val(fd, 'formato'), status: val(fd, 'status'), publicar_em: q ? new Date(q).toISOString() : null, responsavel: val(fd, 'responsavel'), campanha_id: val(fd, 'campanha_id') ? Number(val(fd, 'campanha_id')) : null, texto: val(fd, 'texto'), link };
      checar(novo ? await sb.from('posts').insert(dados) : await sb.from('posts').update(dados).eq('id', p.id));
      aviso('Post salvo.'); return true;
    },
    depois: recarregar,
  });
  j.form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
    if (!confirm('Excluir este post?')) return;
    try { checar(await sb.from('posts').delete().eq('id', p.id)); aviso('Post excluído.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
  });
}

// ---------------- campanhas ----------------
async function campanhas(caixa, recarregar) {
  const [lista, posts] = await Promise.all([
    comFiltro(sb.from('campanhas').select('*'), AREA).order('inicio', { ascending: false, nullsFirst: false }).then(checar),
    comFiltro(sb.from('posts').select('campanha_id, status'), AREA).not('campanha_id', 'is', null).then(checar),
  ]);
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">CAMPANHAS <button class="btn principal" id="nova" style="min-height:36px">+ NOVA CAMPANHA</button></div><div class="corpo">
    <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
    <div class="tabela-caixa"><table><thead><tr><th>MÓDULO</th><th>CAMPANHA</th><th>PERÍODO</th><th>CANAIS</th><th>ORÇAMENTO</th><th>POSTS</th><th>SITUAÇÃO</th></tr></thead><tbody>
    ${lista.map((c) => { const ps = posts.filter((p) => p.campanha_id === c.id); return `<tr class="clicavel" data-id="${c.id}"><td>${seloModulo(c.modulo)}</td><td><strong>${esc(c.nome)}</strong>${c.objetivo ? `<br><small class="sub">${esc(c.objetivo)}</small>` : ''}</td>
      <td>${dataBR(c.inicio)} a ${dataBR(c.fim)}</td><td>${(c.canais || []).map((k) => esc(CANAIS[k] || k)).join(', ') || '—'}</td><td>${c.orcamento != null ? reais(c.orcamento) : '—'}</td>
      <td>${ps.filter((p) => p.status === 'publicado').length}/${ps.length}</td><td><span class="selo" style="background:${ST_CAMP[c.status][1]}">${ST_CAMP[c.status][0]}</span></td></tr>`; }).join('')
      || '<tr><td colspan="7" class="vazio">Nenhuma campanha ainda.</td></tr>'}
    </tbody></table></div></div></section>`;
  const editar = (c) => {
    const j = janela({
      titulo: c ? `CAMPANHA · ${c.nome}` : 'NOVA CAMPANHA', largura: 620,
      corpo: `${campoModulo(AREA, c?.modulo)}<label class="campo">NOME<input name="nome" required maxlength="120" value="${esc(c?.nome || '')}"></label>
        <label class="campo">OBJETIVO<input name="objetivo" maxlength="240" value="${esc(c?.objetivo || '')}" placeholder="Ex.: gerar 20 pedidos de orçamento para vídeos institucionais"></label>
        <div class="linha"><label class="campo">INÍCIO<input name="inicio" type="date" value="${c?.inicio || ''}"></label><label class="campo">FIM<input name="fim" type="date" value="${c?.fim || ''}"></label>
          <label class="campo">ORÇAMENTO (R$)<input name="orcamento" inputmode="decimal" value="${c?.orcamento != null ? String(c.orcamento).replace('.', ',') : ''}"></label></div>
        <fieldset style="border:0;padding:0;display:flex;flex-wrap:wrap;gap:8px"><legend class="sub" style="margin-bottom:6px">CANAIS</legend>${Object.entries(CANAIS).map(([k, n]) => `<label class="chip" style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="canais" value="${k}" ${(c?.canais || []).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</fieldset>
        <label class="campo">SITUAÇÃO<select name="status">${Object.entries(ST_CAMP).map(([k, [n]]) => `<option value="${k}" ${k === (c?.status || 'planejada') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo">RESULTADO (números reais, sem estimativa)<textarea name="resultado" rows="3" maxlength="2000">${esc(c?.resultado || '')}</textarea></label>
        ${c ? '<div><button type="button" class="btn perigo" data-excluir>EXCLUIR CAMPANHA</button></div>' : ''}`,
      salvar: async (fd) => {
        const dados = { modulo: val(fd, 'modulo'), nome: val(fd, 'nome'), objetivo: val(fd, 'objetivo'), inicio: val(fd, 'inicio'), fim: val(fd, 'fim'), orcamento: num(fd, 'orcamento'), canais: fd.getAll('canais'), status: val(fd, 'status'), resultado: val(fd, 'resultado') };
        checar(c ? await sb.from('campanhas').update(dados).eq('id', c.id) : await sb.from('campanhas').insert(dados));
        aviso('Campanha salva.'); return true;
      },
      depois: recarregar,
    });
    j.form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
      if (!confirm('Excluir esta campanha? Os posts continuam no calendário.')) return;
      try { checar(await sb.from('campanhas').delete().eq('id', c.id)); aviso('Campanha excluída.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
    });
  };
  caixa.querySelector('#nova').onclick = () => editar(null);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => (tr.onclick = () => editar(lista.find((c) => c.id === Number(tr.dataset.id)))));
}

// ---------------- modelos de mensagem ----------------
async function modelos(caixa, recarregar) {
  const lista = checar(await comFiltro(sb.from('modelos_mensagem').select('*'), AREA).order('nome'));
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">MODELOS DE MENSAGEM <button class="btn principal" id="novo" style="min-height:36px">+ NOVO MODELO</button></div><div class="corpo">
    <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
    <p class="aviso">Use {nome}, {empresa} e {servico} no texto: o painel troca na hora de copiar. Mensagens prontas para resposta rápida, cobrança gentil, pós-venda e convite.</p>
    <div class="escudos">${lista.map((m) => `<article class="perg" style="padding:14px;display:flex;flex-direction:column;gap:8px" data-id="${m.id}">
      <div style="display:flex;gap:8px;align-items:center">${seloModulo(m.modulo)}<small class="sub">${esc({ whatsapp: 'WhatsApp', email: 'E-mail', instagram: 'Instagram' }[m.canal])}</small></div>
      <strong>${esc(m.nome)}</strong><p class="aviso" style="white-space:pre-wrap;max-height:120px;overflow:hidden">${esc(m.corpo)}</p>
      <div style="display:flex;gap:8px;margin-top:auto"><button class="btn" data-copiar>COPIAR</button><button class="btn" data-editar>EDITAR</button></div></article>`).join('') || '<p class="vazio">Nenhum modelo ainda.</p>'}</div>
  </div></section>`;
  const editar = (m) => {
    const j = janela({
      titulo: m ? `MODELO · ${m.nome}` : 'NOVO MODELO', largura: 600,
      corpo: `${campoModulo(AREA, m?.modulo)}<label class="campo">NOME<input name="nome" required maxlength="100" value="${esc(m?.nome || '')}" placeholder="Ex.: Resposta a pedido de orçamento"></label>
        <div class="linha"><label class="campo">CANAL<select name="canal">${[['whatsapp', 'WhatsApp'], ['email', 'E-mail'], ['instagram', 'Instagram']].map(([k, n]) => `<option value="${k}" ${k === (m?.canal || 'whatsapp') ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="campo">ASSUNTO (e-mail)<input name="assunto" maxlength="160" value="${esc(m?.assunto || '')}"></label></div>
        <label class="campo">TEXTO<textarea name="corpo" required rows="7" maxlength="4000">${esc(m?.corpo || 'Oi, {nome}! Aqui é da BK. Recebemos seu pedido sobre {servico} e ')}</textarea></label>
        ${m ? '<div><button type="button" class="btn perigo" data-excluir>EXCLUIR MODELO</button></div>' : ''}`,
      salvar: async (fd) => {
        const dados = { modulo: val(fd, 'modulo'), nome: val(fd, 'nome'), canal: val(fd, 'canal'), assunto: val(fd, 'assunto'), corpo: val(fd, 'corpo') };
        checar(m ? await sb.from('modelos_mensagem').update(dados).eq('id', m.id) : await sb.from('modelos_mensagem').insert(dados));
        aviso('Modelo salvo.'); return true;
      },
      depois: recarregar,
    });
    j.form.querySelector('[data-excluir]')?.addEventListener('click', async () => {
      if (!confirm('Excluir este modelo?')) return;
      try { checar(await sb.from('modelos_mensagem').delete().eq('id', m.id)); aviso('Modelo excluído.'); j.fechar(); recarregar(); } catch (e) { aviso(e.message, true); }
    });
  };
  caixa.querySelector('#novo').onclick = () => editar(null);
  caixa.querySelectorAll('[data-id]').forEach((el) => {
    const m = lista.find((x) => x.id === Number(el.dataset.id));
    el.querySelector('[data-editar]').onclick = () => editar(m);
    el.querySelector('[data-copiar]').onclick = async () => {
      const nome = prompt('Nome da pessoa (deixe em branco para manter {nome}):') ?? '';
      const texto = m.corpo.replaceAll('{nome}', nome || '{nome}');
      try { await navigator.clipboard.writeText(texto); aviso('Texto copiado.'); } catch { aviso('Não deu para copiar automaticamente. Selecione o texto no modelo.', true); }
    };
  });
}

// ---------------- mural ----------------
async function mural(caixa, recarregar) {
  const lista = checar(await comFiltro(sb.from('avisos').select('*'), AREA).order('fixado', { ascending: false }).order('criado_em', { ascending: false }).limit(60));
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">MURAL DA EQUIPE <button class="btn principal" id="novo" style="min-height:36px">+ NOVO AVISO</button></div><div class="corpo">
    <div class="linha">${seletorFiltro(AREA, recarregar)}</div>
    ${lista.map((a) => `<article class="perg" style="padding:14px;display:flex;flex-direction:column;gap:6px;${a.fixado ? 'border-left:4px solid var(--laranja)' : ''}" data-id="${a.id}">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${seloModulo(a.modulo)}${a.fixado ? '<small class="alerta">FIXADO</small>' : ''}<small class="sub" style="margin-left:auto">${esc(nomeMembro(a.criado_por))} · ${new Date(a.criado_em).toLocaleString('pt-BR')}</small></div>
      <strong>${esc(a.titulo)}</strong>${a.texto ? `<p style="margin:0;white-space:pre-wrap">${esc(a.texto)}</p>` : ''}
      <div style="display:flex;gap:8px"><button class="btn" data-fixar>${a.fixado ? 'DESAFIXAR' : 'FIXAR'}</button><button class="btn perigo" data-excluir>EXCLUIR</button></div></article>`).join('') || '<p class="vazio">Nenhum aviso. Os avisos aparecem também na área Módulos para toda a equipe.</p>'}
  </div></section>`;
  caixa.querySelector('#novo').onclick = () => janela({
    titulo: 'NOVO AVISO', corpo: `${campoModulo(AREA)}<label class="campo">TÍTULO<input name="titulo" required maxlength="140"></label><label class="campo">TEXTO<textarea name="texto" rows="5" maxlength="3000"></textarea></label>
      <label class="chip" style="display:flex;gap:6px;align-items:center;align-self:flex-start"><input type="checkbox" name="fixado" value="1"> Fixar no topo</label>`,
    salvar: async (fd) => { checar(await sb.from('avisos').insert({ modulo: val(fd, 'modulo'), titulo: val(fd, 'titulo'), texto: val(fd, 'texto'), fixado: fd.get('fixado') === '1', criado_por: euMesmo() })); aviso('Aviso publicado.'); return true; },
    depois: recarregar,
  });
  caixa.querySelectorAll('[data-id]').forEach((el) => {
    const a = lista.find((x) => x.id === Number(el.dataset.id));
    el.querySelector('[data-fixar]').onclick = async () => { try { checar(await sb.from('avisos').update({ fixado: !a.fixado }).eq('id', a.id)); recarregar(); } catch (e) { aviso(e.message, true); } };
    el.querySelector('[data-excluir]').onclick = async () => { if (!confirm('Excluir este aviso?')) return; try { checar(await sb.from('avisos').delete().eq('id', a.id)); recarregar(); } catch (e) { aviso(e.message, true); } };
  });
}

// ---------------- link de divulgação ----------------
// Cada site da BK tem uma prévia para o WhatsApp (e redes): título, texto e imagem 1200 × 630, gravados nas metatags
// og:/twitter: do index.html pela rotina "Prévia do WhatsApp" do repositório do site, a cada 30 minutos.
const SITES = {
  bk: { url: 'https://bkservicoss.com.br/', padrao: 'https://bkservicoss.com.br/assets/og-bkservicoss.jpg', fundo: '#1A1A1A', faixa: ['#E47800', '#1A1A1A'] },
  storyworks: { url: 'https://bkstoryworks.com.br/', padrao: 'https://bkstoryworks.com.br/img/og-bkstoryworks.jpg', fundo: '#20170F', faixa: ['#D99000', '#20170F'] },
  webbuilder: { url: 'https://bkservicoss.com.br/bkwebbuilder/', padrao: 'https://bkservicoss.com.br/bkwebbuilder/img/og-bkwebbuilder.jpg', fundo: '#1A1A1A', faixa: ['#E47800', '#1A1A1A'] },
  // Sites de subáreas: dono = módulo que edita (Comunicação da BK); a linha em equipe.divulgacao usa a chave do site.
  wfast: { nome: 'wFAST', dono: 'bk', url: 'https://bkservicoss.com.br/wfast/', padrao: 'https://bkservicoss.com.br/wfast/assets/og-wfast.jpg', fundo: '#0B141A', faixa: ['#25D366', '#0B141A'] },
  gameparty: { nome: 'BK Game Party', dono: 'bk', url: 'https://bkservicoss.com.br/bkgameparty/', padrao: 'https://bkservicoss.com.br/bkgameparty/previa.png', fundo: '#FFF8EE', faixa: ['#EF4B2C', '#FFF8EE'] },
};
const donoSite = (k) => SITES[k].dono || k;
const nomeSite = (k) => SITES[k].nome || MODULOS[k].nome;
const LIM = { titulo: 90, texto: 200, mensagem: 700 };
let modDiv = '';

const linkWhats = (mensagem, url) => `https://wa.me/?text=${encodeURIComponent(`${mensagem ? `${mensagem}\n\n` : ''}${url}`)}`;
const dominio = (u) => { try { return new URL(u).host; } catch { return ''; } };

/** Monta a imagem 1200 × 630: a logo enviada no centro, sobre o fundo da marca, com a faixa embaixo. */
async function imagemDaLogo(arquivo, modulo, pronta) {
  const img = await new Promise((ok, falha) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('Não consegui abrir essa imagem. Use PNG, JPG, WEBP ou SVG.'));
    i.src = URL.createObjectURL(arquivo);
  });
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
  const g = c.getContext('2d');
  const s = SITES[modulo];
  if (pronta) {
    // imagem já pronta: cobre o quadro inteiro, cortando o que sobrar
    const k = Math.max(1200 / img.width, 630 / img.height);
    g.drawImage(img, (1200 - img.width * k) / 2, (630 - img.height * k) / 2, img.width * k, img.height * k);
  } else {
    g.fillStyle = s.fundo; g.fillRect(0, 0, 1200, 630);
    const k = Math.min(820 / img.width, 400 / img.height);
    const w = img.width * k, h = img.height * k;
    g.drawImage(img, (1200 - w) / 2, (600 - h) / 2, w, h);
    for (let x = -40; x < 1240; x += 44) { g.fillStyle = s.faixa[0]; g.beginPath(); g.moveTo(x, 630); g.lineTo(x + 22, 630); g.lineTo(x + 44, 608); g.lineTo(x + 22, 608); g.fill(); }
  }
  return new Promise((ok) => c.toBlob((b) => ok(b), 'image/jpeg', 0.86));
}

async function divulgacao(caixa, recarregar) {
  const meusMods = modulosDe(AREA);
  const meus = Object.keys(SITES).filter((k) => meusMods.includes(donoSite(k)));
  if (!meus.length) { caixa.innerHTML = '<p class="aviso">Você não tem Comunicação em nenhum módulo com site.</p>'; return; }
  if (!meus.includes(modDiv)) modDiv = meus[0];
  const linhas = checar(await sb.from('divulgacao').select('*').in('modulo', meus));
  const s = SITES[modDiv];
  const d = linhas.find((l) => l.modulo === modDiv) || { modulo: modDiv, titulo: nomeSite(modDiv), texto: '', mensagem: '', imagem_url: s.padrao, imagem_alt: '' };
  let novaImagem = null; // Blob ainda não enviado
  let imagemUrl = d.imagem_url;

  caixa.innerHTML = `
  ${meus.length > 1 ? `<div class="linha" role="tablist" aria-label="Site">${meus.map((m) => `<button class="btn ${m === modDiv ? 'principal' : ''}" data-mod="${m}" style="min-height:38px">${esc(nomeSite(m))}</button>`).join('')}</div>` : ''}
  <div class="div-grade">
    <section class="perg moldura"><div class="faixa">PRÉVIA DO LINK · ${esc(nomeSite(modDiv).toUpperCase())}</div>
      <form class="corpo" id="form-div" autocomplete="off">
        <label class="campo">TÍTULO <small class="sub" data-conta="titulo"></small><input name="titulo" required minlength="3" maxlength="${LIM.titulo}" value="${esc(d.titulo)}"></label>
        <label class="campo">TEXTO <small class="sub" data-conta="texto"></small><textarea name="texto" rows="3" required minlength="3" maxlength="${LIM.texto}">${esc(d.texto)}</textarea></label>
        <label class="campo">MENSAGEM QUE VAI NO LINK DE DIVULGAÇÃO <small class="sub" data-conta="mensagem"></small><textarea name="mensagem" rows="4" maxlength="${LIM.mensagem}" placeholder="Ex.: Conheça a BK...">${esc(d.mensagem)}</textarea></label>
        <fieldset style="border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:8px"><legend class="sub" style="font-weight:600;margin-bottom:8px">IMAGEM (LOGO DO SITE)</legend>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <label class="btn" style="cursor:pointer">TROCAR LOGO<input type="file" id="arq-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></label>
            <label style="display:inline-flex;flex-direction:row;gap:6px;align-items:center;font-size:13px;width:auto;white-space:nowrap"><input type="checkbox" id="pronta" style="width:auto;min-height:0"> a imagem já está pronta (1200 × 630)</label>
            <button type="button" class="btn" id="padrao" ${imagemUrl === s.padrao ? 'disabled' : ''}>VOLTAR PARA A LOGO PADRÃO</button>
          </div>
          <p class="aviso" style="margin:0">A logo entra no centro, sobre o fundo da marca, no tamanho que o WhatsApp usa (1200 × 630).</p>
        </fieldset>
        <label class="campo">DESCRIÇÃO DA IMAGEM (acessibilidade)<input name="imagem_alt" maxlength="200" value="${esc(d.imagem_alt)}"></label>
        <div style="display:flex;gap:10px;justify-content:flex-end"><button class="btn principal">SALVAR</button></div>
        <p class="aviso">${d.atualizado_em ? `Última alteração em ${new Date(d.atualizado_em).toLocaleString('pt-BR')}. ` : ''}O site recebe a nova prévia em até 30 minutos. O WhatsApp guarda por um tempo a prévia de links que já foram enviados; conversas novas mostram a atual.</p>
      </form>
    </section>
    <section class="perg moldura"><div class="faixa">COMO APARECE NO WHATSAPP</div><div class="corpo">
      <div class="zap-fundo"><div class="zap-balao">
        <div class="zap-card"><img id="pv-img" alt=""><div class="zap-card-txt"><strong id="pv-tit"></strong><span id="pv-txt"></span><small>${esc(dominio(s.url))}</small></div></div>
        <p id="pv-msg"></p><a id="pv-url" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a>
      </div></div>
      <label class="campo">LINK DE DIVULGAÇÃO<input id="link-div" readonly></label>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn principal" id="copiar">COPIAR LINK</button><a class="btn" id="abrir" target="_blank" rel="noopener" style="text-decoration:none;display:inline-flex;align-items:center">ABRIR NO WHATSAPP</a><button type="button" class="btn" id="copiar-site">COPIAR SÓ O ENDEREÇO DO SITE</button></div>
      <p class="aviso">Quem clicar no link de divulgação abre o WhatsApp com a mensagem e o endereço do site prontos para enviar a qualquer contato ou grupo.</p>
    </div></section>
  </div>
  <style>
    .div-grade{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:22px;align-items:start}
    @media (max-width:980px){.div-grade{grid-template-columns:1fr}}
    .zap-fundo{background:#E5DDD5;border-radius:12px;padding:18px;display:flex;justify-content:flex-end}
    .zap-balao{background:#D9FDD3;border-radius:10px 0 10px 10px;padding:6px;max-width:340px;width:100%;color:#111;font:14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 1px 1px rgba(0,0,0,.12)}
    .zap-card{background:rgba(0,0,0,.05);border-radius:8px;overflow:hidden}
    .zap-card img{display:block;width:100%;aspect-ratio:1200/630;object-fit:cover;background:#ccc}
    .zap-card-txt{display:flex;flex-direction:column;gap:2px;padding:8px 10px}
    .zap-card-txt strong{font-size:14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .zap-card-txt span{font-size:13px;color:#555;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .zap-card-txt small{font-size:12px;color:#777}
    #pv-msg{margin:8px 4px 2px;white-space:pre-wrap;word-break:break-word}
    #pv-url{margin:0 4px 4px;display:block;color:#027EB5;word-break:break-all}
  </style>`;

  caixa.querySelectorAll('[data-mod]').forEach((b) => (b.onclick = () => { modDiv = b.dataset.mod; recarregar(); }));
  const form = caixa.querySelector('#form-div');
  const $ = (sel) => caixa.querySelector(sel);
  let urlLocal = null;
  const atualizar = () => {
    const fd = new FormData(form);
    for (const k of Object.keys(LIM)) caixa.querySelector(`[data-conta="${k}"]`).textContent = `${String(fd.get(k) || '').length}/${LIM[k]}`;
    $('#pv-tit').textContent = fd.get('titulo') || '';
    $('#pv-txt').textContent = fd.get('texto') || '';
    $('#pv-msg').textContent = fd.get('mensagem') || '';
    $('#pv-img').src = urlLocal || imagemUrl;
    const l = linkWhats(String(fd.get('mensagem') || '').trim(), s.url);
    $('#link-div').value = l; $('#abrir').href = l;
  };
  form.addEventListener('input', atualizar);
  atualizar();

  const arq = $('#arq-logo');
  const montar = async () => {
    if (!arq.files[0]) return;
    try {
      novaImagem = await imagemDaLogo(arq.files[0], modDiv, $('#pronta').checked);
      if (urlLocal) URL.revokeObjectURL(urlLocal);
      urlLocal = URL.createObjectURL(novaImagem);
      $('#padrao').disabled = false;
      atualizar();
      aviso('Imagem montada. Confira a prévia e clique em SALVAR.');
    } catch (e) { aviso(e.message, true); }
  };
  arq.onchange = montar;
  $('#pronta').onchange = montar;
  $('#padrao').onclick = () => { novaImagem = null; if (urlLocal) URL.revokeObjectURL(urlLocal); urlLocal = null; arq.value = ''; imagemUrl = s.padrao; $('#padrao').disabled = true; atualizar(); };

  const copiar = async (t, msg) => { try { await navigator.clipboard.writeText(t); aviso(msg); } catch { aviso('Não consegui copiar. Selecione o texto e copie.', true); } };
  $('#copiar').onclick = () => copiar($('#link-div').value, 'Link de divulgação copiado.');
  $('#copiar-site').onclick = () => copiar(s.url, 'Endereço do site copiado.');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bt = form.querySelector('.principal'); bt.disabled = true;
    try {
      const fd = new FormData(form);
      if (novaImagem) {
        const nome = `divulgacao/${modDiv}/${Date.now()}.jpg`;
        const { error } = await sb.storage.from(BUCKET).upload(nome, novaImagem, { contentType: 'image/jpeg', upsert: false });
        if (error) throw new Error(error.message.includes('row-level security') ? 'Você não pode enviar imagens para este módulo.' : error.message);
        imagemUrl = sb.storage.from(BUCKET).getPublicUrl(nome).data.publicUrl;
        novaImagem = null;
      }
      const dados = { modulo: modDiv, titulo: val(fd, 'titulo'), texto: val(fd, 'texto'), mensagem: val(fd, 'mensagem') || '', imagem_url: imagemUrl, imagem_alt: val(fd, 'imagem_alt') || '' };
      checar(await sb.from('divulgacao').upsert(dados, { onConflict: 'modulo' }));
      aviso('Prévia salva. O site recebe a mudança em até 30 minutos.');
      recarregar();
    } catch (err) { aviso(err.message || String(err), true); } finally { bt.disabled = false; }
  });
}

const LINKS = [
  ['Bio do Instagram', 'instagram', 'bio'], ['Stories e posts do Instagram', 'instagram', 'stories'], ['Perfil no Google (site do perfil)', 'google', 'perfil'],
  ['Status e mensagens do WhatsApp', 'whatsapp', 'mensagem'], ['LinkedIn', 'linkedin', 'perfil'], ['Assinatura de e-mail', 'email', 'assinatura'],
  ['Prospecção (mensagens para empresas novas)', 'prospeccao', 'whatsapp'], ['Cartão de visita / QR Code', 'qrcode', 'impresso'],
];
// ---------------- acessos do site (como no painel do LucasCell) ----------------
async function acessos(caixa, recarregar) {
  if (!modulosDe(AREA).includes('bk')) { caixa.innerHTML = '<div class="perg"><div class="vazio">Os acessos do site são da equipe BK.</div></div>'; return; }
  const N = checar(await sb.rpc('site_numeros', { p_site: 'bk' }));
  const f = (n) => Number(n || 0).toLocaleString('pt-BR');
  const q = (n, s1, s2) => `${f(n)} ${Number(n) === 1 ? s1 : s2}`;
  const dm = (d) => d.split('-').reverse().slice(0, 2).join('/');
  const R = { dia: ['Hoje', 'Ontem'], semana: ['Esta semana', 'Semana passada'], mes: ['Este mês', 'Mês passado'], semestre: ['Este semestre', 'Semestre passado'], ano: ['Este ano', 'Ano passado'] };
  const var_ = (a, b) => (!b ? '' : `<small class="${a >= b ? 'ok' : 'ruim'}">${a >= b ? '▲' : '▼'} ${Math.abs(Math.round(((a - b) / b) * 100))}%</small>`);
  const dias = N.dias || [];
  const max = Math.max(1, ...dias.map((d) => d.visitas));
  caixa.innerHTML = `
  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
    <p class="aviso">${N.desde ? `Site bkservicoss.com.br · contagem iniciada em ${N.desde.split('-').reverse().join('/')}.` : 'A contagem começa na próxima visita ao site bkservicoss.com.br.'}</p>
    <button class="btn" id="atualizar">ATUALIZAR NÚMEROS</button>
  </div>
  <div class="acessos-grade">${(N.periodos || []).map(({ periodo: p, inicio, atual: a, antes: b }) => `
    <section class="perg moldura acesso-card"><div class="corpo">
      <h3>${R[p][0]} <small>${p === 'dia' ? dm(inicio) : 'desde ' + dm(inicio)}</small></h3>
      <div class="acesso-nums">
        <div><strong>${f(a.visitas)}</strong><span>${Number(a.visitas) === 1 ? 'visita' : 'visitas'} ${var_(a.visitas, b.visitas)}</span></div>
        <div><strong>${f(a.contatos)}</strong><span>WhatsApp ${var_(a.contatos, b.contatos)}</span></div>
        <div><strong>${f(a.orcamentos)}</strong><span>${Number(a.orcamentos) === 1 ? 'orçamento' : 'orçamentos'}</span></div>
      </div>
      <p class="aviso">${q(a.aparelhos, 'aparelho diferente', 'aparelhos diferentes')}${Number(a.visitas) ? ` · conversão em contato ${Math.round((a.contatos / a.visitas) * 100)}%` : ''}${Number(a.convites) ? ` · ${q(a.convites, 'convite escaneado', 'convites escaneados')}` : ''}<br>${R[p][1]}: ${q(b.visitas, 'visita', 'visitas')}, ${q(b.contatos, 'contato', 'contatos')} e ${q(b.orcamentos, 'orçamento', 'orçamentos')}</p>
    </div></section>`).join('')}</div>
  <section class="perg moldura"><div class="faixa">ÚLTIMOS 30 DIAS</div><div class="corpo">
    <div class="acesso-barras" role="img" aria-label="Visitas por dia nos últimos 30 dias">${dias.map((d) => `<div title="${dm(d.dia)}: ${q(d.visitas, 'visita', 'visitas')}, ${q(d.contatos, 'contato', 'contatos')}"><i style="height:${Math.round((d.visitas / max) * 100)}%"></i><b style="height:${Math.round((d.contatos / max) * 100)}%"></b></div>`).join('')}</div>
    <div class="acesso-legenda"><span><i class="v"></i>Visitas</span><span><i class="c"></i>Toques no WhatsApp</span><span style="margin-left:auto">${dias.length ? `${dm(dias[0].dia)} a ${dm(dias[dias.length - 1].dia)}` : ''}</span></div>
  </div></section>
  <section class="perg moldura"><div class="faixa">LINKS COM RASTREIO</div><div class="corpo">
    <p class="aviso" style="margin:0">Use estes endereços em cada canal. Quem pedir orçamento depois de entrar por um deles chega com a origem anotada no pedido (Vendas → Pedidos dos sites), e o Google e as redes também passam a aparecer sozinhos.</p>
    <div class="lk-lista">${LINKS.map(([n, src, med]) => { const u = `https://bkservicoss.com.br/?utm_source=${src}&utm_medium=${med}`; return `<div class="lk-item"><span><strong>${n}</strong><code>${u}</code></span><button type="button" class="btn" data-copiar-link="${u}">COPIAR</button></div>`; }).join('')}</div>
  </div></section>
  <section class="perg moldura"><div class="faixa">COMO A CONTAGEM FUNCIONA</div><div class="corpo"><p class="aviso">
    <b>Visita:</b> cada vez que alguém abre o site (uma por sessão do navegador).<br>
    <b>Aparelhos diferentes:</b> quem volta no mesmo período conta uma vez só.<br>
    <b>WhatsApp:</b> toques nos botões de WhatsApp do site. Não dá para saber se a pessoa enviou a mensagem depois.<br>
    <b>Orçamento:</b> pedidos enviados pelo formulário de orçamento.<br>
    <b>Convite escaneado:</b> pessoas que abriram o convite interativo pelo QR Code (bkservicoss.com.br/convite), uma por sessão.<br>
    Só somas por período: nada de nome, IP ou histórico de quem entrou. Aparelhos logados na Área da Empresa de IA e robôs não entram na conta.</p></div></section>`;
  caixa.querySelector('#atualizar').onclick = recarregar;
  caixa.querySelectorAll('[data-copiar-link]').forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copiarLink); aviso('Link copiado.'); } catch { aviso('Não deu para copiar: selecione o link e copie.', true); } }));
}

// ---------------- convite QR (bkservicoss.com.br/convite) ----------------
const URL_CONVITE = 'https://bkservicoss.com.br/convite/?c=bk-convite-2027';
const QUADROS = [['convite', 'Escanearam o QR Code'], ['convite_c1', 'Boas-vindas'], ['convite_c2', 'Cortinas'], ['convite_c3', 'Ato 1 · Audiovisual'], ['convite_c4', 'Ato 2 · Comunicação'],
  ['convite_c5', 'Ato 3 · Eventos'], ['convite_c6', 'Ato 4 · BK WebBuilder'], ['convite_c7', 'Ato 5 · BK Storyworks'], ['convite_c8', 'Ato 6 · Sistemas e IA'], ['convite_fim', 'Grande final']];
let periodoCv = 'mes';
async function convite(caixa, recarregar) {
  if (!modulosDe(AREA).includes('bk')) { caixa.innerHTML = '<div class="perg"><div class="vazio">O convite é da equipe BK.</div></div>'; return; }
  const N = checar(await sb.rpc('convite_numeros'));
  const R = { dia: ['Hoje', 'ontem'], semana: ['Esta semana', 'semana passada'], mes: ['Este mês', 'mês passado'], semestre: ['Este semestre', 'semestre passado'], ano: ['Este ano', 'ano passado'] };
  const P = (N.periodos || []).find((x) => x.periodo === periodoCv) || { atual: {}, antes: {} };
  const a = (k) => Number(P.atual?.[k] || 0), b = (k) => Number(P.antes?.[k] || 0);
  const f = (n) => Number(n || 0).toLocaleString('pt-BR');
  const pct = (x, y) => (y ? Math.round((x / y) * 100) : 0);
  const comp = (k) => { const x = a(k), y = b(k); return y ? `<small class="${x >= y ? 'ok' : 'ruim'}">${x >= y ? '▲' : '▼'} ${Math.abs(pct(x - y, y))}% vs ${R[periodoCv][1]}</small>` : `<small>${R[periodoCv][1]}: ${f(y)}</small>`; };
  const esc0 = a('convite');
  const dias = N.dias || [];
  const max = Math.max(1, ...dias.map((d) => d.escanearam));
  caixa.innerHTML = `
  <div class="fc">
    <div class="fc-topo"><div class="ia-chips" role="group" aria-label="Período">${Object.entries(R).map(([k, [n]]) => `<button type="button" class="ia-chip" data-per="${k}" aria-pressed="${k === periodoCv}">${n}</button>`).join('')}</div>
      <div class="fc-acoes"><button type="button" class="fc-btn contorno" id="cv-atualizar">Atualizar números</button></div></div>
    <div class="kpis">
      <div class="perg kpi"><span>ESCANEARAM</span><strong>${f(esc0)}</strong>${comp('convite')}</div>
      <div class="perg kpi"><span>VIRAM ATÉ O FINAL</span><strong>${f(a('convite_fim'))}</strong><small>${pct(a('convite_fim'), esc0)}% de quem escaneou</small></div>
      <div class="perg kpi"><span>CHAMARAM NO WHATSAPP</span><strong>${f(a('convite_zap'))}</strong><small>${pct(a('convite_zap'), esc0)}% de quem escaneou</small></div>
      <div class="perg kpi"><span>PARARAM NO MEIO</span><strong class="${esc0 && pct(a('convite_fim'), esc0) < 50 ? 'ruim' : ''}">${f(Math.max(0, esc0 - a('convite_fim')))}</strong><small>saíram antes do final</small></div>
    </div>
    <section class="fc-card"><h3>Até onde as pessoas assistiram · ${R[periodoCv][0].toLowerCase()}</h3>
      ${esc0 ? `<ol class="cv-funil">${QUADROS.map(([k, n]) => { const v = a(k), w = pct(v, esc0); return `<li><span class="cv-nome">${n}</span><span class="cv-barra"><i style="width:${w}%"></i></span><span class="cv-num fc-num">${f(v)} <small>${w}%</small></span></li>`; }).join('')}</ol>
        <p class="pr-fontes">Quem toca em "Pular" vai direto ao final sem passar pelos atos do meio, por isso um ato pode ter menos gente que o final.</p>`
      : `<p class="fc-vazio">Ninguém escaneou o convite ${periodoCv === 'dia' ? 'hoje' : 'neste período'} ainda.</p>`}
    </section>
    <section class="fc-card"><h3>Últimos 30 dias</h3>
      <div class="acesso-barras" role="img" aria-label="Convites escaneados por dia nos últimos 30 dias">${dias.map((d) => `<div title="${d.dia.split('-').reverse().slice(0, 2).join('/')}: ${d.escanearam} escanearam, ${d.final} viram até o final, ${d.whatsapp} no WhatsApp"><i style="height:${Math.round((d.escanearam / max) * 100)}%"></i><b style="height:${Math.round((d.final / max) * 100)}%"></b></div>`).join('')}</div>
      <div class="acesso-legenda"><span><i class="v"></i>Escanearam</span><span><i class="c"></i>Viram até o final</span></div>
    </section>
    <div class="fc-grade2">
      <section class="fc-card"><h3>QR Code do convite</h3>
        <img src="/convite/qr-convite.png" alt="QR Code do convite da BK" style="width:min(100%,220px);border-radius:12px;align-self:center">
        <div class="fc-acoes" style="justify-content:center"><a class="fc-btn contorno" href="/convite/qr-convite.png" download="qr-convite-bk.png">Baixar PNG</a><a class="fc-btn contorno" href="/convite/qr-convite.svg" download="qr-convite-bk.svg">Baixar SVG (gráfica)</a></div>
      </section>
      <section class="fc-card"><h3>Link e como funciona</h3>
        <div class="lk-item"><span><strong>Link do convite</strong><code>${URL_CONVITE}</code></span><button type="button" class="btn" id="cv-copiar">COPIAR</button></div>
        <a class="fc-btn contorno" href="${URL_CONVITE}" target="_blank" rel="noopener" style="align-self:flex-start">Assistir ao convite ↗</a>
        <p class="pr-p" style="font-size:13px;color:var(--tinta-suave)">Cada pessoa conta uma vez por sessão em cada quadro. São só somas: nada de nome, telefone ou IP de quem escaneou. Robôs não entram na conta.${N.desde ? ` Contagem desde ${N.desde.split('-').reverse().join('/')}.` : ''}</p>
      </section>
    </div>
  </div>`;
  caixa.querySelectorAll('[data-per]').forEach((x) => (x.onclick = () => { periodoCv = x.dataset.per; recarregar(); }));
  caixa.querySelector('#cv-atualizar').onclick = recarregar;
  caixa.querySelector('#cv-copiar').onclick = async () => { try { await navigator.clipboard.writeText(URL_CONVITE); aviso('Link copiado.'); } catch { aviso('Não deu para copiar: selecione o link e copie.', true); } };
}
