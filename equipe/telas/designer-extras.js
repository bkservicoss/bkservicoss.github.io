// Extras dos Designers da BK (GrapesJS): cores de fundo e de texto, cor do trecho grifado
// e o botão de rede social com acervo de ícones. Igual nos Construtores da BK, da Storyworks e no editor do WebBuilder.
import { ICONES_REDES } from './icones-redes.js';

export const PALETA = [
  ['#E47800', 'Laranja BK'], ['#A85400', 'Laranja profundo'], ['#F0A83C', 'Âmbar'], ['#B09060', 'Dourado'],
  ['#D99000', 'Ouro'], ['#20170F', 'Ébano'], ['#1A1A1A', 'Grafite'], ['#000000', 'Preto'],
  ['#F5F1EB', 'Areia'], ['#FFFFFF', 'Branco'], ['#25D366', 'Verde WhatsApp'], ['#1877F2', 'Azul'],
  ['#5865F2', 'Azul Discord'], ['#E4405F', 'Rosa'], ['#FF0000', 'Vermelho'], ['#7A7A7A', 'Cinza'],
];

export const svgRede = (r) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${r.d}"/></svg>`;
export const rede = (id) => ICONES_REDES.find((r) => r.id === id) || ICONES_REDES[0];

/** HTML do botão social (modelo "FALE AGORA por WhatsApp"). */
export function botaoSocialHTML(id = 'whatsapp', linha1 = 'Fale agora', linha2) {
  const r = rede(id);
  const zap = r.id === 'whatsapp' ? ' data-zap data-whatsapp="Olá! Vim pelo site."' : ''; // data-zap: sites da BK; data-whatsapp: sites do WebBuilder
  return `<a class="bk-social" data-rede="${r.id}"${zap} href="${r.href}" style="background-color:${r.cor};color:#FFFFFF">`
    + `<span class="bk-social-ico" style="color:${r.cor}">${svgRede(r)}</span>`
    + `<span class="bk-social-txt"><b>${linha1}</b><small>${linha2 || `por ${r.nome}`}</small></span></a>`;
}


/** Pinta o trecho grifado: embrulha numa <span style="…"> (ou tira a cor, se cor for nula). */
function pintarTrecho(doc, trecho, prop, cor) {
  const sel = doc.getSelection();
  if (!cor) {
    // tira a cor das <span> pintadas que o trecho toca
    const raiz = trecho.commonAncestorContainer.nodeType === 1 ? trecho.commonAncestorContainer : trecho.commonAncestorContainer.parentNode;
    const alvos = [...raiz.querySelectorAll('span'), raiz].filter((sp) => sp.tagName === 'SPAN' && sp.style?.[prop] && trecho.intersectsNode(sp));
    alvos.forEach((sp) => { sp.style[prop] = ''; if (!sp.getAttribute('style')?.trim()) { sp.replaceWith(...sp.childNodes); } });
    return;
  }
  const sp = doc.createElement('span');
  sp.style[prop] = cor;
  sp.appendChild(trecho.extractContents());
  trecho.insertNode(sp);
  sel.removeAllRanges();
  const r = doc.createRange(); r.selectNodeContents(sp); sel.addRange(r);
}

let painelAberto = null;
function fecharPainel() { painelAberto?.remove(); painelAberto = null; }

/** Painel flutuante (no documento do painel, fora do canvas) ancorado num elemento. */
function abrirPainel(ancora, montar) {
  fecharPainel();
  const p = document.createElement('div');
  p.className = 'bk-pop';
  p.addEventListener('mousedown', (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); }); // não perde o trecho grifado
  montar(p);
  document.body.appendChild(p);
  const r = (ancora?.getBoundingClientRect?.() || { left: innerWidth / 2, bottom: 120 });
  const w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
  p.style.top = `${r.bottom + h + 12 > innerHeight ? Math.max(8, r.top - h - 8) : r.bottom + 6}px`;
  painelAberto = p;
  setTimeout(() => {
    const fora = (e) => { if (!p.contains(e.target)) { fecharPainel(); document.removeEventListener('mousedown', fora, true); } };
    document.addEventListener('mousedown', fora, true);
  });
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { fecharPainel(); document.removeEventListener('keydown', esc); } });
  return p;
}

function grupoCores(titulo, aplicar) {
  const g = document.createElement('div');
  g.className = 'bk-pop-grupo';
  g.innerHTML = `<p>${titulo}</p><div class="bk-pop-cores">${PALETA.map(([c, n]) => `<button type="button" data-cor="${c}" title="${n}" style="background:${c}"></button>`).join('')}</div>
    <div class="bk-pop-linha"><label>Outra cor <input type="color" value="#25D366"></label><button type="button" data-limpar>Sem cor</button></div>`;
  g.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.cor) aplicar(b.dataset.cor); else if ('limpar' in b.dataset) aplicar(null);
  });
  g.querySelector('input[type=color]').addEventListener('change', (e) => aplicar(e.target.value));
  return g;
}

const BASE = [
  { label: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 19V5M5 12l7-7 7 7"/></svg>', command: 'core:component-exit', attributes: { title: 'Selecionar a caixa de fora' } },
  { label: '⠿', command: 'tlb-move', attributes: { title: 'Arrastar para outro lugar' } },
  { label: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>', command: 'tlb-clone', attributes: { title: 'Duplicar' } },
  { label: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>', command: 'tlb-delete', attributes: { title: 'Remover' } },
];
const BOTAO_CORES = { label: '🎨', command: 'bk:cores', attributes: { title: 'Cores: fundo e texto' } };

/** Plugin do GrapesJS. Use: plugins: [(ed) => extrasBK(ed, { aviso, marcarSujo })] */
export function extrasBK(ed, { aviso = () => {}, marcarSujo = () => {} } = {}) {
  const socialDe = (c) => { let x = c; while (x) { if (x.get('type') === 'bk-social') return x; x = x.parent(); } return null; };

  // ---------- cores de fundo e de texto da caixa selecionada ----------
  ed.Commands.add('bk:cores', { run(e) {
    const c = e.getSelected(); if (!c) return;
    const el = e.Canvas.getDocument().querySelector(`[data-gjs-highlightable][id="${c.getId()}"]`) || c.getEl();
    const ancora = document.querySelector('.gjs-toolbar') || el;
    const social = socialDe(c);
    const alvo = social || c;
    const ehBotao = alvo.getClasses().some((k) => ['btn', 'bk-social'].includes(k)) || alvo.get('tagName') === 'button';
    abrirPainel(ancora, (p) => {
      p.innerHTML = `<div class="bk-pop-cab">Cores · ${alvo.getName()}</div>`;
      p.appendChild(grupoCores(ehBotao ? 'Fundo do botão' : 'Fundo', (cor) => {
        if (cor) {
          alvo.addStyle({ 'background-color': cor, ...(ehBotao && !social ? { 'border-color': cor } : {}) });
          if (social) social.find('.bk-social-ico').forEach((i) => i.addStyle({ color: cor }));
        } else { alvo.removeStyle('background-color'); alvo.removeStyle('border-color'); }
        marcarSujo(true);
      }));
      p.appendChild(grupoCores(ehBotao ? 'Texto do botão (inteiro)' : 'Texto (inteiro)', (cor) => {
        if (cor) alvo.addStyle({ color: cor }); else alvo.removeStyle('color');
        marcarSujo(true);
      }));
      const dica = document.createElement('p');
      dica.className = 'bk-pop-dica';
      dica.textContent = 'Para colorir só uma palavra: clique duas vezes no texto, grife a palavra e use o botão A colorido da barra de texto.';
      p.appendChild(dica);
    });
  } });

  // botão 🎨 em toda caixa selecionada
  ed.on('component:selected', (c) => {
    if (c.get('type') === 'wrapper') return;
    const tb = c.get('toolbar') || [];
    if (!tb.some((t) => t.command === 'bk:cores')) c.set('toolbar', [BOTAO_CORES, ...tb]);
  });

  // se a edição de texto já fechou (clique fora do canvas), grava o HTML pintado no componente
  const sincronizar = (texto) => setTimeout(() => {
    const el = texto?.getEl?.();
    if (el && ed.getEditing?.() !== texto) texto.components(el.innerHTML);
  }, 0);

  // ---------- cor só do trecho grifado (barra de texto) ----------
  // (a barra de texto só existe depois que o editor carrega: as ações entram no 'load')
  const acoesTexto = () => {
  if (ed.__bkAcoesTexto) return; ed.__bkAcoesTexto = true;
  ed.RichTextEditor.add('bk-cor-texto', {
    icon: '<span style="font:800 14px Inter,sans-serif;padding:0 2px;border-bottom:3px solid #E47800">A</span>',
    attributes: { title: 'Cor do trecho grifado' },
    result(rte, action) {
      const doc = ed.Canvas.getDocument();
      const sel = doc.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return aviso('Grife (selecione) a palavra que vai mudar de cor e clique de novo no A.', true);
      const trecho = sel.getRangeAt(0).cloneRange();
      const texto = ed.getEditing?.() || ed.getSelected();
      abrirPainel(action.btn, (p) => {
        p.innerHTML = '<div class="bk-pop-cab">Cor do trecho grifado</div>';
        p.appendChild(grupoCores('Escolha a cor', (cor) => {
          pintarTrecho(doc, trecho, 'color', cor);
          sincronizar(texto);
          marcarSujo(true);
          fecharPainel();
        }));
      });
    },
  });
  ed.RichTextEditor.add('bk-fundo-texto', {
    icon: '<span style="font:800 13px Inter,sans-serif;padding:1px 4px;border-radius:3px;background:#F0A83C;color:#1A1A1A">A</span>',
    attributes: { title: 'Marca-texto (fundo do trecho grifado)' },
    result(rte, action) {
      const doc = ed.Canvas.getDocument();
      const sel = doc.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return aviso('Grife (selecione) o trecho e clique de novo.', true);
      const trecho = sel.getRangeAt(0).cloneRange();
      const texto = ed.getEditing?.() || ed.getSelected();
      abrirPainel(action.btn, (p) => {
        p.innerHTML = '<div class="bk-pop-cab">Fundo do trecho grifado</div>';
        p.appendChild(grupoCores('Escolha a cor', (cor) => {
          pintarTrecho(doc, trecho, 'backgroundColor', cor);
          sincronizar(texto);
          marcarSujo(true);
          fecharPainel();
        }));
      });
    },
  });

  };
  ed.on('load', acoesTexto);
  ed.on('rte:enable', acoesTexto);

  // ---------- botão de rede social ----------
  ed.Commands.add('bk:rede', { run(e) {
    const s = socialDe(e.getSelected()); if (!s) return aviso('Selecione um botão de rede social.', true);
    const ancora = document.querySelector('.gjs-toolbar');
    abrirPainel(ancora, (p) => {
      p.classList.add('bk-pop-largo');
      p.innerHTML = `<div class="bk-pop-cab">Acervo de redes sociais</div><div class="bk-pop-redes">${ICONES_REDES.map((r) => `<button type="button" data-rede="${r.id}" title="${r.nome}"><span style="color:${r.cor}">${svgRede(r)}</span>${r.nome}</button>`).join('')}</div>
        <p class="bk-pop-dica">Troca o ícone, a cor e o "por …". Depois ajuste o link em Atributos (ou pela engrenagem) e os textos com clique duplo.</p>`;
      p.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-rede]'); if (!b) return;
        const r = rede(b.dataset.rede);
        const antiga = rede(s.getAttributes()['data-rede']);
        const ico = s.find('.bk-social-ico')[0];
        if (ico) { ico.components(svgRede(r)); ico.addStyle({ color: r.cor }); }
        const at = s.getAttributes();
        const linkPadrao = !at.href || at.href === antiga.href || ICONES_REDES.some((x) => x.href === at.href);
        s.addAttributes({ 'data-rede': r.id, ...(linkPadrao ? { href: r.href } : {}) });
        if (r.id === 'whatsapp') s.addAttributes({ 'data-zap': '', 'data-whatsapp': 'Olá! Vim pelo site.' }); else s.removeAttributes(['data-zap', 'data-whatsapp']);
        s.addStyle({ 'background-color': r.cor });
        const small = s.find('.bk-social-txt small')[0];
        if (small && /^\s*por\s/i.test(small.getEl()?.textContent || '')) small.components(`por ${r.nome}`);
        marcarSujo(true);
        fecharPainel();
        e.select(s);
        aviso(`Botão trocado para ${r.nome}. Confira o link em Atributos.`);
      });
    });
  } });

  ed.DomComponents.addType('bk-social', {
    isComponent: (el) => (el && el.tagName === 'A' && el.classList?.contains('bk-social') ? { type: 'bk-social' } : false),
    model: {
      defaults: {
        tagName: 'a', name: 'Botão de rede social', droppable: false,
        traits: [
          { type: 'text', name: 'href', label: 'Link' },
          { type: 'select', name: 'target', label: 'Abrir em', options: [{ id: '', name: 'Mesma aba' }, { id: '_blank', name: 'Nova aba' }] },
          { type: 'button', name: 'bk-rede', label: 'Rede', text: 'Trocar rede social', full: true, command: 'bk:rede' },
        ],
      },
      init() {
        this.set('toolbar', [BOTAO_CORES, { label: '<b style="font:700 11px Inter,sans-serif">Rede</b>', command: 'bk:rede', attributes: { title: 'Trocar a rede social (acervo de ícones)' } }, ...BASE]);
      },
    },
  });
  // partes do botão social não saem dele por arrasto
  ed.on('component:add', (c) => { if (c.parent() && socialDe(c.parent()) && c.get('type') !== 'bk-social') c.set({ draggable: false, removable: false, copyable: false }); });

  ed.Blocks.add('botao-social', {
    label: 'Botão de rede social', category: 'Básicos',
    media: '<svg viewBox="0 0 24 24" width="32" height="32" fill="#25D366"><path d="' + rede('whatsapp').d + '"/></svg>',
    content: botaoSocialHTML('whatsapp'),
  });
}
