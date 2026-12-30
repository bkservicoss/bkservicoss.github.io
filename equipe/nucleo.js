// Núcleo do app: Supabase, sessão, permissões, utilidades e chamadas às Edge Functions.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, AREA } from './config.js';

export const configurado = !!(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA);
export const sb = !configurado ? null : createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, { db: { schema: AREA },
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'bk-equipe-sessao' },
});

export const estado = { perfil: null, textos: {}, caminhos: [], membros: null };

// ERP central: as áreas e os módulos de cada uma vêm do banco (equipe.meu_acesso), conforme as equipes da pessoa.
export const AREAS = { empresa: 'Empresa de IA', vendas: 'Vendas', clientes: 'Clientes', financeiro: 'Financeiro', comunicacao: 'Comunicação', concorrencia: 'Concorrência', modulos: 'Módulos', wfast: 'wFAST', administrativo: 'Administrativo', designer: 'Designer' };
export const ACESSO = {
  empresa: ['administrador', 'vendedor', 'financeiro', 'escritor', 'treinador', 'desenvolvedor', 'modelista'],
  vendas: ['administrador', 'vendedor'],
  clientes: ['administrador', 'vendedor', 'financeiro'],
  financeiro: ['administrador', 'financeiro'],
  comunicacao: ['administrador', 'vendedor', 'escritor', 'treinador', 'desenvolvedor', 'modelista'],
  modulos: ['administrador', 'vendedor', 'financeiro', 'escritor', 'treinador', 'desenvolvedor', 'modelista'],
  wfast: ['administrador', 'vendedor', 'desenvolvedor'],
  concorrencia: ['administrador', 'vendedor'],
  administrativo: ['administrador'],
  designer: ['administrador'],
};
export const NIVEIS = { administrador: 'Administrador', escritor: 'Escritor', treinador: 'Treinador', financeiro: 'Financeiro', vendedor: 'Vendedor', desenvolvedor: 'Desenvolvedor', modelista: 'Modelista' };
export const COR_NIVEL = { administrador: '#E47800', escritor: '#23415E', treinador: '#2F6B45', financeiro: '#A85400', vendedor: '#5E5850', desenvolvedor: '#8A5A00', modelista: '#B09060' };

// Módulos da BK (etiqueta de cada registro).
export const MODULOS = {
  bk: { nome: 'BK Serviços & Sistemas', curto: 'BK', cor: '#E47800' },
  storyworks: { nome: 'BK Storyworks', curto: 'Storyworks', cor: '#8A5A00' },
  webbuilder: { nome: 'BK WebBuilder', curto: 'WebBuilder', cor: '#A85400' },
  ilerta: { nome: 'iLerta', curto: 'iLerta', cor: '#E83B16' },
};
export const seloModulo = (m) => `<span class="selo" style="background:${MODULOS[m]?.cor || '#5E5850'}">${esc(MODULOS[m]?.curto || m)}</span>`;
/** Módulos que a pessoa pode usar numa área. */
export const modulosDe = (area) => estado.perfil?.areas?.[area] || [];
/** <option> dos módulos de uma área (com "Todos os módulos" opcional). */
export const opcoesModulo = (area, atual = '', todos = false) =>
  (todos ? `<option value="">Todos os módulos</option>` : '') +
  modulosDe(area).map((m) => `<option value="${m}" ${m === atual ? 'selected' : ''}>${esc(MODULOS[m].nome)}</option>`).join('');

export const pode = (area) => !!estado.perfil && modulosDe(area).length > 0;

/** Nomes da equipe (responsáveis, metas). */
export async function membros() {
  if (!estado.membros) {
    const { data } = await sb.rpc('membros_basico');
    estado.membros = data || [];
  }
  return estado.membros;
}
export const nomeMembro = (id) => estado.membros?.find((m) => m.user_id === id)?.nome || '—';

// Login único da BK Serviços & Sistemas: o mesmo usuário e senha em todas as equipes de que a pessoa participa.
export const loginParaEmail = (login) => `${String(login).trim().toLowerCase()}@usuarios.bkservicoss.app`;

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dataBR = (d) => (d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR') : '—');
export const contarPalavras = (t) => (String(t || '').trim().match(/\S+/g) || []).length;
export const hojeISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

let timerMsg;
export function aviso(texto, erro = false) {
  document.querySelector('.msg')?.remove();
  const el = document.createElement('div');
  el.className = 'msg' + (erro ? ' erro' : '');
  el.setAttribute('role', erro ? 'alert' : 'status');
  el.textContent = texto;
  document.body.appendChild(el);
  clearTimeout(timerMsg);
  timerMsg = setTimeout(() => el.remove(), erro ? 7000 : 3500);
}

/** Chama uma Edge Function (admin ou ia) e devolve os dados, ou lança erro com a mensagem em português. */
export async function chamar(funcao, corpo) {
  const { data, error } = await sb.functions.invoke(`${AREA}-${funcao}`, { body: corpo });
  if (error) {
    let msg = 'Não foi possível concluir. Tente de novo.';
    try { const j = await error.context.json(); if (j?.erro) msg = j.erro; } catch { /* sem corpo */ }
    const e = new Error(msg);
    e.status = error.context?.status;
    throw e;
  }
  return data;
}

/** Erros do banco em português simples. */
export function falhou(error, contexto = 'salvar') {
  console.error(error);
  aviso(`Não foi possível ${contexto}: ${error?.message || error}`, true);
}

export async function carregarPerfil() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { estado.perfil = null; return null; }
  const { data, error } = await sb.rpc('meu_acesso');
  if (error) console.error(error);
  estado.perfil = data || null;
  return estado.perfil;
}

export async function carregarUI() {
  const { data } = await sb.from('textos_ui').select('chave, valor');
  estado.textos = Object.fromEntries((data || []).map((r) => [r.chave, r.valor]));
  if (estado.perfil) {
    const { data: c } = await sb.from('caminhos').select('*').order('ordem');
    estado.caminhos = c || [];
  }
}

export const texto = (chave, padrao = '') => estado.textos[chave] || padrao;

/** Caminhos que o usuário atual pode ver no início. */
export function caminhosVisiveis() {
  const niveis = (estado.perfil?.equipes || []).map((e) => e.nivel);
  return estado.caminhos.filter((c) => c.ativo && (AREAS[c.destino] ? pode(c.destino) : (c.niveis || []).some((n) => niveis.includes(n))));
}

/** Liga um formulário: impede o envio padrão e trava o botão enquanto trabalha. */
export function aoEnviar(form, fn) {
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const botoes = form.querySelectorAll('button');
    botoes.forEach((b) => (b.disabled = true));
    try { await fn(new FormData(form)); } finally { botoes.forEach((b) => (b.disabled = false)); }
  });
}

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
