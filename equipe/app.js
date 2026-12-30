// Roteador e moldura do app (cabeçalho, menu e rodapé).
import { configurado, sb, estado, pode, esc, carregarPerfil, carregarUI, texto, caminhosVisiveis, AREAS, MODULOS, chamar } from './nucleo.js';
import * as login from './telas/login.js';
import * as inicio from './telas/inicio.js';
import * as vendas from './telas/vendas.js';
import * as clientes from './telas/clientes.js';
import * as comunicacao from './telas/comunicacao.js';
import * as modulos from './telas/modulos.js';
import * as financeiro from './telas/financeiro.js';
import * as administrativo from './telas/administrativo.js';
import * as designer from './telas/designer.js';
import * as wfast from './telas/wfast.js';
import * as empresa from './telas/empresa.js';
import * as concorrencia from './telas/concorrencia.js';

const TELAS = { inicio, empresa, vendas, clientes, financeiro, comunicacao, concorrencia, modulos, wfast, administrativo, designer };
const raiz = document.getElementById('raiz');

function moldura(rota) {
  const p = estado.perfil;
  const menu = caminhosVisiveis().filter((c) => AREAS[c.destino])
    .map((c) => `<a href="#/${c.destino}" class="${c.destino === rota ? 'ativo' : ''}" ${c.destino === rota ? 'aria-current="page"' : ''}>${esc(c.titulo)}</a>`).join('');
  raiz.innerHTML = `
  <div class="app">
    <header class="topo">
      <a href="#/inicio" class="marca"><img src="img/simbolo.png" alt="">BK Serviços &amp; Sistemas</a>
      <nav class="nav" aria-label="Áreas">${menu}</nav>
      <div class="usuario"><span>${esc(p.nome)} · <strong>${esc((p.equipes || []).map((e) => MODULOS[e.modulo]?.curto).join(', '))}</strong></span><a href="#/sair">Sair</a></div>
    </header>
    <main class="conteudo" id="tela"></main>
    <footer class="rodape"><span>${esc(texto('rodape', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas'))}</span><span>Área da Empresa de IA</span></footer>
  </div>`;
  return document.getElementById('tela');
}

async function navegar() {
  const rota = (location.hash.replace(/^#\/?/, '') || 'inicio').split('?')[0];
  if (rota === 'sair') {
    await sb.auth.signOut();
    estado.perfil = null;
    location.hash = '#/login';
    return;
  }
  if (!estado.perfil) await carregarPerfil();
  if (!estado.perfil) {
    await carregarUI();
    return login.mostrar(raiz, rota === 'instalar' ? 'instalar' : 'login', iniciarSessao);
  }
  if (!estado.caminhos.length) await carregarUI();
  const destino = TELAS[rota] ? rota : 'inicio';
  if (destino !== 'inicio' && !pode(destino)) {
    location.hash = '#/inicio';
    return;
  }
  const alvo = moldura(destino);
  document.title = `Área da Empresa de IA · ${destino === 'inicio' ? 'Início' : AREAS[destino]}`;
  try {
    await TELAS[destino].mostrar(alvo, { recarregarUI: async () => { await carregarUI(); navegar(); } });
  } catch (e) {
    console.error(e);
    alvo.innerHTML = `<div class="perg"><div class="vazio">Algo deu errado ao abrir esta área. Recarregue a página.</div></div>`;
  }
  alvo.focus?.();
}

async function iniciarSessao() {
  await carregarPerfil();
  if (!estado.perfil) {
    await sb.auth.signOut();
    throw new Error('Seu acesso não está liberado. Fale com a administração.');
  }
  chamar('admin', { acao: 'registrar_acesso' }).catch(() => {});
  await carregarUI();
  location.hash = '#/inicio';
  navegar();
}

if (!configurado) {
  raiz.innerHTML = `<div class="login"><main><img src="img/logo.png" alt="BK Serviços & Sistemas" style="width:260px;height:auto"><h1 style="font-size:22px;text-align:center">Área da Empresa de IA em preparação</h1><p style="margin:0;text-align:center;color:#5E5850">O banco de dados da Área da Empresa de IA ainda não foi ligado. Assim que estiver pronto, o acesso abre aqui.</p><a href="../">← Voltar ao site</a></main></div>`;
} else {
  sb.auth.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_OUT') { estado.perfil = null; estado.caminhos = []; estado.membros = null; }
  });
  window.addEventListener('hashchange', navegar);
  navegar();
}
