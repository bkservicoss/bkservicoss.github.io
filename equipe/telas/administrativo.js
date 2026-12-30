// Administrativo (só o administrador da BK): membros e equipes, permissões, e-mail, chaves de API e domínio
// de cada módulo, dados da empresa e auditoria. Orçamentos e clientes agora ficam em Vendas e Clientes.
import { sb, esc, dataBR, aviso, falhou, aoEnviar, chamar, estado, NIVEIS, COR_NIVEL, AREAS, MODULOS } from '../nucleo.js';
import { confirmarDoisFatores, EMISSOR } from '../doisfatores.js';
import { janela, checar } from './comum.js';

let aba = 'usuarios';
const ABAS = { usuarios: 'MEMBROS E EQUIPES', permissoes: 'PERMISSÕES', email: 'E-MAIL', api: 'CHAVES DE API', dominio: 'DOMÍNIOS', empresa: 'DADOS DA EMPRESA', auditoria: 'AUDITORIA' };
// Módulos com configuração própria (e-mail, API e domínio ficam guardados na área de cada um).
const MODS_CONFIG = { bk: 'BK Serviços & Sistemas', storyworks: 'BK Storyworks', webbuilder: 'BK WebBuilder' };
const seletorConfig = (id, atual) => `<label class="campo" style="max-width:300px">MÓDULO<select id="${id}">${Object.entries(MODS_CONFIG).map(([k, n]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;

export async function mostrar(alvo) {
  alvo.innerHTML = `
  <div><h1 class="titulo-pagina">Administrativo <span>· BK Serviços &amp; Sistemas</span></h1><p class="sub">Configurações centrais de todos os módulos. Só o administrador da BK vê esta área.</p></div>
  <div class="abas" role="tablist">${Object.entries(ABAS).map(([k, n]) => `<button role="tab" data-aba="${k}" class="${k === aba ? 'ativo' : ''}" aria-selected="${k === aba}">${n}</button>`).join('')}</div>
  <div id="aba" style="display:flex;flex-direction:column;gap:22px"></div>`;
  alvo.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => { aba = b.dataset.aba; mostrar(alvo); }));
  const box = alvo.querySelector('#aba');
  await ({ usuarios, permissoes, email, api, dominio, empresa, auditoria })[aba](box, () => mostrar(alvo));
}

// ---------------- permissões ----------------
async function permissoes(box, recarregar) {
  const { data } = await sb.from('acesso_areas').select('*');
  const tem = (area, nivel) => (data || []).some((r) => r.area === area && r.nivel === nivel);
  const areas = ['vendas', 'clientes', 'financeiro', 'comunicacao', 'concorrencia', 'modulos', 'wfast'];
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">QUEM ACESSA O QUÊ</div><div class="corpo"><div class="tabela-caixa"><table>
    <thead><tr><th>NÍVEL (em qualquer equipe)</th>${areas.map((a) => `<th style="text-align:center">${esc(AREAS[a].toUpperCase())}</th>`).join('')}<th style="text-align:center">ADMINISTRATIVO E DESIGNER</th></tr></thead><tbody>
    ${Object.entries(NIVEIS).map(([k, n]) => `<tr><td><span class="selo" style="background:${COR_NIVEL[k]}">${n}</span></td>
      ${areas.map((a) => `<td style="text-align:center"><input type="checkbox" data-area="${a}" data-nivel="${k}" ${tem(a, k) ? 'checked' : ''} ${k === 'administrador' ? 'disabled' : ''} aria-label="${n} em ${AREAS[a]}"></td>`).join('')}
      <td style="text-align:center">${k === 'administrador' ? '✔ <small class="sub">só o da BK</small>' : '—'}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="aviso">Cada pessoa vê a área nos módulos em que tem um nível marcado aqui. Ex.: Vendedor na Storyworks vê Vendas só da Storyworks. O wFAST e a Concorrência valem para quem tem o nível marcado na equipe BK. O administrador da BK vê tudo. As regras valem também no banco.</p>
  </div></section>`;
  box.querySelectorAll('input[data-area]').forEach((cb) => (cb.onchange = async () => {
    const reg = { area: cb.dataset.area, nivel: cb.dataset.nivel };
    const r = cb.checked ? await sb.from('acesso_areas').insert(reg) : await sb.from('acesso_areas').delete().match(reg);
    if (r.error) { aviso(r.error.message, true); cb.checked = !cb.checked; } else aviso('Permissão atualizada.');
  }));
}

// ---------------- e-mail (aviso de orçamentos de cada site) ----------------
let moduloEmail = 'bk';
async function email(box) {
  let cfg;
  try { cfg = await chamar('admin', { acao: 'email_ler', modulo: moduloEmail }); } catch (e) { return aviso(e.message, true); }
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">E-MAIL DOS PEDIDOS DE ORÇAMENTO</div><div class="corpo">
    ${seletorConfig('mod-email', moduloEmail)}
    <div class="linha">
      <label class="campo" style="flex:2 1 260px">E-MAIL QUE RECEBE OS ORÇAMENTOS<input type="email" id="destino" value="${esc(cfg.destino)}" maxlength="200"></label>
      <label class="campo">SERVIÇO DE ENVIO<select id="provedor"><option value="brevo" ${cfg.provedor === 'brevo' ? 'selected' : ''}>Brevo (grátis, 300/dia)</option><option value="resend" ${cfg.provedor === 'resend' ? 'selected' : ''}>Resend (grátis, 100/dia)</option></select></label>
    </div>
    <div class="colunas">
      <fieldset class="perg" style="padding:14px;border:1px solid var(--linha);display:flex;flex-direction:column;gap:10px;flex:1 1 300px"><legend style="font-weight:700;padding:0 6px">BREVO</legend>
        <label class="campo">CHAVE DE API ${cfg.chave_brevo ? `<small>(salva: ${esc(cfg.chave_brevo)})</small>` : '<small>(nenhuma salva)</small>'}<input type="password" id="chave-brevo" autocomplete="off" placeholder="xkeysib-…"></label>
        <label class="campo">REMETENTE VERIFICADO<input type="email" id="remetente" value="${esc(cfg.remetente)}"></label></fieldset>
      <fieldset class="perg" style="padding:14px;border:1px solid var(--linha);display:flex;flex-direction:column;gap:10px;flex:1 1 300px"><legend style="font-weight:700;padding:0 6px">RESEND</legend>
        <label class="campo">CHAVE DE API ${cfg.chave_resend ? `<small>(salva: ${esc(cfg.chave_resend)})</small>` : '<small>(nenhuma salva)</small>'}<input type="password" id="chave-resend" autocomplete="off" placeholder="re_…"></label>
        <label class="campo">REMETENTE<input type="email" id="remetente-resend" value="${esc(cfg.remetente_resend)}"></label></fieldset>
    </div>
    <p class="aviso">Cada site (BK, Storyworks e WebBuilder) avisa no e-mail configurado aqui. As chaves ficam guardadas no banco, na área de cada módulo, e só as funções do servidor as leem.</p>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" id="testar">ENVIAR E-MAIL DE TESTE</button><button class="btn principal" id="salvar">SALVAR</button></div>
  </div></section>`;
  box.querySelector('#mod-email').onchange = (e) => { moduloEmail = e.target.value; email(box); };
  const salvar = async () => {
    const corpo = { acao: 'email_salvar', modulo: moduloEmail, destino: box.querySelector('#destino').value.trim(), provedor: box.querySelector('#provedor').value,
      remetente: box.querySelector('#remetente').value.trim(), remetente_resend: box.querySelector('#remetente-resend').value.trim() };
    for (const p of ['brevo', 'resend']) { const v = box.querySelector(`#chave-${p}`).value.trim(); if (v) corpo[`chave_${p}`] = v; }
    await chamar('admin', corpo);
  };
  box.querySelector('#salvar').onclick = async (ev) => { ev.target.disabled = true; try { await salvar(); aviso('E-mail salvo.'); email(box); } catch (e) { aviso(e.message, true); ev.target.disabled = false; } };
  box.querySelector('#testar').onclick = async (ev) => {
    ev.target.disabled = true;
    try { await salvar(); const r = await chamar('admin', { acao: 'email_testar', modulo: moduloEmail }); aviso(`E-mail de teste enviado para ${r.para}. Confira a caixa de entrada e o spam.`); }
    catch (e) { aviso(e.message, true); }
    ev.target.disabled = false;
  };
}

// ---------------- chaves de API (IA) ----------------
let moduloApi = 'bk';
async function api(box) {
  let cfg;
  try { cfg = await chamar('admin', { acao: 'ia_config_ler', modulo: moduloApi }); } catch (e) { return aviso(e.message, true); }
  const bloco = (p, nome, link, dica) => `
    <fieldset class="perg" style="padding:14px;display:flex;flex-direction:column;gap:10px;border:1px solid var(--linha);flex:1 1 300px">
      <legend style="font-weight:700;padding:0 6px">${nome}</legend>
      <label class="campo">CHAVE DE API ${cfg['chave_' + p] ? `<small>(salva: ${esc(cfg['chave_' + p])})</small>` : '<small>(nenhuma salva)</small>'}<input type="password" id="chave-${p}" autocomplete="off" placeholder="${cfg['chave_' + p] ? 'Cole uma nova chave para trocar' : 'Cole a chave aqui'}"></label>
      <label class="campo">MODELO (vazio = automático)<input id="modelo-${p}" value="${esc(cfg['modelo_' + p] || '')}" maxlength="80"></label>
      <p class="aviso" style="margin:0">${dica} Gere a chave em <a href="${link}" target="_blank" rel="noopener">${link.replace('https://', '')}</a>.</p></fieldset>`;
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">CHAVES DE API · INTELIGÊNCIA ARTIFICIAL</div><div class="corpo">
    ${seletorConfig('mod-api', moduloApi)}
    <div class="linha" role="radiogroup" aria-label="Provedor em uso">${[['gemini', 'Google Gemini (cota gratuita)'], ['anthropic', 'Anthropic Claude (pago por uso)']].map(([k, n]) => `<label class="chip" style="display:flex;gap:6px;align-items:center;padding:8px 14px;flex:0 0 auto"><input type="radio" name="prov" value="${k}" ${cfg.provedor === k ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <div class="colunas">
      ${bloco('gemini', 'GOOGLE GEMINI', 'https://aistudio.google.com/apikey', 'Na cota gratuita, o Google pode usar o conteúdo enviado para melhorar os produtos dele: evite dados sensíveis.')}
      ${bloco('anthropic', 'ANTHROPIC CLAUDE', 'https://console.anthropic.com/settings/keys', 'Cobrança por uso no console da Anthropic.')}
    </div>
    <p class="aviso">Hoje quem usa IA é o Redator da Mesa da Storyworks. As chaves ficam no banco, fora dos sites; aqui aparece só o final delas.</p>
    <div style="display:flex;justify-content:flex-end"><button class="btn principal" id="salvar">SALVAR</button></div>
  </div></section>`;
  box.querySelector('#mod-api').onchange = (e) => { moduloApi = e.target.value; api(box); };
  box.querySelector('#salvar').onclick = async (ev) => {
    ev.target.disabled = true;
    try {
      const corpo = { acao: 'ia_config_salvar', modulo: moduloApi, provedor: box.querySelector('input[name="prov"]:checked')?.value || 'gemini' };
      for (const p of ['gemini', 'anthropic']) { const v = box.querySelector(`#chave-${p}`).value.trim(); if (v) corpo[`chave_${p}`] = v; corpo[`modelo_${p}`] = box.querySelector(`#modelo-${p}`).value.trim(); }
      await chamar('admin', corpo); aviso('Chaves salvas.'); api(box);
    } catch (e) { aviso(e.message, true); ev.target.disabled = false; }
  };
}

// ---------------- dados da empresa ----------------
const CAMPOS_EMPRESA = [['nome_fantasia', 'NOME FANTASIA'], ['razao_social', 'RAZÃO SOCIAL'], ['cnpj', 'CNPJ'], ['slogan', 'SLOGAN'], ['email', 'E-MAIL'], ['whatsapp', 'WHATSAPP'], ['site', 'SITE'], ['instagram', 'INSTAGRAM'], ['atendimento', 'ATENDIMENTO'], ['pix', 'CHAVE PIX (para propostas)']];
let moduloEmpresa = 'bk';
async function empresa(box) {
  const { data } = await sb.from('empresa').select('*').eq('modulo', moduloEmpresa).maybeSingle();
  const d = data?.dados || {};
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">DADOS DA EMPRESA</div><form class="corpo" id="f-emp">
    <label class="campo" style="max-width:300px">MÓDULO<select id="mod-emp">${Object.entries(MODULOS).map(([k, m]) => `<option value="${k}" ${k === moduloEmpresa ? 'selected' : ''}>${esc(m.nome)}</option>`).join('')}</select></label>
    <div class="linha">${CAMPOS_EMPRESA.map(([k, n]) => `<label class="campo">${n}<input name="${k}" maxlength="200" value="${esc(d[k] || '')}"></label>`).join('')}</div>
    <p class="aviso">Aparecem no cabeçalho e no rodapé das propostas comerciais do módulo. Nos materiais para clientes, não informe enquadramento tributário.</p>
    <div style="display:flex;justify-content:flex-end"><button class="btn principal">SALVAR</button></div></form></section>`;
  box.querySelector('#mod-emp').onchange = (e) => { moduloEmpresa = e.target.value; empresa(box); };
  aoEnviar(box.querySelector('#f-emp'), async (fd) => {
    const dados = Object.fromEntries(CAMPOS_EMPRESA.map(([k]) => [k, String(fd.get(k) || '').trim()]).filter(([, v]) => v));
    const { error } = await sb.from('empresa').upsert({ modulo: moduloEmpresa, dados, atualizado_em: new Date().toISOString() });
    if (error) return falhou(error);
    aviso('Dados salvos.');
  });
}

// ---------------- auditoria ----------------
const TABELAS = { clientes: 'Cliente', oportunidades: 'Oportunidade', propostas: 'Proposta', titulos: 'Conta', servicos: 'Serviço', metas: 'Meta', campanhas: 'Campanha', posts: 'Post', modelos_mensagem: 'Modelo de mensagem', avisos: 'Aviso', empresa: 'Dados da empresa' };
async function auditoria(box) {
  const [{ data, error }, { data: pessoas }] = await Promise.all([
    sb.from('auditoria').select('*').order('quando', { ascending: false }).limit(300),
    sb.from('pessoas').select('user_id, nome'),
  ]);
  if (error) return falhou(error, 'carregar');
  const nome = (id) => (pessoas || []).find((p) => p.user_id === id)?.nome || 'Sistema';
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">AUDITORIA · ÚLTIMAS 300 AÇÕES</div><div class="corpo"><div class="tabela-caixa"><table>
    <thead><tr><th>QUANDO</th><th>QUEM</th><th>AÇÃO</th><th>O QUÊ</th><th>MÓDULO</th></tr></thead><tbody>
    ${(data || []).map((a) => `<tr><td>${new Date(a.quando).toLocaleString('pt-BR')}</td><td>${esc(nome(a.user_id))}</td><td>${{ insert: 'Criou', update: 'Alterou', delete: 'Excluiu' }[a.acao] || esc(a.acao)}</td>
      <td>${esc(TABELAS[a.tabela] || a.tabela)}${a.resumo ? ` · ${esc(a.resumo)}` : ''}</td><td>${esc(MODULOS[a.modulo]?.curto || '—')}</td></tr>`).join('') || '<tr><td colspan="5" class="vazio">Nenhuma ação registrada ainda.</td></tr>'}
  </tbody></table></div><p class="aviso">Registro automático das mudanças no ERP (clientes, vendas, financeiro, comunicação e dados da empresa).</p></div></section>`;
}

// Equipes do banco integrado: cada membro tem um login só e um nível em cada equipe de que participa.
export const EQUIPES = {
  bk: { nome: 'BK Serviços & Sistemas', cor: '#E47800', niveis: { administrador: 'Administrador', escritor: 'Escritor', treinador: 'Treinador', financeiro: 'Financeiro', vendedor: 'Vendedor' } },
  storyworks: { nome: 'BK Storyworks', cor: '#8A5A00', niveis: { administrador: 'Administrador', escritor: 'Escritor', treinador: 'Treinador', financeiro: 'Financeiro', vendedor: 'Vendedor' } },
  webbuilder: { nome: 'BK WebBuilder', cor: '#A85400', niveis: { administrador: 'Administrador', desenvolvedor: 'Desenvolvedor', modelista: 'Modelista', financeiro: 'Financeiro', vendedor: 'Vendedor' } },
};
const opcoesEquipe = (eq, atual) => `<option value="">Não participa</option>` + Object.entries(EQUIPES[eq].niveis).map(([k, n]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${n}</option>`).join('');
const chipsEquipes = (u) => Object.entries(EQUIPES).filter(([k]) => u.niveis?.[k]).map(([k, e]) =>
  `<span class="selo" style="background:${e.cor}" title="${esc(e.nome)}">${esc(e.nome.replace('BK ', ''))} · ${esc(e.niveis[u.niveis[k]] || u.niveis[k])}</span>`).join(' ') || '<span class="alerta">nenhuma equipe</span>';

async function usuarios(box, recarregar) {
  let lista, clis;
  try {
    [{ usuarios: lista }, { data: clis }] = await Promise.all([chamar('admin', { acao: 'listar_usuarios' }), sb.from('cad_clientes').select('id, nome').order('nome')]);
  } catch (e) { return aviso(e.message, true); }
  const opcoesCli = (atual) => `<option value="">—</option>` + (clis || []).map((c) => `<option value="${c.id}" ${c.id === atual ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">NOVO MEMBRO DA EQUIPE</div><div class="corpo">
    <form id="novo" autocomplete="off" style="display:flex;flex-direction:column;gap:12px">
      <div class="linha" style="align-items:flex-end">
        <label class="campo" style="flex:2 1 200px">NOME<input name="nome" required maxlength="80"></label>
        <label class="campo">LOGIN<input name="login" required pattern="[a-z0-9._\\-]{3,32}" title="3 a 32 letras minúsculas, números, ponto, hífen ou sublinhado" autocapitalize="none"></label>
        <label class="campo" style="flex:2 1 220px">E-MAIL (GMAIL)<input name="email" type="email" required maxlength="200" placeholder="nome@gmail.com" autocomplete="off" pattern="[^@\\s]+@(gmail|googlemail)\\.com" title="Use um e-mail do Gmail"></label>
        <label class="campo">SENHA<input name="senha" type="password" required minlength="8" autocomplete="new-password"></label>
      </div>
      <fieldset style="border:1px solid #E2DBD0;border-radius:10px;padding:12px"><legend style="padding:0 6px;font-weight:700">EQUIPES E NÍVEL EM CADA UMA</legend>
        <div class="linha" style="align-items:flex-end">
          ${Object.entries(EQUIPES).map(([k, e]) => `<label class="campo" style="border-left:4px solid ${e.cor};padding-left:8px">${esc(e.nome.toUpperCase())}<select name="nivel_${k}">${opcoesEquipe(k, '')}</select></label>`).join('')}
          <label class="campo">CLIENTE VINCULADO (BK)<select name="cliente_id">${opcoesCli(null)}</select></label>
        </div>
      </fieldset>
      <div style="display:flex;justify-content:flex-end"><button class="btn principal">CRIAR MEMBRO</button></div>
    </form>
    <p class="aviso">A pessoa usa o mesmo login e senha em todos os painéis das equipes marcadas (Área da Equipe, Mesa da Storyworks, Painel do WebBuilder). Combine a senha por um canal privado.</p>
  </div></section>
  <section class="perg moldura"><div class="faixa">MEMBROS (${lista.length})</div><div class="corpo"><div class="tabela-caixa"><table>
    <thead><tr><th>NOME</th><th>LOGIN</th><th>E-MAIL</th><th>EQUIPES</th><th>SITUAÇÃO</th><th>ÚLTIMO ACESSO</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>
    ${lista.map((u) => {
      const eu = u.user_id === estado.perfil.user_id;
      return `<tr data-id="${u.user_id}">
        <td>${esc(u.nome)}${eu ? ' <small>(você)</small>' : ''}</td><td>${esc(u.login)}</td>
        <td>${u.email ? esc(u.email) : '<span class="alerta">sem e-mail</span>'}</td>
        <td>${chipsEquipes(u)}</td>
        <td><span class="selo" style="background:${u.ativo ? '#2F6B45' : '#7A1F1F'}">${u.ativo ? 'Ativo' : 'Bloqueado'}</span></td>
        <td>${u.ultimo_acesso ? new Date(u.ultimo_acesso).toLocaleString('pt-BR') : 'Nunca'}</td>
        <td style="white-space:nowrap">
          <button class="btn" data-acao="editar" style="min-height:30px">Editar</button>
          <button class="btn" data-acao="senha" style="min-height:30px">Nova senha</button>
          ${eu ? '' : `<button class="btn" data-acao="ativo" style="min-height:30px">${u.ativo ? 'Bloquear' : 'Liberar'}</button>
          <button class="btn perigo" data-acao="excluir" style="min-height:30px">Excluir</button>`}
        </td></tr>`;
    }).join('') || '<tr><td colspan="7" class="vazio">Nenhum membro cadastrado.</td></tr>'}
  </tbody></table></div></div></section>`;

  aoEnviar(box.querySelector('#novo'), async (fd) => {
    try {
      const emailNovo = String(fd.get('email') || '').trim().toLowerCase();
      if (!/^[^@\s]+@(gmail|googlemail)\.com$/.test(emailNovo)) return aviso('Informe um e-mail válido do Gmail (ex.: nome@gmail.com).', true);
      const niveis = Object.fromEntries(Object.keys(EQUIPES).map((k) => [k, fd.get(`nivel_${k}`) || null]));
      if (!Object.values(niveis).some(Boolean)) return aviso('Marque pelo menos uma equipe para o membro.', true);
      await chamar('admin', { acao: 'criar_usuario', email: emailNovo, nome: fd.get('nome').trim(), login: fd.get('login').trim().toLowerCase(), senha: fd.get('senha'), niveis, cliente_id: fd.get('cliente_id') ? Number(fd.get('cliente_id')) : null });
      aviso('Membro criado.');
      recarregar();
    } catch (e) { aviso(e.message, true); }
  });

  box.querySelectorAll('tr[data-id]').forEach((tr) => {
    const id = tr.dataset.id;
    const u = lista.find((x) => x.user_id === id);
    const atualizar = async (campos, ok) => {
      try { await chamar('admin', { acao: 'atualizar_usuario', user_id: id, ...campos }); aviso(ok); recarregar(); } catch (e) { aviso(e.message, true); recarregar(); }
    };
    tr.querySelector('[data-acao="ativo"]')?.addEventListener('click', () => atualizar({ ativo: !u.ativo }, u.ativo ? 'Acesso bloqueado.' : 'Acesso liberado.'));
    tr.querySelector('[data-acao="editar"]').onclick = () => editarCadastro(u, recarregar, opcoesCli);
    tr.querySelector('[data-acao="senha"]').onclick = async () => {
      const senha = prompt(`Nova senha para ${u.login} (mínimo 8 caracteres):`);
      if (!senha) return;
      if (senha.length < 8) return aviso('A senha precisa de pelo menos 8 caracteres.', true);
      try { await chamar('admin', { acao: 'redefinir_senha', user_id: id, senha }); aviso('Senha redefinida.'); } catch (e) { aviso(e.message, true); }
    };
    tr.querySelector('[data-acao="excluir"]')?.addEventListener('click', async () => {
      if (!confirm(`Excluir ${u.nome} de todas as equipes? Os textos dele continuam no histórico.`)) return;
      try { await chamar('admin', { acao: 'excluir_usuario', user_id: id }); aviso('Membro excluído.'); recarregar(); } catch (e) { aviso(e.message, true); }
    });
  });
}

const IPS_GITHUB = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];

let moduloDominio = 'bk';
async function dominio(box) {
  box.innerHTML = `<div>${seletorConfig('mod-dom', moduloDominio)}</div><div class="vazio">Consultando o GitHub…</div>`;
  let d;
  try { d = await chamar('admin', { acao: 'dominio_ler', modulo: moduloDominio }); } catch (e) { return aviso(e.message, true); }
  const p = d.pages;
  const atual = p?.dominio || '';
  const enderecoAtual = atual ? `${p.https_obrigatorio ? 'https' : 'http'}://${atual}/` : `https://${d.padrao}/`;
  const raiz = (dom) => dom && dom.split('.').length === (dom.endsWith('.com.br') || dom.endsWith('.net.br') || dom.endsWith('.org.br') ? 3 : 2);
  const CERT = { approved: ['Certificado emitido', 'ok'], issued: ['Certificado emitido', 'ok'], new: ['Aguardando o DNS', 'alerta'], authorization_pending: ['Aguardando o DNS', 'alerta'], authorized: ['Emitindo certificado', 'alerta'], errored: ['Erro no certificado: confira o DNS', 'ruim'], bad_authz: ['O DNS ainda não aponta para o GitHub', 'ruim'] };
  const cert = CERT[p?.certificado] || (p?.certificado ? [p.certificado, 'alerta'] : null);

  box.innerHTML = `
  <div>${seletorConfig('mod-dom', moduloDominio)}</div>
  <section class="perg moldura"><div class="faixa">ENDEREÇO ATUAL DO SITE · ${esc(MODS_CONFIG[moduloDominio].toUpperCase())}</div><div class="corpo">
    <p style="margin:0;font-size:18px"><a href="${esc(enderecoAtual)}" target="_blank" rel="noopener" style="color:var(--tinta)">${esc(enderecoAtual)}</a></p>
    ${atual ? `<div class="linha" style="align-items:center">
        <span class="selo" style="background:#23415E;flex:0 0 auto">Domínio próprio</span>
        ${cert ? `<span class="${cert[1]}">${esc(cert[0])}</span>` : ''}
        <span class="${p.https_obrigatorio ? 'ok' : 'alerta'}">${p.https_obrigatorio ? 'HTTPS ativo' : 'HTTPS ainda não ativado'}</span>
      </div>` : '<p class="aviso" style="margin:0">Usando o endereço padrão do GitHub Pages.</p>'}
    ${d.erro ? `<p class="ruim" style="margin:0">${esc(d.erro)}</p>` : ''}
  </div></section>

  <section class="perg moldura"><div class="faixa">TROCAR O DOMÍNIO</div><div class="corpo">
    <ol class="garamond" style="margin:0;padding-left:20px;line-height:1.6">
      <li><strong>No site onde você comprou o domínio</strong> (Registro.br, Hostinger, GoDaddy…), abra a zona de DNS e crie:
        <div class="tabela-caixa" style="margin:8px 0"><table><thead><tr><th>TIPO</th><th>NOME</th><th>VALOR</th><th>PARA</th></tr></thead><tbody>
          ${IPS_GITHUB.map((ip) => `<tr><td>A</td><td>@ <small>(vazio)</small></td><td><code>${ip}</code></td><td>domínio sem www</td></tr>`).join('')}
          <tr><td>CNAME</td><td>www</td><td><code>bkservicoss.github.io</code></td><td>endereço com www</td></tr>
        </tbody></table></div>
        <span class="aviso">Para usar um subdomínio (ex.: <code>site.seudominio.com.br</code>), crie só um CNAME com o nome do subdomínio apontando para <code>bkservicoss.github.io</code>. Apague registros A ou CNAME antigos com o mesmo nome.</span></li>
      <li><strong>Token do GitHub</strong> com permissão de Pages (só na primeira vez ou se ele vencer).</li>
      <li>Digite o domínio abaixo e confirme com o código do autenticador <strong>${esc(EMISSOR)}</strong>.</li>
      <li>Quando o DNS propagar (de minutos a 24 h), volte aqui e clique em <strong>Ativar HTTPS</strong>.</li>
    </ol>
    <div class="linha" style="align-items:flex-end">
      <label class="campo" style="flex:2 1 260px">NOVO DOMÍNIO<input id="dom-novo" placeholder="bkservicoss.com.br" value="${esc(atual)}" autocapitalize="none" spellcheck="false"></label>
      <label class="campo" style="flex:2 1 260px">TOKEN DO GITHUB ${d.token ? `<small>(salvo: ${esc(d.token)})</small>` : '<small>(nenhum salvo)</small>'}<input id="dom-token" type="password" autocomplete="off" placeholder="${d.token ? 'Cole outro só se quiser trocar' : 'github_pat_…'}"></label>
    </div>
    <details class="aviso"><summary>Como gerar o token do GitHub</summary>
      <p>Na sua conta do GitHub: <em>Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token</em>.
      Em <em>Repository access</em>, escolha <strong>Only select repositories</strong> → <code>${esc(d.repositorio)}</code>.
      Em <em>Permissions → Repository permissions</em>, marque <strong>Pages: Read and write</strong> e <strong>Administration: Read and write</strong> (o GitHub exige as duas para trocar o domínio). Gere, copie e cole aqui. O token fica guardado no banco, fora do site, e só aparece o final dele.</p>
    </details>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
      ${atual ? '<button class="btn perigo" id="dom-remover">REMOVER DOMÍNIO PRÓPRIO</button>' : ''}
      ${atual && !p.https_obrigatorio ? '<button class="btn" id="dom-https">ATIVAR HTTPS</button>' : ''}
      <button class="btn" id="dom-atualizar">ATUALIZAR SITUAÇÃO</button>
      <button class="btn principal" id="dom-trocar">TROCAR DOMÍNIO</button>
    </div>
    <p class="aviso">O endereço antigo (<code>${esc(d.padrao)}</code>) passa a redirecionar sozinho para o domínio novo, então os links já divulgados continuam funcionando.</p>
  </div></section>`;

  const protegido = async (bt, motivo, fn) => {
    bt.disabled = true;
    try {
      if (!(await confirmarDoisFatores(motivo))) { bt.disabled = false; return; }
      await fn();
      dominio(box);
    } catch (e) { aviso(e.message, true); bt.disabled = false; }
  };

  box.querySelector('#mod-dom').onchange = (e) => { moduloDominio = e.target.value; dominio(box); };
  box.querySelector('#dom-atualizar').onclick = () => dominio(box);
  box.querySelector('#dom-trocar').onclick = (ev) => {
    const novo = box.querySelector('#dom-novo').value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const token = box.querySelector('#dom-token').value.trim();
    if (!novo) return aviso('Digite o domínio.', true);
    if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(novo)) return aviso('Domínio inválido. Use só o endereço, sem https:// e sem barra. Ex.: bkservicoss.com.br', true);
    if (!token && !d.token) return aviso('Cole o token do GitHub com permissão de Pages.', true);
    if (novo === atual) return aviso('Esse já é o domínio atual.', true);
    if (raiz(novo) && !confirm(`Confirme que os 4 registros A já foram criados no DNS de ${novo}. Continuar?`)) return;
    protegido(ev.currentTarget, `Trocar o domínio do site para ${novo}.`, async () => {
      await chamar('admin', { acao: 'dominio_trocar', modulo: moduloDominio, dominio: novo, token: token || undefined });
      aviso(`Domínio trocado para ${novo}. Quando o DNS propagar, ative o HTTPS.`);
    });
  };
  box.querySelector('#dom-remover')?.addEventListener('click', (ev) => {
    if (!confirm(`Remover ${atual} e voltar para ${d.padrao}?`)) return;
    protegido(ev.currentTarget, `Remover o domínio ${atual} e voltar ao endereço padrão.`, async () => {
      await chamar('admin', { acao: 'dominio_trocar', modulo: moduloDominio, dominio: '' });
      aviso('O site voltou para o endereço padrão.');
    });
  });
  box.querySelector('#dom-https')?.addEventListener('click', (ev) => {
    protegido(ev.currentTarget, `Ativar o HTTPS em ${atual}.`, async () => {
      await chamar('admin', { acao: 'dominio_https', modulo: moduloDominio });
      aviso('HTTPS ativado.');
    });
  });
}

// janela para editar nome e e-mail de um usuário já cadastrado
function editarCadastro(u, recarregar, opcoesCli) {
  const eu = u.user_id === estado.perfil.user_id;
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `<div class="modal perg" role="dialog" aria-modal="true" aria-labelledby="ed-titulo">
    <div class="faixa" id="ed-titulo">EDITAR MEMBRO · ${esc(u.login)}</div>
    <form class="corpo" id="ed-form" autocomplete="off">
      <label class="campo">NOME<input name="nome" required maxlength="80" value="${esc(u.nome)}"></label>
      <label class="campo">E-MAIL (GMAIL)<input name="email" type="email" required maxlength="200" placeholder="nome@gmail.com" value="${esc(u.email || '')}"></label>
      ${Object.entries(EQUIPES).map(([k, e]) => `<label class="campo" style="border-left:4px solid ${e.cor};padding-left:8px">${esc(e.nome.toUpperCase())}
        <select name="nivel_${k}" ${eu && k === 'bk' ? 'disabled title="Você não pode tirar o próprio acesso de administrador da BK"' : ''}>${opcoesEquipe(k, u.niveis?.[k] || '')}</select></label>`).join('')}
      <label class="campo">CLIENTE VINCULADO (BK)<select name="cliente_id">${opcoesCli(u.cliente_id)}</select></label>
      <p class="aviso" style="margin:0">O login (<strong>${esc(u.login)}</strong>) continua o mesmo em todas as equipes. "Não participa" tira a pessoa daquela equipe.</p>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button type="button" class="btn" id="ed-cancelar">CANCELAR</button>
        <button class="btn principal">SALVAR</button>
      </div>
    </form></div>`;
  document.body.appendChild(fundo);
  const form = fundo.querySelector('#ed-form');
  const fechar = () => fundo.remove();
  form.elements.nome.focus();
  fundo.querySelector('#ed-cancelar').onclick = fechar;
  fundo.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nome = form.elements.nome.value.trim();
    const email = form.elements.email.value.trim().toLowerCase();
    if (!nome) return aviso('Informe o nome.', true);
    if (!/^[^@\s]+@(gmail|googlemail)\.com$/.test(email)) return aviso('Informe um e-mail válido do Gmail (ex.: nome@gmail.com).', true);
    const niveis = Object.fromEntries(Object.keys(EQUIPES).filter((k) => !(eu && k === 'bk')).map((k) => [k, form.elements[`nivel_${k}`].value || null]));
    if (!eu && !Object.values(niveis).some(Boolean)) return aviso('O membro precisa estar em pelo menos uma equipe. Para tirar o acesso, use Bloquear ou Excluir.', true);
    const cli = form.elements.cliente_id.value;
    const bt = form.querySelector('.principal'); bt.disabled = true;
    try {
      await chamar('admin', { acao: 'atualizar_usuario', user_id: u.user_id, nome, email, niveis, cliente_id: cli ? Number(cli) : null });
      aviso('Membro atualizado.');
      fechar();
      recarregar();
    } catch (err) { aviso(err.message, true); bt.disabled = false; }
  });
}
