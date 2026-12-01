// Administrativo: usuários e acessos, cadastro de clientes, matriz de permissões e configuração da IA.
import { sb, esc, dataBR, aviso, falhou, aoEnviar, chamar, estado, NIVEIS, COR_NIVEL, ACESSO, AREAS } from '../nucleo.js';
import { confirmarDoisFatores, EMISSOR } from '../doisfatores.js';

let aba = 'orcamentos';
const ABAS = { orcamentos: 'ORÇAMENTOS', usuarios: 'USUÁRIOS', clientes: 'CLIENTES', todos: 'TODOS OS CLIENTES', permissoes: 'PERMISSÕES', ia: 'INTELIGÊNCIA ARTIFICIAL', dominio: 'DOMÍNIO DO SITE' };

export async function mostrar(alvo) {
  const ABAS_VISIVEIS = estado.perfil?.nivel === 'vendedor' ? Object.fromEntries(Object.entries(ABAS).filter(([k]) => ['orcamentos', 'clientes'].includes(k))) : ABAS;
  if (!ABAS_VISIVEIS[aba]) aba = 'orcamentos';
  alvo.innerHTML = `
  <h1 style="font-size:26px;color:#A85400;margin:0">CHANCELARIA</h1>
  <div class="abas" role="tablist">${Object.entries(ABAS_VISIVEIS).map(([k, n]) => `<button role="tab" data-aba="${k}" class="${k === aba ? 'ativo' : ''}" aria-selected="${k === aba}">${n}</button>`).join('')}</div>
  <div id="aba"></div>`;
  alvo.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => { aba = b.dataset.aba; mostrar(alvo); }));
  const box = alvo.querySelector('#aba');
  await ({ orcamentos, usuarios, clientes, todos, permissoes, ia, dominio })[aba](box, () => mostrar(alvo));
}

const opcoesNivel = (atual) => Object.entries(NIVEIS).map(([k, n]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${n}</option>`).join('');

// ---------------- Usuários ----------------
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

// ---------------- Clientes ----------------
async function clientes(box, recarregar, editando = null) {
  const { data: lista, error } = await sb.from('cad_clientes').select('*').order('nome');
  if (error) return falhou(error, 'carregar os clientes');
  const c = editando ? lista.find((x) => x.id === editando) || {} : {};
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">${editando ? 'EDITAR CLIENTE' : 'NOVO CLIENTE'}</div><div class="corpo">
    <form id="cli" style="display:flex;flex-direction:column;gap:12px">
      <div class="linha">
        <label class="campo" style="flex:2 1 220px">NOME<input name="nome" required maxlength="100" value="${esc(c.nome || '')}"></label>
        <label class="campo">DISCORD<input name="discord" maxlength="60" value="${esc(c.discord || '')}" placeholder="usuario"></label>
        <label class="campo">CONTATO<input name="contato" maxlength="100" value="${esc(c.contato || '')}"></label>
      </div>
      <div class="linha">
        <label class="campo">SEGMENTO<input name="jogo" maxlength="60" value="${esc(c.jogo || '')}" placeholder="Comércio, entidade, evento…"></label>
        <label class="campo">EMPRESA / PROJETO<input name="servidor" maxlength="80" value="${esc(c.servidor || '')}"></label>
      </div>
      <label class="campo">OBSERVAÇÕES<textarea name="observacoes" rows="2" maxlength="1000">${esc(c.observacoes || '')}</textarea></label>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        ${editando ? '<button type="button" class="btn" id="cancelar">CANCELAR</button>' : ''}
        <button class="btn principal">${editando ? 'SALVAR' : 'CADASTRAR'}</button>
      </div>
    </form>
  </div></section>
  <section class="perg moldura"><div class="faixa">CLIENTES (${lista.length})</div><div class="corpo">
    <input id="busca" placeholder="Buscar por nome, Discord ou empresa…" style="max-width:360px" aria-label="Buscar cliente">
    <div class="tabela-caixa"><table><thead><tr><th>NOME</th><th>DISCORD</th><th>SEGMENTO</th><th>EMPRESA</th><th>DESDE</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>
    ${lista.map((x) => `<tr data-busca="${esc(`${x.nome} ${x.discord || ''} ${x.servidor || ''}`.toLowerCase())}">
      <td>${esc(x.nome)}</td><td>${esc(x.discord || '—')}</td><td>${esc(x.jogo || '—')}</td><td>${esc(x.servidor || '—')}</td><td>${dataBR(x.criado_em)}</td>
      <td style="white-space:nowrap"><button class="btn" data-editar="${x.id}" style="min-height:30px">Editar</button>
      <button class="btn perigo" data-excluir="${x.id}" style="min-height:30px">Excluir</button></td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum cliente cadastrado.</td></tr>'}
    </tbody></table></div>
  </div></section>`;

  aoEnviar(box.querySelector('#cli'), async (fd) => {
    const reg = Object.fromEntries(['nome', 'discord', 'contato', 'jogo', 'servidor', 'observacoes'].map((k) => [k, String(fd.get(k) || '').trim() || null]));
    if (!reg.nome) return aviso('Informe o nome.', true);
    const { error: e } = editando ? await sb.from('cad_clientes').update(reg).eq('id', editando) : await sb.from('cad_clientes').insert(reg);
    if (e) return falhou(e, 'salvar o cliente');
    aviso(editando ? 'Cliente atualizado.' : 'Cliente cadastrado.');
    clientes(box, recarregar);
  });
  box.querySelector('#cancelar')?.addEventListener('click', () => clientes(box, recarregar));
  box.querySelector('#busca').oninput = (e) => {
    const t = e.target.value.trim().toLowerCase();
    box.querySelectorAll('tr[data-busca]').forEach((tr) => (tr.hidden = t && !tr.dataset.busca.includes(t)));
  };
  box.querySelectorAll('[data-editar]').forEach((b) => (b.onclick = () => { clientes(box, recarregar, Number(b.dataset.editar)); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
  box.querySelectorAll('[data-excluir]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Excluir este cliente? Textos e lançamentos ligados a ele ficam sem cliente.')) return;
    const { error: e } = await sb.from('cad_clientes').delete().eq('id', Number(b.dataset.excluir));
    if (e) return falhou(e, 'excluir');
    clientes(box, recarregar);
  }));
}

// ---------------- Permissões ----------------
// ---------------- Todos os clientes (banco integrado: cada módulo na sua área, aqui só leitura) ----------------
const COR_MODULO = { 'BK Serviços & Sistemas': '#E47800', 'BK Storyworks': '#8A5A00', 'BK WebBuilder': '#A85400', 'iLerta': '#E83B16' };
async function todos(box) {
  box.innerHTML = '<p class="vazio">Carregando os clientes de todos os módulos…</p>';
  const { data, error } = await sb.rpc('todos_clientes');
  if (error) { box.innerHTML = `<p class="aviso">Não foi possível listar: ${esc(error.message)}</p>`; return; }
  const lista = data || [];
  const modulos = [...new Set(lista.map((x) => x.modulo))].sort();
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">TODOS OS CLIENTES (${lista.length})</div><div class="corpo">
    <p class="aviso">Clientes de todos os módulos da BK Serviços &amp; Sistemas. Cada sistema só enxerga os próprios; aqui é só leitura. Para editar, use o painel do módulo.</p>
    <div class="linha" style="gap:10px;flex-wrap:wrap;margin:10px 0">
      <input id="busca-todos" placeholder="Buscar por nome ou contato…" style="max-width:320px" aria-label="Buscar cliente">
      <select id="filtro-modulo" aria-label="Filtrar por módulo" style="max-width:260px"><option value="">Todos os módulos</option>${modulos.map((m) => `<option>${esc(m)}</option>`).join('')}</select>
    </div>
    <div class="tabela-caixa"><table><thead><tr><th>MÓDULO</th><th>NOME</th><th>CONTATO</th><th>DETALHES</th><th>ORIGEM</th><th>DESDE</th></tr></thead><tbody>
    ${lista.map((x) => `<tr data-modulo="${esc(x.modulo)}" data-busca="${esc(`${x.nome} ${x.contato || ''} ${x.detalhe || ''}`.toLowerCase())}">
      <td><span class="selo" style="background:${COR_MODULO[x.modulo] || '#5E5850'}">${esc(x.modulo)}</span></td>
      <td>${esc(x.nome)}</td><td>${esc(x.contato || '—')}</td><td>${esc(x.detalhe || '—')}</td><td>${esc(x.origem)}</td><td>${dataBR(x.criado_em)}</td></tr>`).join('') || '<tr><td colspan="6" class="vazio">Nenhum cliente em nenhum módulo ainda.</td></tr>'}
    </tbody></table></div>
  </div></section>`;
  const filtrar = () => {
    const q = box.querySelector('#busca-todos').value.trim().toLowerCase(), m = box.querySelector('#filtro-modulo').value;
    box.querySelectorAll('tbody tr[data-modulo]').forEach((tr) => { tr.hidden = (m && tr.dataset.modulo !== m) || (q && !tr.dataset.busca.includes(q)); });
  };
  box.querySelector('#busca-todos').oninput = filtrar;
  box.querySelector('#filtro-modulo').onchange = filtrar;
}

function permissoes(box) {
  const desc = {
    administrador: 'Tudo: áreas, usuários, clientes, IA e Designer.',
    escritor: 'Só cria textos no Redator e vê os próprios textos.',
    treinador: 'Treina pseudônimos em Referências e cria textos.',
    financeiro: 'Só o Financeiro.',
  };
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">QUEM ACESSA O QUÊ</div><div class="corpo"><div class="tabela-caixa"><table>
    <thead><tr><th>NÍVEL</th>${Object.values(AREAS).map((a) => `<th style="text-align:center">${a.toUpperCase()}</th>`).join('')}<th>RESUMO</th></tr></thead><tbody>
    ${Object.entries(NIVEIS).map(([k, n]) => `<tr><td><span class="selo" style="background:${COR_NIVEL[k]}">${n}</span></td>
      ${Object.keys(AREAS).map((a) => `<td style="text-align:center" class="${ACESSO[a].includes(k) ? 'ok' : ''}">${ACESSO[a].includes(k) ? '✔' : '—'}</td>`).join('')}
      <td>${desc[k]}</td></tr>`).join('')}
  </tbody></table></div>
  <p class="aviso">As permissões das áreas do sistema são fixas e conferidas também no banco. Botões novos criados no Designer têm níveis próprios.</p>
  </div></section>`;
}

// ---------------- IA ----------------
async function ia(box) {
  let cfg;
  try { cfg = await chamar('admin', { acao: 'ia_config_ler' }); } catch (e) { return aviso(e.message, true); }
  const blocoProv = (p, nome, link, dica) => `
    <fieldset class="perg" style="padding:14px;display:flex;flex-direction:column;gap:10px;border:1px solid #E6DED3">
      <legend style="font-family:Montserrat,sans-serif;font-weight:700;padding:0 6px">${nome}</legend>
      <label class="campo">CHAVE DE API ${cfg['chave_' + p] ? `<small>(salva: ${esc(cfg['chave_' + p])})</small>` : '<small>(nenhuma salva)</small>'}
        <input type="password" id="chave-${p}" autocomplete="off" placeholder="${cfg['chave_' + p] ? 'Cole uma nova chave para trocar' : 'Cole a chave aqui'}"></label>
      <div class="linha" style="align-items:flex-end">
        <label class="campo" style="flex:2 1 240px">MODELO<select id="modelo-${p}"><option value="${esc(cfg['modelo_' + p])}">${cfg['modelo_' + p] ? esc(cfg['modelo_' + p]) : 'Automático (o app escolhe)'}</option></select></label>
        <button type="button" class="btn" data-listar="${p}">BUSCAR MODELOS</button>
      </div>
      <p class="aviso" style="margin:0">${dica} Gere a chave em <a href="${link}" target="_blank" rel="noopener">${link.replace('https://', '')}</a>.</p>
    </fieldset>`;
  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">PROVEDOR DE IA</div><div class="corpo">
    <div class="linha" role="radiogroup" aria-label="Provedor em uso">
      ${[['gemini', 'Google Gemini (cota gratuita)'], ['anthropic', 'Anthropic Claude (pago por uso)']].map(([k, n]) => `<label class="chip" style="display:flex;gap:6px;align-items:center;padding:8px 14px"><input type="radio" name="prov" value="${k}" ${cfg.provedor === k ? 'checked' : ''}> ${n}</label>`).join('')}
    </div>
    <div class="colunas">
      ${blocoProv('gemini', 'GOOGLE GEMINI', 'https://aistudio.google.com/apikey', 'Na cota gratuita, o Google pode usar o conteúdo enviado para melhorar os produtos dele: evite briefings sensíveis.')}
      ${blocoProv('anthropic', 'ANTHROPIC CLAUDE', 'https://console.anthropic.com/settings/keys', 'Cobrança por uso no console da Anthropic.')}
    </div>
    <p class="aviso">As chaves ficam guardadas no banco, fora do site, e só as funções do servidor as leem. Aqui aparece só o final delas.</p>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
      <button class="btn" id="testar">TESTAR A IA</button>
      <button class="btn principal" id="salvar">SALVAR</button>
    </div>
    <div id="teste" class="aviso"></div>
  </div></section>`;

  box.querySelectorAll('[data-listar]').forEach((b) => (b.onclick = async () => {
    const p = b.dataset.listar;
    b.disabled = true;
    try {
      const chave = box.querySelector(`#chave-${p}`).value.trim();
      if (chave) await chamar('admin', { acao: 'ia_config_salvar', [`chave_${p}`]: chave });
      const { modelos, sugerido } = await chamar('ia', { acao: 'listar_modelos', provedor: p });
      const atual = cfg['modelo_' + p];
      box.querySelector(`#modelo-${p}`).innerHTML = `<option value="">Automático (sugerido: ${esc(sugerido || '—')})</option>` +
        modelos.map((m) => `<option value="${esc(m)}" ${m === atual ? 'selected' : ''}>${esc(m)}</option>`).join('');
      if (chave) { box.querySelector(`#chave-${p}`).value = ''; aviso('Chave salva.'); }
      aviso(`${modelos.length} modelos encontrados.`);
    } catch (e) { aviso(e.message, true); }
    b.disabled = false;
  }));

  box.querySelector('#salvar').onclick = async (ev) => {
    ev.target.disabled = true;
    try {
      const corpo = { acao: 'ia_config_salvar', provedor: box.querySelector('input[name="prov"]:checked').value };
      for (const p of ['gemini', 'anthropic']) {
        const chave = box.querySelector(`#chave-${p}`).value.trim();
        if (chave) corpo[`chave_${p}`] = chave;
        corpo[`modelo_${p}`] = box.querySelector(`#modelo-${p}`).value;
      }
      await chamar('admin', corpo);
      aviso('Configuração da IA salva.');
      ia(box);
    } catch (e) { aviso(e.message, true); ev.target.disabled = false; }
  };

  box.querySelector('#testar').onclick = async (ev) => {
    ev.target.disabled = true;
    const out = box.querySelector('#teste');
    out.textContent = 'Testando…';
    try {
      const r = await chamar('ia', { acao: 'testar' });
      out.innerHTML = `<span class="ok">Funcionando.</span> ${esc(r.provedor)} · ${esc(r.modelo)}: “${esc(r.resposta)}”`;
    } catch (e) { out.innerHTML = `<span class="ruim">${esc(e.message)}</span>`; }
    ev.target.disabled = false;
  };
}

// ---------------- Orçamentos (landing page) ----------------
const STATUS_ORC = { novo: ['Novo', '#7A1F1F'], respondido: ['Respondido', '#23415E'], fechado: ['Fechado', '#2F5134'], arquivado: ['Arquivado', '#3A3A3A'] };
let filtroOrc = 'abertos';

async function orcamentos(box, recarregar) {
  let cfg;
  let consulta = sb.from('orcamentos').select('*').order('criado_em', { ascending: false }).limit(200);
  if (filtroOrc === 'abertos') consulta = consulta.in('status', ['novo', 'respondido']);
  else if (filtroOrc !== 'todos') consulta = consulta.eq('status', filtroOrc);
  const [{ data: lista, error }, c] = await Promise.all([consulta, (estado.perfil?.nivel === 'vendedor' ? Promise.resolve({ erro: 'Só o administrador configura o aviso por e-mail.' }) : chamar('orcamento', { acao: 'config_ler' }).catch((e) => ({ erro: e.message })))]);
  if (error) return falhou(error, 'carregar os orçamentos');
  cfg = c;
  const novos = lista.filter((o) => o.status === 'novo').length;

  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">PEDIDOS DA LANDING PAGE${novos ? ` · ${novos} NOVO${novos > 1 ? 'S' : ''}` : ''}</div><div class="corpo">
    <div class="linha" style="align-items:center">
      <label class="campo" style="max-width:220px">MOSTRAR<select id="filtro-orc">
        ${[['abertos', 'Novos e respondidos'], ['novo', 'Só novos'], ['fechado', 'Fechados'], ['arquivado', 'Arquivados'], ['todos', 'Todos']].map(([k, n]) => `<option value="${k}" ${k === filtroOrc ? 'selected' : ''}>${n}</option>`).join('')}
      </select></label>
    </div>
    ${lista.length ? lista.map((o) => `
      <details class="perg" style="padding:12px 16px;border:1px solid #E6DED3" data-id="${o.id}">
        <summary style="cursor:pointer;display:flex;flex-wrap:wrap;gap:10px;align-items:center">
          <span class="selo" style="background:${STATUS_ORC[o.status][1]}">${STATUS_ORC[o.status][0]}</span>
          <strong>Nº ${o.id} · ${esc(o.nome)}</strong><span>${esc(o.servico)}</span>
          <small style="margin-left:auto">${new Date(o.criado_em).toLocaleString('pt-BR')}${o.email_enviado ? '' : ' · <span class="ruim" title="' + esc(o.erro_email || '') + '">e-mail não enviado</span>'}</small>
        </summary>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px 18px;margin:12px 0">
          <div><small>E-MAIL</small><br><a href="mailto:${esc(o.email)}?subject=${encodeURIComponent('Orçamento BK Serviços & Sistemas nº ' + o.id)}">${esc(o.email)}</a></div>
          ${o.discord ? `<div><small>DISCORD</small><br>${esc(o.discord)}</div>` : ''}
          ${o.whatsapp ? `<div><small>WHATSAPP</small><br>${esc(o.whatsapp)}</div>` : ''}
          ${o.cenario ? `<div><small>CENÁRIO</small><br>${esc(o.cenario)}</div>` : ''}
          ${o.servidor ? `<div><small>SERVIDOR / PROJETO</small><br>${esc(o.servidor)}</div>` : ''}
          ${o.prazo ? `<div><small>PRAZO DESEJADO</small><br>${esc(o.prazo)}</div>` : ''}
          ${o.adicionais?.length ? `<div><small>ADICIONAIS</small><br>${esc(o.adicionais.join(', '))}</div>` : ''}
        </div>
        <p class="garamond" style="white-space:pre-wrap;margin:0 0 12px">${esc(o.descricao)}</p>
        <div class="linha" style="align-items:center">
          ${Object.entries(STATUS_ORC).map(([k, [n]]) => `<button class="btn" data-status="${k}" ${k === o.status ? 'disabled' : ''} style="min-height:30px">${n}</button>`).join('')}
          <button class="btn" data-cliente style="min-height:30px">Cadastrar como cliente</button>
          <button class="btn perigo" data-apagar style="min-height:30px;margin-left:auto">Excluir</button>
        </div>
      </details>`).join('') : '<div class="vazio">Nenhum pedido aqui.</div>'}
  </div></section>

  <section class="perg moldura"><div class="faixa">PARA ONDE VAI O AVISO</div><div class="corpo">
    ${cfg.erro ? `<p class="ruim">${esc(cfg.erro)}</p>` : `
    <div class="linha" style="align-items:flex-end">
      <label class="campo" style="flex:2 1 260px">E-MAIL QUE RECEBE OS ORÇAMENTOS<input type="email" id="orc-destino" value="${esc(cfg.destino)}" maxlength="200"></label>
      <label class="campo">SERVIÇO DE ENVIO<select id="orc-provedor">
        <option value="brevo" ${cfg.provedor === 'brevo' ? 'selected' : ''}>Brevo (grátis, 300/dia)</option>
        <option value="resend" ${cfg.provedor === 'resend' ? 'selected' : ''}>Resend (grátis, 100/dia)</option>
      </select></label>
    </div>
    <div class="colunas">
      <fieldset class="perg" style="padding:14px;border:1px solid #E6DED3;display:flex;flex-direction:column;gap:10px">
        <legend style="font-family:Montserrat,sans-serif;font-weight:700;padding:0 6px">BREVO</legend>
        <label class="campo">CHAVE DE API ${cfg.chave_brevo ? `<small>(salva: ${esc(cfg.chave_brevo)})</small>` : '<small>(nenhuma salva)</small>'}<input type="password" id="orc-chave-brevo" autocomplete="off" placeholder="xkeysib-…"></label>
        <label class="campo">REMETENTE VERIFICADO NO BREVO<input type="email" id="orc-remetente" value="${esc(cfg.remetente)}"></label>
        <p class="aviso" style="margin:0">Crie a chave em app.brevo.com → <em>SMTP &amp; API → API Keys</em> e verifique o remetente em <em>Senders, Domains &amp; Dedicated IPs</em>.</p>
      </fieldset>
      <fieldset class="perg" style="padding:14px;border:1px solid #E6DED3;display:flex;flex-direction:column;gap:10px">
        <legend style="font-family:Montserrat,sans-serif;font-weight:700;padding:0 6px">RESEND</legend>
        <label class="campo">CHAVE DE API ${cfg.chave_resend ? `<small>(salva: ${esc(cfg.chave_resend)})</small>` : '<small>(nenhuma salva)</small>'}<input type="password" id="orc-chave-resend" autocomplete="off" placeholder="re_…"></label>
        <label class="campo">REMETENTE<input type="email" id="orc-remetente-resend" value="${esc(cfg.remetente_resend)}"></label>
        <p class="aviso" style="margin:0">Sem domínio próprio, o Resend só entrega no e-mail da conta dele. Para outro destino, verifique um domínio.</p>
      </fieldset>
    </div>
    <p class="aviso">Mesmo se o e-mail falhar, todo pedido fica guardado aqui. A pessoa que pediu aparece como "responder para", então é só responder o e-mail.</p>
    <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
      <button class="btn" id="orc-testar">ENVIAR E-MAIL DE TESTE</button>
      <button class="btn principal" id="orc-salvar">SALVAR</button>
    </div>`}
  </div></section>`;

  box.querySelector('#filtro-orc').onchange = (e) => { filtroOrc = e.target.value; orcamentos(box, recarregar); };
  box.querySelectorAll('details[data-id]').forEach((d) => {
    const id = Number(d.dataset.id), o = lista.find((x) => x.id === id);
    d.querySelectorAll('[data-status]').forEach((b) => (b.onclick = async () => {
      const { error: e } = await sb.from('orcamentos').update({ status: b.dataset.status }).eq('id', id);
      if (e) return falhou(e, 'mudar a situação');
      orcamentos(box, recarregar);
    }));
    d.querySelector('[data-cliente]').onclick = async () => {
      const { error: e } = await sb.from('cad_clientes').insert({ nome: o.nome, discord: o.discord, contato: [o.email, o.whatsapp].filter(Boolean).join(' · '), jogo: o.cenario, servidor: o.servidor, observacoes: `Veio do orçamento nº ${o.id} (${o.servico}).` });
      if (e) return falhou(e, 'cadastrar o cliente');
      aviso('Cliente cadastrado.');
    };
    d.querySelector('[data-apagar]').onclick = async () => {
      if (!confirm(`Excluir o pedido nº ${id}?`)) return;
      const { error: e } = await sb.from('orcamentos').delete().eq('id', id);
      if (e) return falhou(e, 'excluir');
      orcamentos(box, recarregar);
    };
  });
  if (cfg.erro) return;

  const salvar = async () => {
    const corpo = { acao: 'config_salvar', destino: box.querySelector('#orc-destino').value.trim(), provedor: box.querySelector('#orc-provedor').value,
      remetente: box.querySelector('#orc-remetente').value.trim(), remetente_resend: box.querySelector('#orc-remetente-resend').value.trim() };
    for (const p of ['brevo', 'resend']) { const v = box.querySelector(`#orc-chave-${p}`).value.trim(); if (v) corpo[`chave_${p}`] = v; }
    await chamar('orcamento', corpo);
  };
  const btSalvarOrc = box.querySelector('#orc-salvar');
  if (btSalvarOrc) btSalvarOrc.onclick = async (ev) => {
    ev.target.disabled = true;
    try { await salvar(); aviso('Configuração salva.'); orcamentos(box, recarregar); } catch (e) { aviso(e.message, true); ev.target.disabled = false; }
  };
  const btTestarOrc = box.querySelector('#orc-testar');
  if (btTestarOrc) btTestarOrc.onclick = async (ev) => {
    ev.target.disabled = true;
    try { await salvar(); const r = await chamar('orcamento', { acao: 'testar' }); aviso(`E-mail de teste enviado para ${r.para}. Confira a caixa de entrada e o spam.`); }
    catch (e) { aviso(e.message, true); }
    ev.target.disabled = false;
  };
}

// ---------------- Domínio do site (exige o autenticador BK Serviços) ----------------
const IPS_GITHUB = ['185.199.108.153', '185.199.109.153', '185.199.110.153', '185.199.111.153'];

async function dominio(box) {
  box.innerHTML = '<div class="vazio">Consultando o GitHub…</div>';
  let d;
  try { d = await chamar('admin', { acao: 'dominio_ler' }); } catch (e) { return aviso(e.message, true); }
  const p = d.pages;
  const atual = p?.dominio || '';
  const enderecoAtual = atual ? `${p.https_obrigatorio ? 'https' : 'http'}://${atual}/` : `https://${d.padrao}/`;
  const raiz = (dom) => dom && dom.split('.').length === (dom.endsWith('.com.br') || dom.endsWith('.net.br') || dom.endsWith('.org.br') ? 3 : 2);
  const CERT = { approved: ['Certificado emitido', 'ok'], issued: ['Certificado emitido', 'ok'], new: ['Aguardando o DNS', 'alerta'], authorization_pending: ['Aguardando o DNS', 'alerta'], authorized: ['Emitindo certificado', 'alerta'], errored: ['Erro no certificado: confira o DNS', 'ruim'], bad_authz: ['O DNS ainda não aponta para o GitHub', 'ruim'] };
  const cert = CERT[p?.certificado] || (p?.certificado ? [p.certificado, 'alerta'] : null);

  box.innerHTML = `
  <section class="perg moldura"><div class="faixa">ENDEREÇO ATUAL DO SITE</div><div class="corpo">
    <p style="margin:0;font-size:18px"><a href="${esc(enderecoAtual)}" target="_blank" rel="noopener" style="color:var(--tinta)">${esc(enderecoAtual)}</a></p>
    ${atual ? `<div class="linha" style="align-items:center">
        <span class="selo" style="background:#23415E">Domínio próprio</span>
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
      Em <em>Permissions → Repository permissions</em>, marque <strong>Pages: Read and write</strong>. Gere, copie e cole aqui. O token fica guardado no banco, fora do site, e só aparece o final dele.</p>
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
      await chamar('admin', { acao: 'dominio_trocar', dominio: novo, token: token || undefined });
      aviso(`Domínio trocado para ${novo}. Quando o DNS propagar, ative o HTTPS.`);
    });
  };
  box.querySelector('#dom-remover')?.addEventListener('click', (ev) => {
    if (!confirm(`Remover ${atual} e voltar para ${d.padrao}?`)) return;
    protegido(ev.currentTarget, `Remover o domínio ${atual} e voltar ao endereço padrão.`, async () => {
      await chamar('admin', { acao: 'dominio_trocar', dominio: '' });
      aviso('O site voltou para o endereço padrão.');
    });
  });
  box.querySelector('#dom-https')?.addEventListener('click', (ev) => {
    protegido(ev.currentTarget, `Ativar o HTTPS em ${atual}.`, async () => {
      await chamar('admin', { acao: 'dominio_https' });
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
