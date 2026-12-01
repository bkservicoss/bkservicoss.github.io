// Referências: pseudônimos treinados com PDFs. O PDF é lido no navegador; a IA recebe só alguns trechos,
// devolve técnicas, e só as técnicas são guardadas. Nome do arquivo, autor e título nunca são enviados.
import { sb, esc, chamar, aviso, falhou, esperar } from '../nucleo.js';
import { escudo, CORES } from '../icones.js';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
const TRECHOS_POR_LIVRO = 8;      // amostras espalhadas pelo livro
const TAMANHO_TRECHO = 12000;     // caracteres por amostra
const ROTULOS = { construcao_personagem: 'Construção de personagem', atmosfera: 'Atmosfera', ritmo: 'Ritmo', dialogo: 'Diálogo', worldbuilding: 'Worldbuilding', acao: 'Ação', humor: 'Humor' };
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
const romano = (n) => ROMANOS[n - 1] || String(n);

let sel = null;
let pdfjs = null;

export async function mostrar(alvo) {
  const { data: pseus, error } = await sb.from('pseudonimos').select('*').order('nome');
  if (error) return falhou(error, 'carregar os pseudônimos');
  if (sel && !pseus.find((p) => p.id === sel)) sel = null;
  if (!sel && pseus.length) sel = pseus[0].id;
  const p = pseus.find((x) => x.id === sel);
  const { data: vols } = p ? await sb.from('volumes').select('*').eq('pseudonimo_id', p.id).order('numero') : { data: [] };

  alvo.innerHTML = `
  <div class="colunas">
    <aside class="lista-pseu" aria-label="Pseudônimos">
      <h1 style="font-size:20px;color:#A85400">PSEUDÔNIMOS</h1>
      <button class="btn principal" id="novo" style="border-style:dashed">+ NOVO PSEUDÔNIMO</button>
      ${pseus.map((x, i) => `<button class="pseu ${x.id === sel ? 'sel' : ''}" data-id="${x.id}">
        ${escudo(x.ficha ? 'usuario' : 'pena', CORES[i % CORES.length], 34)}
        <span style="display:flex;flex-direction:column;gap:2px"><strong style="font-family:Montserrat,sans-serif">${esc(x.nome)}</strong>
        <span style="font-size:12px;color:#5E5850">${esc(x.ficha?.classe || 'Sem ficha ainda')}</span></span></button>`).join('')}
    </aside>
    ${p ? editor(p, vols || []) : '<section class="perg" style="flex:3 1 480px"><div class="vazio">Crie o primeiro pseudônimo para começar o treinamento.</div></section>'}
    ${p ? ficha(p) : ''}
  </div>`;

  alvo.querySelectorAll('.pseu').forEach((b) => (b.onclick = () => { sel = Number(b.dataset.id); mostrar(alvo); }));
  alvo.querySelector('#novo').onclick = async () => {
    const nome = prompt('Nome do novo pseudônimo (ex.: Mestre Corvo):');
    if (!nome?.trim()) return;
    const { data, error: e } = await sb.from('pseudonimos').insert({ nome: nome.trim().slice(0, 60) }).select().single();
    if (e) return falhou(e, 'criar o pseudônimo');
    sel = data.id;
    mostrar(alvo);
  };
  if (p) ligarEditor(alvo, p, vols || []);
}

function editor(p, vols) {
  return `
  <section class="perg moldura" style="flex:3 1 480px;min-width:0" aria-label="Treinamento do pseudônimo">
    <div class="faixa">TREINAMENTO DO PSEUDÔNIMO</div>
    <div class="corpo">
      <div class="linha">
        <label class="campo">NOME DO PSEUDÔNIMO<input id="nome" value="${esc(p.nome)}" maxlength="60"></label>
        <label class="campo" style="flex:2 1 260px">O QUE APRENDER COM ELE<input id="foco" value="${esc(p.foco || '')}" maxlength="300" placeholder="Ex.: personagens feridos, passado revelado aos poucos"></label>
      </div>
      <label class="soltar" id="soltar" tabindex="0">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#8C6A2F" stroke-width="1.6" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M12 18v-6 M9 15l3-3 3 3"/></svg>
        <strong style="font-family:Montserrat,sans-serif">ARRASTE PDFs AQUI OU CLIQUE PARA ESCOLHER</strong>
        <span class="aviso">O nome do arquivo, o autor e o título não são guardados nem enviados. Cada PDF vira um "volume" deste pseudônimo.</span>
        <input type="file" id="arquivos" accept="application/pdf" multiple class="so-leitor">
      </label>
      <div id="estudo" hidden style="display:flex;flex-direction:column;gap:6px">
        <span id="estudo-txt" class="aviso"></span><div class="progresso"><div id="estudo-barra" style="width:0%"></div></div>
      </div>
      <div class="tabela-caixa" style="border:1px solid #E6DED3;border-radius:4px">
        ${vols.length ? `<table><thead><tr style="background:#E6DBC2"><th>VOLUME</th><th>PÁGINAS</th><th>ESTUDO</th><th>CONTRIBUIÇÃO</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>
        ${vols.map((v) => `<tr><td>Volume ${romano(v.numero)}</td><td>${v.paginas || '—'}</td>
          <td class="${v.status === 'pronto' ? 'ok' : v.status === 'erro' ? 'ruim' : 'alerta'}">${{ pronto: 'Técnicas extraídas', estudando: 'Estudando…', erro: 'Erro' }[v.status]}</td>
          <td>${{ alta: 'Alta', media: 'Média', baixa: 'Baixa' }[v.contribuicao] || '—'}</td>
          <td><button class="btn" data-remover="${v.id}" style="min-height:32px">Remover</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="vazio" style="padding:20px">Nenhum volume ainda. Adicione PDFs acima.</div>'}
      </div>
      <p class="aviso">A IA guarda só o que aprendeu (técnicas, estrutura, ritmo). Ela não copia nem cita trechos dos PDFs nos textos. Volumes de contribuição baixa ficam fora da escrita e podem ser removidos.</p>
      <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end">
        <button class="btn perigo" id="excluir">EXCLUIR PSEUDÔNIMO</button>
        <button class="btn principal" id="salvar">SALVAR E ATUALIZAR FICHA</button>
      </div>
    </div>
  </section>`;
}

function ficha(p) {
  const f = p.ficha;
  if (!f) {
    return `<section class="ficha" style="flex:2 1 320px"><div class="ficha-topo">${escudo('pena', '#1A1A1A', 56)}<div><span class="sub">FICHA DE ESCRITOR</span><br><strong style="font-family:Montserrat,sans-serif;font-size:22px;color:#A85400">${esc(p.nome)}</strong></div></div>
    <div class="corpo garamond" style="color:#3A3530">A ficha aparece aqui depois que você adicionar volumes e clicar em <strong>Salvar e atualizar ficha</strong>.</div></section>`;
  }
  return `
  <section class="ficha" style="flex:2 1 320px" aria-label="Ficha do pseudônimo">
    <div class="ficha-topo">${escudo('usuario', '#1A1A1A', 56)}
      <div style="display:flex;flex-direction:column;gap:2px"><span class="sub">FICHA DE ESCRITOR</span>
      <strong style="font-family:Montserrat,sans-serif;font-size:22px;color:#A85400">${esc(p.nome)}</strong>
      <span class="garamond" style="font-style:italic;color:#3A3530">${esc(f.classe)} · Nível ${f.nivel} · ${f.nivel} volume${f.nivel > 1 ? 's' : ''}</span></div></div>
    <div class="corpo">
      ${f.lema ? `<p class="garamond" style="margin:0;font-style:italic;color:#3A3530">“${esc(f.lema)}”</p>` : ''}
      <div><h4>ATRIBUTOS</h4>${Object.entries(ROTULOS).map(([k, r]) => `<div class="attr"><span>${r}</span><div class="barra"><div style="width:${(f.atributos?.[k] || 0) * 5}%"></div></div><strong style="text-align:right;color:#A85400">${f.atributos?.[k] ?? '—'}</strong></div>`).join('')}</div>
      <div><h4>TÉCNICAS DE ASSINATURA</h4><ul class="garamond" style="margin:0;padding-left:18px">${(f.tecnicas || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>
      <div><h4>TOM E VOCABULÁRIO</h4><p class="garamond" style="margin:0">${esc(f.tom)}</p></div>
      <div><h4>FRAQUEZAS</h4><p class="garamond" style="margin:0">${esc(f.fraquezas)}</p></div>
      <span class="sub">Ficha gerada pela IA a partir dos volumes. Atualizada em ${new Date(p.ficha_em).toLocaleString('pt-BR')}.</span>
    </div>
  </section>`;
}

function ligarEditor(alvo, p, vols) {
  const input = alvo.querySelector('#arquivos');
  const zona = alvo.querySelector('#soltar');
  zona.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && input.click());
  zona.addEventListener('dragover', (e) => { e.preventDefault(); zona.classList.add('cima'); });
  zona.addEventListener('dragleave', () => zona.classList.remove('cima'));
  zona.addEventListener('drop', (e) => { e.preventDefault(); zona.classList.remove('cima'); estudar(alvo, p, [...e.dataTransfer.files]); });
  input.addEventListener('change', () => estudar(alvo, p, [...input.files]));

  alvo.querySelectorAll('[data-remover]').forEach((b) => (b.onclick = async () => {
    if (!confirm('Remover este volume? As técnicas dele saem do pseudônimo. Depois, clique em Salvar e atualizar ficha.')) return;
    const { error } = await sb.from('volumes').delete().eq('id', Number(b.dataset.remover));
    if (error) return falhou(error, 'remover o volume');
    aviso('Volume removido. Atualize a ficha.');
    mostrar(alvo);
  }));

  alvo.querySelector('#excluir').onclick = async () => {
    if (!confirm(`Excluir "${p.nome}" e todos os volumes? Textos já gerados continuam no histórico.`)) return;
    const { error } = await sb.from('pseudonimos').delete().eq('id', p.id);
    if (error) return falhou(error, 'excluir');
    sel = null;
    mostrar(alvo);
  };

  alvo.querySelector('#salvar').onclick = async (ev) => {
    ev.target.disabled = true;
    try {
      const nome = alvo.querySelector('#nome').value.trim();
      if (!nome) throw new Error('Dê um nome ao pseudônimo.');
      const { error } = await sb.from('pseudonimos').update({ nome, foco: alvo.querySelector('#foco').value.trim() || null }).eq('id', p.id);
      if (error) throw error;
      if (vols.some((v) => v.status === 'pronto')) {
        aviso('Montando a ficha…');
        await chamar('ia', { acao: 'atualizar_ficha', pseudonimo_id: p.id });
      }
      aviso('Pseudônimo salvo.');
      mostrar(alvo);
    } catch (e) {
      aviso(e.message, true);
      ev.target.disabled = false;
    }
  };
}

/** Lê o PDF no navegador e devolve o texto e o número de páginas. */
async function lerPDF(arquivo) {
  if (!pdfjs) {
    pdfjs = await import(PDFJS);
    pdfjs.GlobalWorkerOptions.workerSrc = PDFJS.replace('pdf.min.mjs', 'pdf.worker.min.mjs');
  }
  const doc = await pdfjs.getDocument({ data: await arquivo.arrayBuffer() }).promise;
  let texto = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const pag = await doc.getPage(i);
    const c = await pag.getTextContent();
    texto += c.items.map((it) => it.str).join(' ') + '\n';
  }
  return { texto: texto.replace(/[ \t]+/g, ' ').trim(), paginas: doc.numPages };
}

/** Amostras espalhadas pelo livro (início, meio e fim), sem a primeira e a última 3% (capa, sumário, notas). */
export function amostrar(texto, n = TRECHOS_POR_LIVRO, tam = TAMANHO_TRECHO) {
  const ini = Math.floor(texto.length * 0.03), fim = Math.floor(texto.length * 0.97);
  const util = texto.slice(ini, fim);
  if (util.length <= tam * n) {
    const partes = [];
    for (let i = 0; i < util.length; i += tam) partes.push(util.slice(i, i + tam));
    return partes.filter((t) => t.length >= 200);
  }
  const passo = (util.length - tam) / (n - 1);
  return Array.from({ length: n }, (_, i) => util.slice(Math.round(i * passo), Math.round(i * passo) + tam));
}

async function comInsistencia(fn) {
  for (let tentativa = 0; ; tentativa++) {
    try { return await fn(); } catch (e) {
      if (e.status === 429 && tentativa < 4) { await esperar(30000); continue; }
      throw e;
    }
  }
}

async function estudar(alvo, p, arquivos) {
  const pdfs = arquivos.filter((a) => a.type === 'application/pdf' || /\.pdf$/i.test(a.name));
  if (!pdfs.length) return aviso('Escolha arquivos PDF.', true);
  const caixa = alvo.querySelector('#estudo'), txt = alvo.querySelector('#estudo-txt'), barra = alvo.querySelector('#estudo-barra');
  caixa.hidden = false;
  alvo.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const foco = alvo.querySelector('#foco').value.trim();
  let feitos = 0;
  try {
    for (const [i, arq] of pdfs.entries()) {
      txt.textContent = `Livro ${i + 1} de ${pdfs.length}: lendo o PDF…`;
      const { texto, paginas } = await lerPDF(arq);
      if (texto.length < 2000) { aviso(`O livro ${i + 1} não tem texto legível (pode ser escaneado). Pulado.`, true); continue; }
      const trechos = amostrar(texto);
      const notas = [];
      for (const [j, trecho] of trechos.entries()) {
        txt.textContent = `Livro ${i + 1} de ${pdfs.length}: estudando a técnica (${j + 1} de ${trechos.length})…`;
        barra.style.width = `${Math.round(((i + (j / trechos.length)) / pdfs.length) * 100)}%`;
        const r = await comInsistencia(() => chamar('ia', { acao: 'estudar_trecho', trecho, foco }));
        notas.push(r.notas);
        await esperar(4500); // respeita o limite por minuto da cota gratuita
      }
      txt.textContent = `Livro ${i + 1} de ${pdfs.length}: guardando as técnicas…`;
      await comInsistencia(() => chamar('ia', { acao: 'consolidar_volume', pseudonimo_id: p.id, paginas, notas }));
      feitos++;
    }
    barra.style.width = '100%';
    aviso(feitos ? `${feitos} volume(s) estudado(s). Clique em Salvar e atualizar ficha.` : 'Nenhum volume foi estudado.', !feitos);
  } catch (e) {
    aviso(e.message, true);
  }
  mostrar(alvo);
}
