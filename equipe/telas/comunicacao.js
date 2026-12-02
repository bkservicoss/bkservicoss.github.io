// Comunicação: calendário editorial (posts por canal e status), campanhas com período e orçamento,
// modelos de mensagem para WhatsApp e e-mail e mural de avisos da equipe.
import { sb, esc, reais, dataBR, hojeISO, aviso, estado, MODULOS, seloModulo, membros, nomeMembro } from '../nucleo.js';
import { moldar, seletorFiltro, comFiltro, campoModulo, janela, val, num, checar, opcoesMembros, euMesmo } from './comum.js';

const AREA = 'comunicacao';
const CANAIS = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp', email: 'E-mail', site: 'Site/blog', discord: 'Discord' };
const FORMATOS = ['Post', 'Carrossel', 'Reels', 'Stories', 'Vídeo', 'Live', 'Artigo', 'Newsletter', 'Anúncio'];
const ST_POST = { ideia: ['Ideia', '#5E5850'], producao: ['Em produção', '#23415E'], aprovacao: ['Aprovação', '#8A5A00'], agendado: ['Agendado', '#A85400'], publicado: ['Publicado', '#2F6B45'] };
const ST_CAMP = { planejada: ['Planejada', '#5E5850'], ativa: ['Ativa', '#E47800'], encerrada: ['Encerrada', '#2F6B45'] };
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

let aba = 'calendario';
let mes = hojeISO().slice(0, 7);

export async function mostrar(alvo) {
  const abas = { calendario: 'CALENDÁRIO EDITORIAL', campanhas: 'CAMPANHAS', modelos: 'MODELOS DE MENSAGEM', mural: 'MURAL DA EQUIPE' };
  const caixa = moldar(alvo, {
    titulo: 'Comunicação', destaque: '· marketing', sub: 'Planeje, produza e acompanhe o que cada módulo publica e comunica.',
    abas, aba, aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  await membros();
  await ({ calendario, campanhas, modelos, mural })[aba](caixa, () => mostrar(alvo));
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
        ${doDia(n).map((p) => `<button class="cal-post" data-id="${p.id}" style="border-left-color:${ST_POST[p.status][1]}" title="${esc(p.titulo)}">${esc(CANAIS[p.canal] || p.canal)} · ${esc(p.titulo)}</button>`).join('')}</div>`).join('')}</div>
    <p class="aviso">Clique num dia vazio para criar um post nele. A cor da borda mostra a situação.</p>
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
      ${novo ? '' : '<div><button type="button" class="btn perigo" data-excluir>EXCLUIR POST</button></div>'}`,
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
