// Limpa o HTML e o CSS feitos no Construtor de Sites antes de entrarem na página pública.
// Mesmo vindo só de administradores, nada executável passa: sem <script>, sem on*="", sem javascript:.

const PROIBIDAS = 'script,noscript,object,embed,applet,base,meta,link,frameset,frame,template,portal';
const IFRAMES_OK = /^https:\/\/(www\.youtube(-nocookie)?\.com\/embed\/|player\.vimeo\.com\/video\/|www\.google\.com\/maps\/embed|open\.spotify\.com\/embed\/)/i;
const URL_PERIGOSA = /^\s*(javascript|vbscript|data:text\/html)/i;

export function limparHTML(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html || '');
  tpl.content.querySelectorAll(PROIBIDAS).forEach((el) => el.remove());
  tpl.content.querySelectorAll('iframe').forEach((el) => {
    if (!IFRAMES_OK.test(el.getAttribute('src') || '')) el.remove();
    else { el.setAttribute('loading', 'lazy'); el.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin'); }
  });
  tpl.content.querySelectorAll('*').forEach((el) => {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith('on') || n === 'srcdoc' || n === 'formaction') el.removeAttribute(a.name);
      else if (['href', 'src', 'action', 'xlink:href', 'poster'].includes(n) && URL_PERIGOSA.test(a.value)) el.removeAttribute(a.name);
      else if (n === 'style' && /expression\s*\(|javascript:|url\(\s*['"]?\s*javascript/i.test(a.value)) el.removeAttribute(a.name);
    }
    if (el.tagName === 'A' && el.getAttribute('target') === '_blank') el.setAttribute('rel', 'noopener');
  });
  return tpl.innerHTML;
}

export function limparCSS(css) {
  return String(css || '')
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/behavior\s*:/gi, '');
}
