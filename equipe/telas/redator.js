// Redator: prompt + cliente + palavras + referência (pseudônimo) → rascunho para revisão.
import { sb, estado, esc, chamar, aviso, falhou, dataBR, contarPalavras, texto as textoUI, aoEnviar } from '../nucleo.js';

const TIPOS = [
  ['Lore para whitelist', 250], ['Lore curta de personagem', 500], ['Lore elaborada de personagem', 1250],
  ['Lore de dupla ou personagens ligados', 3000], ['Guia de construção de personagem', 1200],
  ['Lore de organização ou facção', 2800], ['Plano Família', 3000], ['Lore de servidor ou cidade', 4000], ['Outro', 1000],
];
let atual = null; // texto aberto

export async function mostrar(alvo) {
  const [{ data: clientes }, { data: pseus }] = await Promise.all([
    sb.from('cad_clientes').select('id, nome, servidor, jogo').order('nome'),
    sb.from('pseudonimos').select('id, nome, ficha').order('nome'),
  ]);
  atual = null;
  alvo.innerHTML = `
  <div class="colunas">
    <section class="perg moldura" style="flex:1 1 380px" aria-label="Encomenda ao redator">
      <div class="faixa">ENCOMENDA AO REDATOR</div>
      <form class="corpo" id="f">
        <label class="campo">CLIENTE
          <select name="cliente_id"><option value="">Sem cliente</option>
          ${(clientes || []).map((c) => `<option value="${c.id}">${esc(c.nome)}${c.servidor ? ' · ' + esc(c.servidor) : ''}${c.jogo ? ' (' + esc(c.jogo) + ')' : ''}</option>`).join('')}</select>
        </label>
        <label class="campo">TIPO DE TEXTO
          <select name="tipo">${TIPOS.map(([t, p]) => `<option data-palavras="${p}">${esc(t)}</option>`).join('')}</select>
        </label>
        <div class="linha">
          <label class="campo">PALAVRAS NO TEXTO FINAL<input name="palavras" type="number" min="100" max="6000" step="50" value="250" required></label>
          <label class="campo" style="flex:2 1 200px">REFERÊNCIA (PSEUDÔNIMO)
            <select name="pseudonimo_id" required><option value="">Escolha o escritor</option>
            ${(pseus || []).map((p) => `<option value="${p.id}">${esc(p.nome)}${p.ficha?.classe ? ' · ' + esc(p.ficha.classe) : ''}</option>`).join('')}</select>
          </label>
        </div>
        ${(pseus || []).length ? '' : '<p class="aviso">Nenhum pseudônimo ainda. Crie e treine um em Referências.</p>'}
        <label class="campo">PROMPT E INFORMAÇÕES
          <textarea name="prompt" rows="10" required minlength="10" placeholder="Personagem, origem, tom, o que incluir, o que evitar, regras do servidor…"></textarea>
        </label>
        <button class="btn principal" type="submit">GERAR TEXTO</button>
        <p class="aviso">A IA usa as técnicas do pseudônimo, nunca trechos dos PDFs. O resultado é um rascunho para sua revisão.</p>
      </form>
    </section>
    <section class="perg moldura" style="flex:2 1 560px;min-width:0;display:flex;flex-direction:column" aria-label="Rascunho" id="painel"></section>
  </div>
  <section class="perg" aria-label="Histórico">
    <div class="faixa">HISTÓRICO DE TEXTOS</div>
    <div class="tabela-caixa" id="historico"></div>
  </section>`;

  const f = alvo.querySelector('#f');
  f.tipo.addEventListener('change', () => { f.palavras.value = f.tipo.selectedOptions[0].dataset.palavras; });
  aoEnviar(f, async (d) => {
    await gerar(alvo, {
      cliente_id: Number(d.get('cliente_id')) || null, tipo: d.get('tipo'), palavras: Number(d.get('palavras')),
      pseudonimo_id: Number(d.get('pseudonimo_id')), prompt: d.get('prompt'),
    });
  });
  desenharPainel(alvo);
  await desenharHistorico(alvo, clientes || [], pseus || []);
}

async function gerar(alvo, pedido, ajuste) {
  const painel = alvo.querySelector('#painel');
  painel.innerHTML = `<div class="faixa">RASCUNHO</div><div class="vazio">Escrevendo o texto… isso pode levar até um minuto.</div>`;
  try {
    const corpo = { acao: 'redigir', ...pedido };
    if (ajuste) { corpo.ajuste = ajuste; corpo.texto_anterior = atual?.resultado; }
    const { texto } = await chamar('ia', corpo);
    atual = texto;
    aviso('Rascunho pronto.');
    desenharPainel(alvo);
    desenharHistorico(alvo);
  } catch (e) {
    aviso(e.message, true);
    desenharPainel(alvo);
  }
}

function desenharPainel(alvo) {
  const painel = alvo.querySelector('#painel');
  if (!atual) {
    painel.innerHTML = `<div class="faixa">RASCUNHO</div><div class="vazio">Preencha o pedido e clique em Gerar texto.</div>`;
    return;
  }
  const selo = { rascunho: ['#E47800', 'RASCUNHO · AGUARDANDO REVISÃO'], aprovado: ['#2F6B45', 'APROVADO'], descartado: ['#9E2B2B', 'DESCARTADO'] }[atual.status];
  painel.innerHTML = `
    <div class="faixa"><span>RASCUNHO</span><span id="contagem" style="font-family:Inter;font-size:13px">${atual.palavras} / ${atual.palavras_pedidas} palavras</span></div>
    <div style="padding:18px 22px 0;display:flex;flex-direction:column;gap:10px">
      <span class="selo" style="align-self:flex-start;background:${selo[0]};color:${atual.status === 'rascunho' ? '#1A1A1A' : '#fff'}">${selo[1]}</span>
      <input class="entrada" id="titulo" value="${esc(atual.titulo)}" aria-label="Título" style="font-family:Montserrat,sans-serif;font-size:22px">
    </div>
    <textarea id="texto" aria-label="Texto" class="rascunho" style="border:0;background:transparent;min-height:420px;resize:vertical;color:#1A1A1A;outline-offset:-4px">${esc(atual.resultado)}</textarea>
    <div style="border-top:1px solid #E6DED3;padding:12px 18px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
      <input class="entrada" id="ajuste" placeholder="Ajuste: ex.: deixe o final mais sombrio" style="flex:1 1 260px">
      <button class="btn" id="b-ajustar">REESCREVER COM AJUSTE</button>
    </div>
    <div style="padding:0 18px 14px;display:flex;flex-wrap:wrap;gap:8px">
      <button class="btn" id="b-salvar">SALVAR EDIÇÃO</button>
      <button class="btn" id="b-copiar">COPIAR</button>
      <button class="btn" id="b-pdf">EXPORTAR PDF</button>
      <button class="btn perigo" id="b-descartar">DESCARTAR</button>
      <button class="btn principal" id="b-aprovar" style="min-height:40px">APROVAR</button>
    </div>`;
  const ta = painel.querySelector('#texto');
  ta.addEventListener('input', () => { painel.querySelector('#contagem').textContent = `${contarPalavras(ta.value)} / ${atual.palavras_pedidas} palavras`; });
  const salvar = async (extra = {}) => {
    const mud = { titulo: painel.querySelector('#titulo').value, resultado: ta.value, palavras: contarPalavras(ta.value), ...extra };
    const { data, error } = await sb.from('textos').update(mud).eq('id', atual.id).select().single();
    if (error) return falhou(error);
    atual = data;
    desenharPainel(alvo);
    desenharHistorico(alvo);
    aviso('Salvo.');
  };
  painel.querySelector('#b-salvar').onclick = () => salvar();
  painel.querySelector('#b-aprovar').onclick = () => salvar({ status: 'aprovado' });
  painel.querySelector('#b-descartar').onclick = () => confirm('Descartar este rascunho?') && salvar({ status: 'descartado' });
  painel.querySelector('#b-copiar').onclick = async () => {
    await navigator.clipboard.writeText(`${painel.querySelector('#titulo').value}\n\n${ta.value}`);
    aviso('Texto copiado.');
  };
  painel.querySelector('#b-pdf').onclick = () => exportar(painel.querySelector('#titulo').value, ta.value);
  painel.querySelector('#b-ajustar').onclick = async (ev) => {
    const ajuste = painel.querySelector('#ajuste').value.trim();
    if (!ajuste) return aviso('Escreva o ajuste que você quer.', true);
    ev.target.disabled = true;
    atual.resultado = ta.value;
    await gerar(alvo, { cliente_id: atual.cliente_id, tipo: atual.tipo, palavras: atual.palavras_pedidas, pseudonimo_id: atual.pseudonimo_id, prompt: atual.prompt }, ajuste);
  };
}

async function desenharHistorico(alvo, clientes, pseus) {
  if (clientes) { desenharHistorico.clientes = clientes; desenharHistorico.pseus = pseus; }
  const cli = Object.fromEntries((desenharHistorico.clientes || []).map((c) => [c.id, c.nome]));
  const ps = Object.fromEntries((desenharHistorico.pseus || []).map((p) => [p.id, p.nome]));
  const { data } = await sb.from('textos').select('*').order('criado_em', { ascending: false }).limit(30);
  const caixa = alvo.querySelector('#historico');
  if (!caixa) return;
  if (!data?.length) { caixa.innerHTML = '<div class="vazio">Nenhum texto gerado ainda.</div>'; return; }
  const cls = { rascunho: 'alerta', aprovado: 'ok', descartado: 'ruim' };
  caixa.innerHTML = `<table><thead><tr><th>DATA</th><th>TÍTULO</th><th>CLIENTE</th><th>TIPO</th><th>REFERÊNCIA</th><th>PALAVRAS</th><th>SITUAÇÃO</th></tr></thead><tbody>
    ${data.map((t) => `<tr class="clicavel" data-id="${t.id}" tabindex="0"><td>${dataBR(t.criado_em)}</td><td>${esc(t.titulo)}</td><td>${esc(cli[t.cliente_id] || '—')}</td><td>${esc(t.tipo || '—')}</td><td>${esc(ps[t.pseudonimo_id] || '—')}</td><td>${t.palavras}</td><td class="${cls[t.status]}">${t.status[0].toUpperCase() + t.status.slice(1)}</td></tr>`).join('')}
  </tbody></table>`;
  caixa.querySelectorAll('tr[data-id]').forEach((tr) => {
    const abrir = () => { atual = data.find((t) => t.id === Number(tr.dataset.id)); desenharPainel(alvo); alvo.querySelector('#painel').scrollIntoView({ behavior: 'smooth' }); };
    tr.onclick = abrir;
    tr.onkeydown = (e) => e.key === 'Enter' && abrir();
  });
}

function exportar(titulo, corpo) {
  const w = window.open('', '_blank');
  if (!w) return aviso('Libere as janelas pop-up para exportar.', true);
  const paragrafos = esc(corpo).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,700;1,800&family=Inter:wght@400&display=swap" rel="stylesheet">
  <style>@page{margin:22mm 20mm}body{font-family:Inter,sans-serif;font-size:12pt;line-height:1.5;color:#1A1A1A}
  header{border-bottom:1px solid #A85400;padding-bottom:6px;margin-bottom:24px;font:9pt Inter,sans-serif;color:#A85400;display:flex;justify-content:space-between}
  h1{font-family:Montserrat,sans-serif;font-size:24pt;text-align:center;margin:24px 0 28px}footer{margin-top:40px;border-top:1px solid #A85400;padding-top:8px;font:8pt Inter,sans-serif;color:#5E5850;text-align:center}</style></head>
  <body><header><span>BK SERVIÇOS & SISTEMAS</span><span>${esc(dataBR(new Date().toISOString()))}</span></header>
  <h1>${esc(titulo)}</h1>${paragrafos}
  <footer>${esc(textoUI('rodape', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas'))}</footer>
  <script>document.fonts.ready.then(()=>setTimeout(()=>print(),300))<\/script></body></html>`);
  w.document.close();
}
