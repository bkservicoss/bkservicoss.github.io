// Ícones dos botões do início e do Designer: um quadrado arredondado na cor escolhida, com o desenho em branco.
// As chaves ficam iguais às da Mesa da BK Storyworks onde o desenho serve (pena, livro, moeda, chave, pincel...), porque são gravadas no banco.
export const ICONES = {
  escudo: '<path d="M20 12 L28 15 V22 Q28 29 20 33 Q12 29 12 22 V15 Z" stroke-linejoin="round"/>',
  pena: '<path d="M27 12 C21 15 16 22 14 31 L13 35 L16 32 C19 27 24 20 28 13 Z" stroke-linejoin="round"/><path d="M13 35 L11 38"/>',
  livro: '<path d="M11 15 Q16 13 20 16 Q24 13 29 15 V31 Q24 29 20 32 Q16 29 11 31 Z M20 16 V32" stroke-linejoin="round"/>',
  moeda: '<circle cx="20" cy="23" r="8"/><path d="M20 18 V28 M23 20 Q20 18 18 20 Q17 22.5 20 23 Q23 23.5 22 26 Q20 28 17 26"/>',
  chave: '<circle cx="15" cy="18" r="4.5"/><path d="M18 21 L28 31 M24 27 L27 24 M26 29 L28.5 26.5" stroke-linecap="round"/>',
  pincel: '<path d="M27 12 L18 24" stroke-width="2.4" stroke-linecap="round"/><path d="M18 24 Q13 25 13 31 Q18 32 20 27 Z" stroke-linejoin="round"/>',
  raio: '<path d="M22 11 L13 25 H20 L18 35 L27 21 H20 Z" stroke-linejoin="round"/>',
  grafico: '<path d="M11 33 H29 M14 33 V25 M20 33 V18 M26 33 V22" stroke-linecap="round"/>',
  mapa: '<path d="M11 15 L17 13 L23 15 L29 13 V31 L23 33 L17 31 L11 33 Z M17 13 V31 M23 15 V33" stroke-linejoin="round"/>',
  documento: '<path d="M14 12 H23 L27 16 V34 H14 Z M23 12 V16 H27" stroke-linejoin="round"/><path d="M17 21 H24 M17 25 H24 M17 29 H22"/>',
  predio: '<path d="M13 34 V14 H23 V34 M23 20 H28 V34 M11 34 H30 M16 18 H20 M16 22 H20 M16 26 H20" stroke-linejoin="round"/>',
  camera: '<rect x="11" y="17" width="13" height="11" rx="2"/><path d="M24 21 L30 18 V27 L24 24 Z" stroke-linejoin="round"/>',
  estrela: '<path d="M20 12 L22.5 20 L30 20.5 L24 25 L26 32.5 L20 28 L14 32.5 L16 25 L10 20.5 L17.5 20 Z" stroke-linejoin="round"/>',
  olho: '<path d="M10 23 Q20 13 30 23 Q20 33 10 23 Z"/><circle cx="20" cy="23" r="3.5"/>',
  calendario: '<rect x="11" y="15" width="18" height="17" rx="2"/><path d="M11 20 H29 M15 12 V17 M25 12 V17"/>',
  robo: '<rect x="12" y="17" width="16" height="13" rx="3"/><path d="M20 17 V13 M17 35 V30 M23 35 V30 M9 23 H12 M28 23 H31" stroke-linecap="round"/><circle cx="20" cy="12" r="1.4"/><circle cx="16.5" cy="22.5" r="1.6"/><circle cx="23.5" cy="22.5" r="1.6"/><path d="M17 26.5 H23" stroke-linecap="round"/>',
  usuario: '<circle cx="20" cy="18" r="5"/><path d="M11 33 Q11 25 20 25 Q29 25 29 33" stroke-linecap="round"/>',
};

export const CORES = ['#E47800', '#A85400', '#1A1A1A', '#2F6B45', '#23415E', '#5E5850', '#8A5A00', '#B09060'];

export function escudo(icone = 'escudo', cor = '#E47800', largura = 72) {
  const emblema = ICONES[icone] || ICONES.escudo;
  const fundo = /^#[0-9a-f]{6}$/i.test(cor) ? cor : '#E47800';
  return `<svg width="${largura}" height="${largura}" viewBox="0 3 40 40" aria-hidden="true">` +
    `<rect x="2" y="5" width="36" height="36" rx="9" fill="${fundo}"/>` +
    `<g fill="none" stroke="#FFFFFF" stroke-width="1.6">${emblema}</g></svg>`;
}
