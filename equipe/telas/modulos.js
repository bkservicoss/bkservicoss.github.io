// Módulos: um cartão para cada módulo da BK (Storyworks, WebBuilder, iLerta e a própria BK) com indicadores,
// atalhos para o painel de cada um e os avisos fixados do mural.
import { sb, esc, reais, estado, MODULOS, NIVEIS, seloModulo, modulosDe } from '../nucleo.js';
import { checar } from './comum.js';

const PAINEIS = {
  bk: { painel: '#/inicio', site: 'https://bkservicoss.github.io/', texto: 'Comunicação, audiovisual, eventos e sistemas sob medida.' },
  storyworks: { painel: 'https://bkstoryworks.com.br/mesa/', site: 'https://bkstoryworks.com.br/', texto: 'Roteiros audiovisuais, textos sob encomenda e lore de Roleplay. Mesa de Escrita com Redator e Referências.' },
  webbuilder: { painel: 'https://bkservicoss.github.io/bkwebbuilder-site/painel/', site: 'https://bkservicoss.github.io/bkwebbuilder-site/', texto: 'Construtor de sites para empresas e pequenos comércios, com modelos e cobranças.' },
  ilerta: { painel: null, site: null, texto: 'Alertas programados de lojas locais para clientes por perto. Área em migração para o banco integrado.' },
};


export async function mostrar(alvo) {
  const [resumo, avisos] = await Promise.all([
    sb.rpc('resumo_modulos').then(checar),
    sb.from('avisos').select('*').in('modulo', modulosDe('modulos')).eq('fixado', true).order('criado_em', { ascending: false }).limit(10).then(checar),
  ]);
  const nivelEm = (m) => (estado.perfil.equipes || []).find((e) => e.modulo === m)?.nivel;
  const ordem = ['storyworks', 'webbuilder', 'ilerta', 'bk'];
  const lista = ordem.map((m) => resumo.find((r) => r.modulo === m)).filter(Boolean);
  alvo.innerHTML = `
  <div><h1 class="titulo-pagina">Módulos <span>· BK Serviços &amp; Sistemas</span></h1><p class="sub">Cada módulo com os números do dia e o caminho para o painel dele.</p></div>
  ${avisos.length ? `<section class="perg moldura"><div class="faixa">AVISOS FIXADOS</div><div class="corpo">${avisos.map((a) => `<div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap">${seloModulo(a.modulo)}<strong>${esc(a.titulo)}</strong><span class="sub">${esc(a.texto || '')}</span></div>`).join('')}</div></section>` : ''}
  <div class="modulos-grade">${lista.map((r) => {
    const p = PAINEIS[r.modulo], m = MODULOS[r.modulo], nv = nivelEm(r.modulo);
    return `<article class="perg moldura modulo-cartao" style="border-top:5px solid ${m.cor}">
      <div class="corpo">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="font-size:20px">${esc(m.nome)}</h2>${nv ? `<span class="selo" style="background:var(--grafite)">${esc(NIVEIS[nv] || nv)}</span>` : ''}</div>
        <p class="aviso">${esc(p.texto)}</p>
        <div class="modulo-numeros">
          <div><strong>${r.clientes}</strong><small>clientes</small></div>
          <div><strong>${r.oportunidades_abertas}</strong><small>oportunidades · ${reais(r.pipeline)}</small></div>
          <div><strong>${r.propostas_abertas}</strong><small>propostas abertas</small></div>
          <div><strong class="${r.pedidos_novos ? 'alerta' : ''}">${r.pedidos_novos}</strong><small>pedidos novos do site</small></div>
          <div><strong class="ok">${reais(r.a_receber)}</strong><small>a receber</small></div>
          <div><strong class="ruim">${reais(r.a_pagar)}</strong><small>a pagar</small></div>
          <div><strong class="${r.tarefas_atrasadas ? 'ruim' : ''}">${r.tarefas_atrasadas}</strong><small>tarefas atrasadas</small></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">
          ${p.painel ? `<a class="btn principal" href="${p.painel}" ${p.painel.startsWith('http') ? 'target="_blank" rel="noopener"' : ''} style="display:inline-flex;align-items:center;text-decoration:none">${r.modulo === 'bk' ? 'IR PARA O INÍCIO' : 'ABRIR O PAINEL'}</a>` : '<span class="selo" style="background:#5E5850">Em migração</span>'}
          ${p.site ? `<a class="btn" href="${p.site}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;text-decoration:none">VER O SITE</a>` : ''}
          <a class="btn" href="#/vendas" style="display:inline-flex;align-items:center;text-decoration:none">VENDAS</a>
        </div>
      </div></article>`;
  }).join('') || '<p class="vazio">Você ainda não participa de nenhum módulo.</p>'}</div>
  <p class="aviso">Os números somam o CRM da Área da Equipe e os cadastros feitos nos painéis de cada módulo. O mesmo login e senha valem nos painéis das equipes de que você participa.</p>`;
}
