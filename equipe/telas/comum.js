// Peças comuns das telas do ERP: cabeçalho com abas, filtro de módulo, janela de edição e exportação.
import { esc, aviso, estado, modulosDe, opcoesModulo } from '../nucleo.js';

/** Monta o cabeçalho da área com abas e devolve a caixa onde a aba é desenhada. */
export function moldar(alvo, { titulo, destaque, sub, abas, aba, aoTrocar }) {
  alvo.innerHTML = `
  <div><h1 class="titulo-pagina">${esc(titulo)} <span>${esc(destaque || '')}</span></h1><p class="sub">${esc(sub || '')}</p></div>
  <div class="abas" role="tablist">${Object.entries(abas).map(([k, n]) => `<button role="tab" data-aba="${k}" class="${k === aba ? 'ativo' : ''}" aria-selected="${k === aba}">${esc(n)}</button>`).join('')}</div>
  <div id="caixa-aba" style="display:flex;flex-direction:column;gap:22px"></div>`;
  alvo.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = () => aoTrocar(b.dataset.aba)));
  return alvo.querySelector('#caixa-aba');
}

/** Filtro de módulo guardado por área (vale enquanto a página estiver aberta). */
const filtros = {};
export const filtroModulo = (area) => (filtros[area] && modulosDe(area).includes(filtros[area]) ? filtros[area] : '');
export function seletorFiltro(area, aoMudar) {
  if (modulosDe(area).length < 2) return '';
  setTimeout(() => {
    const s = document.getElementById(`filtro-mod-${area}`);
    if (s) s.onchange = () => { filtros[area] = s.value; aoMudar(); };
  });
  return `<label class="campo" style="max-width:260px">MÓDULO<select id="filtro-mod-${area}">${opcoesModulo(area, filtroModulo(area), true)}</select></label>`;
}
/** Aplica o filtro de módulo numa consulta do Supabase. */
export const comFiltro = (consulta, area) => {
  const m = filtroModulo(area);
  return m ? consulta.eq('modulo', m) : consulta.in('modulo', modulosDe(area));
};
/** Campo de módulo para formulários (fixo se a pessoa só tem um). */
export function campoModulo(area, atual = '') {
  const lista = modulosDe(area);
  if (lista.length === 1) return `<input type="hidden" name="modulo" value="${lista[0]}">`;
  return `<label class="campo">MÓDULO<select name="modulo" required>${opcoesModulo(area, atual || filtroModulo(area) || lista[0])}</select></label>`;
}

/** Janela de edição. `corpo` é o HTML dos campos; `salvar(fd)` grava e devolve true para fechar. */
export function janela({ titulo, corpo, botao = 'SALVAR', largura = 560, salvar, depois }) {
  const fundo = document.createElement('div');
  fundo.className = 'modal-fundo';
  fundo.innerHTML = `<div class="modal perg" role="dialog" aria-modal="true" aria-labelledby="jan-titulo" style="width:min(${largura}px,100%)">
    <div class="faixa" id="jan-titulo">${esc(titulo)}</div>
    <form class="corpo" autocomplete="off">${corpo}
      <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
        <button type="button" class="btn" data-fechar>${salvar ? 'CANCELAR' : 'FECHAR'}</button>
        ${salvar ? `<button class="btn principal">${esc(botao)}</button>` : ''}
      </div>
    </form></div>`;
  document.body.appendChild(fundo);
  const form = fundo.querySelector('form');
  const fechar = () => fundo.remove();
  fundo.querySelector('[data-fechar]').onclick = fechar;
  fundo.addEventListener('keydown', (e) => { if (e.key === 'Escape') fechar(); });
  fundo.addEventListener('click', (e) => { if (e.target === fundo) fechar(); });
  form.querySelector('input:not([type=hidden]), select, textarea')?.focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!salvar) return;
    const bt = form.querySelector('.principal');
    bt.disabled = true;
    try {
      if (await salvar(new FormData(form), form)) { fechar(); depois?.(); }
    } catch (err) { aviso(err.message || String(err), true); } finally { bt.disabled = false; }
  });
  return { fundo, form, fechar };
}

/** Valor do formulário: texto limpo ou null. */
export const val = (fd, k) => { const v = String(fd.get(k) ?? '').trim(); return v === '' ? null : v; };
export const num = (fd, k) => { const v = val(fd, k); return v === null ? null : Number(String(v).replace(/\./g, '').replace(',', '.')); };

/** Lança o erro do Supabase em português. */
export function checar({ error, data }) {
  if (error) throw new Error(error.message.includes('row-level security') ? 'Você não tem acesso a este módulo para esta ação.' : error.message);
  return data;
}

/** Baixa uma tabela em CSV (abre no Excel e no Google Planilhas). */
export function baixarCSV(nome, cabecalho, linhas) {
  const cel = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = '﻿' + [cabecalho, ...linhas].map((l) => l.map(cel).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `${nome}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Opções de membros para "responsável". */
export const opcoesMembros = (lista, atual = '', vazio = true) =>
  (vazio ? '<option value="">—</option>' : '') + lista.map((m) => `<option value="${m.user_id}" ${m.user_id === atual ? 'selected' : ''}>${esc(m.nome)}</option>`).join('');

export const euMesmo = () => estado.perfil?.user_id;
export const primeiroDoMes = (iso) => iso.slice(0, 8) + '01';
export const ultimoDoMes = (iso) => { const d = new Date(iso.slice(0, 7) + '-01T12:00:00'); d.setMonth(d.getMonth() + 1); d.setDate(0); return d.toISOString().slice(0, 10); };
