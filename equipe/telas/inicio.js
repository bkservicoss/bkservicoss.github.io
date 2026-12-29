// Início principal: botões (caminhos) definidos no Designer, filtrados pelo nível do usuário.
import { esc, texto, caminhosVisiveis, ACESSO } from '../nucleo.js';
import { escudo } from '../icones.js';

export function cartao(c, comoLink = true) {
  const externo = !ACESSO[c.destino];
  const href = externo ? (/^https:\/\//i.test(c.destino) ? c.destino : '#/inicio') : `#/${c.destino}`;
  const corpo = `${escudo(c.icone, c.cor)}<h2>${esc(String(c.titulo).toUpperCase())}</h2><p>${esc(c.descricao || '')}</p>`;
  if (!comoLink) return `<div class="escudo-card">${corpo}</div>`;
  return `<a class="escudo-card" href="${esc(href)}" ${externo ? 'target="_blank" rel="noopener"' : ''}>${corpo}</a>`;
}

export function mostrar(alvo) {
  const caminhos = caminhosVisiveis();
  alvo.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:6px;padding-top:8px">
      <h1 style="font-size:34px;color:#1A1A1A">${esc(texto('inicio_titulo', 'ÁREA DA EMPRESA DE IA'))}</h1>
      <p style="margin:0;font-size:17px;color:#5E5850">${esc(texto('inicio_subtitulo', 'Escolha uma área para começar.'))}</p>
    </div>
    ${caminhos.length ? `<div class="escudos">${caminhos.map((c) => cartao(c)).join('')}</div>`
      : '<div class="perg"><div class="vazio">Nenhuma área liberada para o seu nível. Fale com a administração.</div></div>'}`;
}
