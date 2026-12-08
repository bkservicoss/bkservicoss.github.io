// wFAST: bots de respostas rápidas para WhatsApp (API oficial da Meta).
// Conversas (atendimento pela equipe), Bots (textos, horário, IA e conexão) e Respostas (menu e palavras-chave).
// Subárea da BK: as tabelas ficam na área equipe com o prefixo wfast_ (migração 011). Ações que precisam do token
// da Meta (salvar, testar, responder) passam pela função wfast-painel: o token nunca chega ao navegador.
import { sb, esc, aviso, dataBR, membros, nomeMembro } from '../nucleo.js';
import { moldar, janela, val, checar } from './comum.js';

const DIAS = [['seg', 'Segunda'], ['ter', 'Terça'], ['qua', 'Quarta'], ['qui', 'Quinta'], ['sex', 'Sexta'], ['sab', 'Sábado'], ['dom', 'Domingo']];
const ESTADOS = { atendente: ['Com a equipe', '#A85400'], bot: ['No bot', '#2F6B45'], encerrada: ['Encerrada', '#5E5850'] };
const AUTORES = { cliente: 'Cliente', bot: 'Bot', ia: 'IA', equipe: 'Equipe' };

let aba = 'conversas';
let botSel = '';
let timer = null;

/** Chama a função wfast-painel (publicada pelo wfast-app com o prefixo wfast-, por isso não usa chamar() do núcleo). */
async function painel(corpo) {
  const { data, error } = await sb.functions.invoke('wfast-painel', { body: corpo });
  if (error) {
    let msg = 'Não foi possível concluir. Tente de novo.';
    try { const j = await error.context.json(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  return data;
}

const hora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const fone = (w) => { const d = String(w || '').replace(/\D/g, ''); return d.length >= 12 ? `+${d.slice(0, 2)} (${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}` : w; };
const lista = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);
const selo = ([n, c]) => `<span class="selo" style="background:${c}">${esc(n)}</span>`;

export async function mostrar(alvo) {
  clearInterval(timer);
  const caixa = moldar(alvo, {
    titulo: 'wFAST', destaque: '· respostas rápidas no WhatsApp',
    sub: 'Bots de atendimento automático pela API oficial do WhatsApp, com passagem para a equipe.',
    abas: { conversas: 'CONVERSAS', bots: 'BOTS', respostas: 'RESPOSTAS' }, aba,
    aoTrocar: (a) => { aba = a; mostrar(alvo); },
  });
  const [lista, comToken] = await Promise.all([
    sb.from('wfast_bots').select('*').order('nome').then(checar),
    sb.rpc('wfast_com_token').then(checar),
  ]);
  const bots = lista.map((b) => ({ ...b, tem_token: (comToken || []).includes(b.id) }));
  if (botSel && !bots.some((b) => b.id === botSel)) botSel = '';
  await ({ conversas, bots: abaBots, respostas })[aba](caixa, bots, () => mostrar(alvo));
}

function seletorBot(bots, todos, aoMudar) {
  setTimeout(() => {
    const s = document.getElementById('wf-bot');
    if (s) s.onchange = () => { botSel = s.value; aoMudar(); };
  });
  return `<label class="campo" style="max-width:320px">BOT<select id="wf-bot">${todos ? '<option value="">Todos os bots</option>' : ''}${bots.map((b) => `<option value="${b.id}" ${b.id === botSel ? 'selected' : ''}>${esc(b.nome)}${b.ativo ? '' : ' (desligado)'}</option>`).join('')}</select></label>`;
}

const semBots = (caixa, recarregar) => {
  caixa.innerHTML = `<section class="perg moldura"><div class="faixa">COMEÇAR</div><div class="corpo">
    <p class="aviso">Ainda não há nenhum bot. Cadastre o primeiro (por exemplo, o WhatsApp da BK) e depois as respostas.</p>
    <div><button class="btn principal" id="wf-novo">+ NOVO BOT</button></div></div></section>`;
  caixa.querySelector('#wf-novo').onclick = () => editarBot(null, recarregar);
};

// ---------------- conversas ----------------
async function conversas(caixa, bots, recarregar) {
  if (!bots.length) return semBots(caixa, recarregar);
  await membros();
  let q = sb.from('wfast_conversas').select('*').order('ultima_em', { ascending: false }).limit(200);
  if (botSel) q = q.eq('bot_id', botSel);
  const convs = checar(await q);
  convs.sort((a, b) => (b.estado === 'atendente') - (a.estado === 'atendente'));
  const nomeBot = (id) => bots.find((b) => b.id === id)?.nome || '—';
  const esperando = convs.filter((c) => c.estado === 'atendente');
  const desc = (c) => esc(c.nome || fone(c.wa_id));
  caixa.innerHTML = `
  <div class="kpis">
    <div class="perg kpi"><span>ESPERANDO A EQUIPE</span><strong class="${esperando.length ? 'alerta' : ''}">${esperando.length}</strong><small>conversas passadas para atendente</small></div>
    <div class="perg kpi"><span>NÃO LIDAS</span><strong>${convs.reduce((s, c) => s + (c.nao_lidas || 0), 0)}</strong><small>mensagens com a equipe</small></div>
    <div class="perg kpi"><span>NO BOT</span><strong>${convs.filter((c) => c.estado === 'bot').length}</strong><small>atendidas sozinhas</small></div>
    <div class="perg kpi"><span>BOTS LIGADOS</span><strong>${bots.filter((b) => b.ativo).length} / ${bots.length}</strong><small>respondendo agora</small></div>
  </div>
  <section class="perg moldura"><div class="faixa">CONVERSAS <button class="btn" id="wf-atualizar">ATUALIZAR</button></div>
  <div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorBot(bots, true, recarregar)}</div>
    <div class="tabela-caixa"><table><thead><tr><th>SITUAÇÃO</th><th>CONTATO</th><th>BOT</th><th>NÃO LIDAS</th><th>ÚLTIMA</th><th>RESPONSÁVEL</th></tr></thead><tbody>
    ${convs.map((c) => `<tr class="clicavel" data-id="${c.id}" tabindex="0">
      <td>${selo(ESTADOS[c.estado])}</td><td><strong>${desc(c)}</strong><br><small class="sub">${esc(fone(c.wa_id))}</small></td>
      <td>${esc(nomeBot(c.bot_id))}</td><td>${c.nao_lidas ? `<strong class="alerta">${c.nao_lidas}</strong>` : '—'}</td>
      <td>${hora(c.ultima_em)}</td><td>${esc(c.responsavel ? nomeMembro(c.responsavel) : '—')}</td></tr>`).join('')
      || '<tr><td colspan="6" class="vazio">Nenhuma conversa ainda. Elas aparecem aqui quando alguém escreve para o número do bot.</td></tr>'}
    </tbody></table></div>
    <p class="aviso">A lista se atualiza sozinha a cada 20 segundos. A equipe só consegue responder até 24 horas depois da última mensagem do cliente (regra da Meta).</p>
  </div></section>`;
  caixa.querySelector('#wf-atualizar').onclick = recarregar;
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const abrir = () => abrirConversa(convs.find((c) => c.id === Number(tr.dataset.id)), nomeBot, recarregar);
    tr.onclick = abrir; tr.onkeydown = (e) => { if (e.key === 'Enter') abrir(); };
  });
  timer = setInterval(() => {
    if (!caixa.isConnected) return clearInterval(timer);
    if (!document.querySelector('.modal-fundo')) recarregar();
  }, 20000);
}

async function abrirConversa(c, nomeBot, recarregar) {
  const msgs = checar(await sb.from('wfast_mensagens').select('*').eq('conversa_id', c.id).order('criado_em').limit(300));
  if (c.nao_lidas) await sb.from('wfast_conversas').update({ nao_lidas: 0 }).eq('id', c.id);
  const janelaAberta = c.ultima_entrada_em && Date.now() - new Date(c.ultima_entrada_em).getTime() < 24 * 3600000;
  const balao = (m) => {
    const sai = m.direcao === 'saida';
    return `<div style="align-self:${sai ? 'flex-end' : 'flex-start'};max-width:82%;background:${sai ? '#FDEBD3' : 'var(--cartao-3)'};border:1px solid var(--linha);border-radius:10px;padding:8px 12px">
      <div style="white-space:pre-wrap;font-size:14px">${esc(m.texto)}</div>
      <small class="sub">${AUTORES[m.autor]}${m.autor === 'equipe' && m.user_id ? ` · ${esc(nomeMembro(m.user_id))}` : ''} · ${hora(m.criado_em)}${m.status && sai ? ` · ${esc({ sent: 'enviada', delivered: 'entregue', read: 'lida', failed: 'falhou' }[m.status] || m.status)}` : ''}</small></div>`;
  };
  const { form, fechar } = janela({
    titulo: `${c.nome || fone(c.wa_id)} · ${nomeBot(c.bot_id)}`, largura: 720, botao: 'ENVIAR',
    corpo: `
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${selo(ESTADOS[c.estado])}<span class="sub">${esc(fone(c.wa_id))}</span></div>
      <div id="wf-hist" style="display:flex;flex-direction:column;gap:8px;max-height:46vh;overflow-y:auto;padding:4px">${msgs.map(balao).join('') || '<p class="vazio">Sem mensagens.</p>'}</div>
      ${janelaAberta
        ? `<label class="campo">RESPONDER PELO NÚMERO DO BOT<textarea name="texto" rows="3" maxlength="4000" required placeholder="Ao enviar, a conversa fica com a equipe e o bot para de responder."></textarea></label>`
        : '<p class="aviso">A janela de 24 horas da Meta fechou. Dá para responder assim que o cliente mandar uma nova mensagem.</p>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${c.estado !== 'bot' ? '<button type="button" class="btn" data-estado="bot">DEVOLVER AO BOT</button>' : '<button type="button" class="btn" data-estado="atendente">ASSUMIR A CONVERSA</button>'}
        ${c.estado !== 'encerrada' ? '<button type="button" class="btn" data-estado="encerrada">ENCERRAR</button>' : ''}
      </div>`,
    salvar: janelaAberta ? async (fd) => {
      await painel({ acao: 'enviar', conversa_id: c.id, texto: val(fd, 'texto') });
      aviso('Mensagem enviada.');
      return true;
    } : null,
    depois: () => recarregar(),
  });
  const hist = form.querySelector('#wf-hist');
  hist.scrollTop = hist.scrollHeight;
  form.querySelectorAll('[data-estado]').forEach((b) => (b.onclick = async () => {
    const estado = b.dataset.estado;
    const extra = estado === 'atendente' ? { responsavel: (await sb.auth.getUser()).data.user?.id } : {};
    checar(await sb.from('wfast_conversas').update({ estado, nao_lidas: 0, ...extra }).eq('id', c.id));
    aviso({ bot: 'A conversa voltou para o bot.', atendente: 'A conversa está com você.', encerrada: 'Conversa encerrada. Se o cliente escrever de novo, o bot recebe com o menu.' }[estado]);
    fechar();
    recarregar();
  }));
}

// ---------------- bots ----------------
async function abaBots(caixa, bots, recarregar) {
  const [info, clientes] = await Promise.all([
    painel({ acao: 'info' }).catch(() => null),
    sb.from('clientes').select('id, nome, empresa').eq('modulo', 'bk').order('nome').then((r) => r.data || []),
  ]);
  const nomeCliente = (id) => { const c = clientes.find((x) => x.id === id); return c ? c.empresa || c.nome : '—'; };
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">BOTS <button class="btn principal" id="wf-novo" style="min-height:36px">+ NOVO BOT</button></div>
  <div class="corpo"><div class="tabela-caixa"><table><thead><tr><th>BOT</th><th>CLIENTE</th><th>NÚMERO</th><th>CONEXÃO</th><th>IA</th><th>SITUAÇÃO</th><th></th></tr></thead><tbody>
  ${bots.map((b) => `<tr data-id="${b.id}">
    <td><strong>${esc(b.nome)}</strong><br><small class="sub">desde ${dataBR(b.criado_em)}</small></td>
    <td>${esc(nomeCliente(b.cliente_id))}</td><td>${esc(b.telefone || '—')}</td>
    <td>${b.tem_token && b.phone_number_id ? '<span class="ok">Token salvo</span>' : '<span class="alerta">Falta conectar</span>'}</td>
    <td>${b.ia_ativa ? 'Ligada' : '—'}</td>
    <td>${b.ativo ? selo(['Ligado', '#2F6B45']) : selo(['Desligado', '#5E5850'])}</td>
    <td style="white-space:nowrap"><button class="btn" data-editar>EDITAR</button> <button class="btn" data-conexao>CONEXÃO</button> <button class="btn" data-ligar>${b.ativo ? 'DESLIGAR' : 'LIGAR'}</button></td></tr>`).join('')
    || '<tr><td colspan="7" class="vazio">Nenhum bot ainda. Use + NOVO BOT.</td></tr>'}
  </tbody></table></div></div></section>
  <section class="perg moldura"><div class="faixa">WEBHOOK DA META</div><div class="corpo">
    ${info ? `
    <p class="aviso">Em Meta for Developers → seu app → <strong>WhatsApp → Configuração → Webhook</strong>, cole o endereço abaixo, o mesmo token de verificação salvo no Supabase e assine o campo <strong>messages</strong>. Um app pode atender vários números; cada número é um bot aqui.</p>
    <label class="campo">ENDEREÇO DO WEBHOOK<input readonly value="${esc(info.webhook)}" onclick="this.select()"></label>
    <div style="display:flex;gap:14px;flex-wrap:wrap">
      <span>${info.verificacao_pronta ? '<span class="ok">✓</span>' : '<span class="ruim">✗</span>'} Token de verificação (secret <code>WFAST_VERIFY_TOKEN</code>)</span>
      <span>${info.segredo_app_pronto ? '<span class="ok">✓</span>' : '<span class="ruim">✗</span>'} Chave secreta do app (secret <code>META_APP_SECRET</code>)</span>
    </div>` : '<p class="aviso">A função <code>wfast-painel</code> ainda não respondeu. Ela é publicada pelo repositório <code>wfast-app</code>.</p>'}
  </div></section>`;
  caixa.querySelector('#wf-novo').onclick = () => editarBot(null, recarregar, clientes);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const b = bots.find((x) => x.id === tr.dataset.id);
    tr.querySelector('[data-editar]').onclick = () => editarBot(b, recarregar, clientes);
    tr.querySelector('[data-conexao]').onclick = () => conexao(b, recarregar);
    tr.querySelector('[data-ligar]').onclick = async () => {
      if (!b.ativo && !(b.tem_token && b.phone_number_id)) return aviso('Conecte o bot à Meta (CONEXÃO) antes de ligar.', true);
      checar(await sb.from('wfast_bots').update({ ativo: !b.ativo }).eq('id', b.id));
      aviso(b.ativo ? 'Bot desligado: as conversas continuam chegando, mas ele não responde.' : 'Bot ligado.');
      recarregar();
    };
  });
}

function editarBot(b, recarregar, clientes = []) {
  const x = b || {};
  const h = x.horario || { seg: ['08:00', '18:00'], ter: ['08:00', '18:00'], qua: ['08:00', '18:00'], qui: ['08:00', '18:00'], sex: ['08:00', '18:00'] };
  const area = (nome, rot, valor, linhas = 3, max = 1000) => `<label class="campo">${rot}<textarea name="${nome}" rows="${linhas}" maxlength="${max}">${esc(valor || '')}</textarea></label>`;
  janela({
    titulo: b ? `Editar bot · ${b.nome}` : 'Novo bot', largura: 760,
    corpo: `
      <div class="linha">
        <label class="campo" style="flex:2 1 220px">NOME DO BOT<input name="nome" required maxlength="80" value="${esc(x.nome || '')}" placeholder="Ex.: WhatsApp da BK"></label>
        <label class="campo">CLIENTE<select name="cliente_id"><option value="">—</option>${clientes.map((c) => `<option value="${c.id}" ${c.id === x.cliente_id ? 'selected' : ''}>${esc(c.empresa || c.nome)}</option>`).join('')}</select></label>
      </div>
      <div class="linha">
        <label class="campo">NÚMERO (EXIBIÇÃO)<input name="telefone" maxlength="30" value="${esc(x.telefone || '')}" placeholder="(27) 99999-9999"></label>
        <label class="campo">IDENTIFICAÇÃO DO NÚMERO DE TELEFONE<input name="phone_number_id" maxlength="40" inputmode="numeric" value="${esc(x.phone_number_id || '')}"></label>
        <label class="campo">IDENTIFICAÇÃO DA CONTA DO WHATSAPP BUSINESS<input name="waba_id" maxlength="40" inputmode="numeric" value="${esc(x.waba_id || '')}"></label>
      </div>
      <p class="aviso">As identificações ficam em Meta for Developers → seu app → WhatsApp → Configuração da API. O token se salva no botão CONEXÃO.</p>
      <h4 style="margin:6px 0 0;font-family:Montserrat,sans-serif">Textos</h4>
      ${area('boas_vindas', 'BOAS-VINDAS', x.boas_vindas ?? 'Olá! Aqui é o atendimento automático. Como podemos ajudar?')}
      <label class="campo">TÍTULO DO MENU<input name="menu_titulo" maxlength="120" value="${esc(x.menu_titulo ?? 'Responda com o número da opção:')}"></label>
      ${area('nao_entendi', 'QUANDO NÃO ENTENDE', x.nao_entendi ?? 'Não entendemos sua mensagem. Veja as opções abaixo ou digite *atendente* para falar com a equipe.')}
      ${area('fora_horario', 'FORA DO HORÁRIO', x.fora_horario ?? 'Nosso atendimento está fora do horário agora. Deixe sua mensagem que a equipe responde assim que voltar.')}
      ${area('msg_atendente', 'AO PASSAR PARA A EQUIPE', x.msg_atendente ?? 'Certo! Vamos chamar alguém da equipe para continuar com você.', 2)}
      <div class="linha">
        <label class="campo" style="flex:3 1 300px">PALAVRAS QUE CHAMAM A EQUIPE (separadas por vírgula)<input name="palavras_atendente" value="${esc((x.palavras_atendente || ['atendente', 'humano', 'pessoa', 'falar com alguem']).join(', '))}"></label>
        <label class="campo" style="max-width:220px">DEVOLVER AO BOT APÓS (HORAS SEM CONVERSA)<input name="devolver_horas" type="number" min="1" max="168" value="${x.devolver_horas ?? 12}"></label>
      </div>
      <h4 style="margin:6px 0 0;font-family:Montserrat,sans-serif">Horário de atendimento</h4>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px">
        ${DIAS.map(([k, n]) => `<div style="display:flex;gap:6px;align-items:center;font-size:14px">
          <label style="display:flex;gap:6px;align-items:center;min-width:92px"><input type="checkbox" name="dia_${k}" ${h[k] ? 'checked' : ''}>${n}</label>
          <input class="entrada" type="time" name="ini_${k}" value="${h[k]?.[0] || '08:00'}" style="padding:6px" aria-label="${n}: abre">
          <input class="entrada" type="time" name="fim_${k}" value="${h[k]?.[1] || '18:00'}" style="padding:6px" aria-label="${n}: fecha"></div>`).join('')}
      </div>
      <h4 style="margin:6px 0 0;font-family:Montserrat,sans-serif">IA</h4>
      <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" name="ia_ativa" ${x.ia_ativa ? 'checked' : ''}> Responder com IA quando nenhuma resposta pronta servir</label>
      ${area('ia_contexto', 'INFORMAÇÕES DO NEGÓCIO PARA A IA (endereço, serviços, formas de pagamento, regras)', x.ia_contexto, 6, 6000)}
      <p class="aviso">A IA usa o provedor e a chave da BK (Administrativo → IA). Ela não inventa preços e passa para a equipe quando não souber.</p>`,
    salvar: async (fd) => {
      const horario = {};
      for (const [k] of DIAS) if (fd.get(`dia_${k}`)) {
        const ini = fd.get(`ini_${k}`), fim = fd.get(`fim_${k}`);
        if (!(ini < fim)) throw new Error(`Confira o horário de ${DIAS.find((d) => d[0] === k)[1]}: o fim precisa ser depois do início.`);
        horario[k] = [ini, fim];
      }
      const dados = {
        nome: val(fd, 'nome'), cliente_id: val(fd, 'cliente_id') ? Number(val(fd, 'cliente_id')) : null,
        telefone: val(fd, 'telefone'), phone_number_id: val(fd, 'phone_number_id')?.replace(/\D/g, '') || null, waba_id: val(fd, 'waba_id')?.replace(/\D/g, '') || null,
        boas_vindas: val(fd, 'boas_vindas') || '', menu_titulo: val(fd, 'menu_titulo') || '', nao_entendi: val(fd, 'nao_entendi') || '',
        fora_horario: val(fd, 'fora_horario') || '', msg_atendente: val(fd, 'msg_atendente') || '',
        palavras_atendente: lista(fd.get('palavras_atendente')), devolver_horas: Number(fd.get('devolver_horas')) || 12,
        horario, ia_ativa: !!fd.get('ia_ativa'), ia_contexto: val(fd, 'ia_contexto') || '',
      };
      const r = b ? await sb.from('wfast_bots').update(dados).eq('id', b.id) : await sb.from('wfast_bots').insert(dados);
      if (r.error?.code === '23505') throw new Error('Esse número da Meta já está em outro bot.');
      checar(r);
      aviso(b ? 'Bot salvo.' : 'Bot criado. Agora conecte à Meta (CONEXÃO) e cadastre as respostas.');
      return true;
    },
    depois: recarregar,
  });
}

function conexao(b, recarregar) {
  const { form } = janela({
    titulo: `Conexão com a Meta · ${b.nome}`, botao: 'SALVAR TOKEN',
    corpo: `
      <p class="aviso">Use o token permanente de um usuário do sistema (Configurações do negócio → Usuários do sistema → Gerar token, com as permissões <strong>whatsapp_business_messaging</strong> e <strong>whatsapp_business_management</strong>). Ele fica guardado no banco e não volta mais para esta tela.</p>
      <p>${b.tem_token ? '<span class="ok">Já existe um token salvo.</span> Salvar outro substitui o atual.' : '<span class="alerta">Ainda sem token.</span>'}</p>
      <label class="campo">TOKEN DE ACESSO<input name="token" type="password" autocomplete="off" required minlength="20"></label>
      <div><button type="button" class="btn" id="wf-testar" ${b.tem_token ? '' : 'disabled'}>TESTAR CONEXÃO</button></div>
      <div id="wf-teste" class="aviso"></div>`,
    salvar: async (fd) => {
      await painel({ acao: 'salvar_token', bot_id: b.id, token: val(fd, 'token') });
      aviso('Token salvo. Clique em CONEXÃO de novo para testar.');
      return true;
    },
    depois: recarregar,
  });
  form.querySelector('#wf-testar').onclick = async (e) => {
    e.target.disabled = true;
    const saida = form.querySelector('#wf-teste');
    try {
      const t = await painel({ acao: 'testar', bot_id: b.id });
      saida.innerHTML = `<span class="ok">Conectado.</span> ${esc(t.nome || '')} · ${esc(t.numero || '')} · qualidade ${esc(t.qualidade || '—')}`;
    } catch (err) { saida.innerHTML = `<span class="ruim">${esc(err.message)}</span>`; } finally { e.target.disabled = false; }
  };
}

// ---------------- respostas ----------------
async function respostas(caixa, bots, recarregar) {
  if (!bots.length) return semBots(caixa, recarregar);
  if (!botSel) botSel = bots[0].id;
  const bot = bots.find((b) => b.id === botSel);
  const rs = checar(await sb.from('wfast_respostas').select('*').eq('bot_id', botSel).order('ordem').order('id'));
  const menu = rs.filter((r) => r.tipo === 'menu' && r.ativo && r.opcao != null).sort((a, b) => a.opcao - b.opcao);
  caixa.innerHTML = `
  <section class="perg moldura"><div class="faixa">RESPOSTAS <button class="btn principal" id="wf-nova" style="min-height:36px">+ NOVA RESPOSTA</button></div>
  <div class="corpo">
    <div class="linha" style="align-items:flex-end">${seletorBot(bots, false, recarregar)}</div>
    <div class="tabela-caixa"><table><thead><tr><th>TIPO</th><th>Nº</th><th>TÍTULO</th><th>PALAVRAS-CHAVE</th><th>AÇÃO</th><th>SITUAÇÃO</th></tr></thead><tbody>
    ${rs.map((r) => `<tr class="clicavel" data-id="${r.id}" tabindex="0">
      <td>${r.tipo === 'menu' ? 'Menu' : 'Palavra-chave'}</td><td>${r.opcao ?? '—'}</td>
      <td><strong>${esc(r.titulo)}</strong><br><small class="sub">${esc((r.texto || '').slice(0, 90))}${(r.texto || '').length > 90 ? '…' : ''}</small></td>
      <td>${esc((r.gatilhos || []).join(', ') || '—')}</td><td>${r.acao === 'atendente' ? 'Passa para a equipe' : 'Responde'}</td>
      <td>${r.ativo ? selo(['Ativa', '#2F6B45']) : selo(['Pausada', '#5E5850'])}</td></tr>`).join('')
      || '<tr><td colspan="6" class="vazio">Nenhuma resposta neste bot. Comece pelo menu: horários, endereço, serviços e "falar com a equipe".</td></tr>'}
    </tbody></table></div>
  </div></section>
  <section class="perg moldura"><div class="faixa">PRÉVIA DA PRIMEIRA MENSAGEM</div><div class="corpo">
    <div style="max-width:420px;background:#FDEBD3;border:1px solid var(--linha);border-radius:10px;padding:10px 14px;white-space:pre-wrap;font-size:14px">${esc([bot.boas_vindas, menu.length ? `${bot.menu_titulo}\n${menu.map((r) => `*${r.opcao}* · ${r.titulo}`).join('\n')}` : ''].filter(Boolean).join('\n\n'))}</div>
    <p class="aviso">Fora do horário, o aviso de horário vem antes. No WhatsApp, o texto entre asteriscos aparece em negrito.</p>
  </div></section>`;
  caixa.querySelector('#wf-nova').onclick = () => editarResposta(null, bot, rs, recarregar);
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const abrir = () => editarResposta(rs.find((r) => r.id === Number(tr.dataset.id)), bot, rs, recarregar);
    tr.onclick = abrir; tr.onkeydown = (e) => { if (e.key === 'Enter') abrir(); };
  });
}

function editarResposta(r, bot, rs, recarregar) {
  const x = r || { tipo: 'menu', acao: 'responder', ativo: true, opcao: Math.max(0, ...rs.filter((y) => y.tipo === 'menu').map((y) => y.opcao || 0)) + 1, ordem: rs.length + 1 };
  const { form } = janela({
    titulo: r ? `Editar resposta · ${bot.nome}` : `Nova resposta · ${bot.nome}`, largura: 640,
    corpo: `
      <div class="linha">
        <label class="campo">TIPO<select name="tipo"><option value="menu" ${x.tipo === 'menu' ? 'selected' : ''}>Opção do menu</option><option value="palavra" ${x.tipo === 'palavra' ? 'selected' : ''}>Só palavra-chave</option></select></label>
        <label class="campo" style="max-width:120px" id="wf-opcao">Nº NO MENU<input name="opcao" type="number" min="1" max="99" value="${x.opcao ?? ''}"></label>
        <label class="campo" style="max-width:120px">ORDEM<input name="ordem" type="number" value="${x.ordem ?? 0}"></label>
      </div>
      <label class="campo">TÍTULO (aparece no menu)<input name="titulo" required maxlength="60" value="${esc(x.titulo || '')}" placeholder="Ex.: Horários e endereço"></label>
      <label class="campo">PALAVRAS-CHAVE (separadas por vírgula)<input name="gatilhos" value="${esc((x.gatilhos || []).join(', '))}" placeholder="horario, que horas, aberto"></label>
      <label class="campo">AÇÃO<select name="acao"><option value="responder" ${x.acao === 'responder' ? 'selected' : ''}>Responder com o texto</option><option value="atendente" ${x.acao === 'atendente' ? 'selected' : ''}>Responder e passar para a equipe</option></select></label>
      <label class="campo">TEXTO DA RESPOSTA<textarea name="texto" rows="5" maxlength="4000">${esc(x.texto || '')}</textarea></label>
      <label style="display:flex;gap:8px;align-items:center;font-size:14px"><input type="checkbox" name="ativo" ${x.ativo ? 'checked' : ''}> Resposta ativa</label>
      <p class="aviso">Palavras-chave valem sem acento e sem maiúsculas: "endereço" também pega "endereco" e "ENDEREÇO". Com a ação de passar para a equipe e o texto vazio, o bot usa a mensagem padrão de atendente.</p>
      ${r ? '<div><button type="button" class="btn perigo" id="wf-excluir">EXCLUIR RESPOSTA</button></div>' : ''}`,
    salvar: async (fd) => {
      const tipo = fd.get('tipo');
      const dados = {
        bot_id: bot.id, tipo, opcao: tipo === 'menu' ? Number(fd.get('opcao')) || null : null, ordem: Number(fd.get('ordem')) || 0,
        titulo: val(fd, 'titulo'), gatilhos: lista(fd.get('gatilhos')), acao: fd.get('acao'), texto: val(fd, 'texto') || '', ativo: !!fd.get('ativo'),
      };
      if (tipo === 'menu' && !dados.opcao) throw new Error('Informe o número da opção no menu.');
      if (tipo === 'palavra' && !dados.gatilhos.length) throw new Error('Informe ao menos uma palavra-chave.');
      if (dados.acao === 'responder' && !dados.texto) throw new Error('Escreva o texto da resposta.');
      const q = r ? await sb.from('wfast_respostas').update(dados).eq('id', r.id) : await sb.from('wfast_respostas').insert(dados);
      if (q.error?.code === '23505') throw new Error(`Já existe a opção ${dados.opcao} no menu deste bot.`);
      checar(q);
      aviso('Resposta salva.');
      return true;
    },
    depois: recarregar,
  });
  const tipoSel = form.querySelector('[name=tipo]');
  const mostrarOpcao = () => { form.querySelector('#wf-opcao').style.display = tipoSel.value === 'menu' ? '' : 'none'; };
  tipoSel.onchange = mostrarOpcao; mostrarOpcao();
  form.querySelector('#wf-excluir')?.addEventListener('click', async () => {
    if (!confirm('Excluir esta resposta?')) return;
    checar(await sb.from('wfast_respostas').delete().eq('id', r.id));
    aviso('Resposta excluída.');
    form.closest('.modal-fundo').remove();
    recarregar();
  });
}
