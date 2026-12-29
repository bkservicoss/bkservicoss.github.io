// Designer: o administrador muda os textos do app, cria, edita e reordena os botões (caminhos) do início
// e, na aba Construtor de Sites, edita a landing page (visual, HTML e pacotes).
import { sb, esc, aviso, falhou, ACESSO, AREAS, NIVEIS } from '../nucleo.js';
import { ICONES, CORES, escudo } from '../icones.js';
import { cartao } from './inicio.js';

const TEXTOS = [
  ['login_titulo', 'Título da tela de entrada', 'ÁREA DA EMPRESA DE IA'],
  ['login_subtitulo', 'Subtítulo da tela de entrada', 'Entre com seu usuário e senha.'],
  ['login_rodape', 'Rodapé da tela de entrada', 'Acesso liberado pela administração da BK Serviços & Sistemas.'],
  ['inicio_titulo', 'Título do início', 'ÁREA DA EMPRESA DE IA'],
  ['inicio_subtitulo', 'Frase do início', 'Escolha uma área para começar.'],
  ['rodape', 'Rodapé das telas', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas'],
  ['doc_cabecalho', 'Propostas: texto de abertura (opcional)', ''],
  ['doc_rodape', 'Propostas: rodapé', 'BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas'],
];

let editando = null; // id do caminho em edição, 'novo' ou null
let abaDesigner = 'inicio';

export async function mostrar(alvo, opcoes) {
  alvo.innerHTML = `
  <div><h1 class="titulo-pagina">Designer <span>· aparência</span></h1><p class="sub">Botões do início, textos do painel e das propostas, e o construtor do site.</p></div>
  <div class="abas" role="tablist">
    <button role="tab" data-aba="inicio" class="${abaDesigner === 'inicio' ? 'ativo' : ''}" aria-selected="${abaDesigner === 'inicio'}">INÍCIO, TEXTOS E DOCUMENTOS</button>
    <button role="tab" data-aba="site" class="${abaDesigner === 'site' ? 'ativo' : ''}" aria-selected="${abaDesigner === 'site'}">CONSTRUTOR DE SITES</button>
  </div>
  <div id="designer-aba"></div>`;
  alvo.querySelectorAll('[data-aba]').forEach((b) => (b.onclick = async () => {
    if (abaDesigner === b.dataset.aba) return;
    if (abaDesigner === 'site' && window.bksConstrutorSujo && !confirm('Há alterações no site que não foram salvas. Sair mesmo assim?')) return;
    abaDesigner = b.dataset.aba;
    mostrar(alvo, opcoes);
  }));
  const box = alvo.querySelector('#designer-aba');
  if (abaDesigner === 'site') {
    const { mostrar: construtor } = await import('./construtor.js');
    return construtor(box);
  }
  return mostrarSalao(box, opcoes);
}

async function mostrarSalao(alvo, { recarregarUI }) {
  const [{ data: caminhos, error }, { data: txt }] = await Promise.all([
    sb.from('caminhos').select('*').order('ordem').order('id'),
    sb.from('textos_ui').select('*'),
  ]);
  if (error) return falhou(error, 'carregar o Designer');
  const valores = Object.fromEntries((txt || []).map((t) => [t.chave, t.valor]));

  alvo.innerHTML = `
  <div class="colunas">
    <section class="perg moldura" style="flex:3 1 460px;min-width:0"><div class="faixa">BOTÕES DO INÍCIO</div><div class="corpo">
      <div class="tabela-caixa"><table><thead><tr><th>ORDEM</th><th>BOTÃO</th><th>DESTINO</th><th>QUEM VÊ</th><th>SITUAÇÃO</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>
      ${caminhos.map((c, i) => `<tr>
        <td style="white-space:nowrap"><button class="btn" data-subir="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Subir" style="min-height:28px;padding:0 8px">▲</button>
          <button class="btn" data-descer="${i}" ${i === caminhos.length - 1 ? 'disabled' : ''} aria-label="Descer" style="min-height:28px;padding:0 8px">▼</button></td>
        <td style="display:flex;gap:8px;align-items:center">${escudo(c.icone, c.cor, 26)}<strong>${esc(c.titulo)}</strong>${c.sistema ? ' <small>(sistema)</small>' : ''}</td>
        <td>${ACESSO[c.destino] ? esc(AREAS[c.destino]) : `<a href="${esc(c.destino)}" target="_blank" rel="noopener">link externo</a>`}</td>
        <td>${esc((ACESSO[c.destino] || c.niveis || []).map((n) => NIVEIS[n]).join(', '))}</td>
        <td><span class="selo" style="background:${c.ativo ? '#2F5134' : '#3A3A3A'}">${c.ativo ? 'Visível' : 'Oculto'}</span></td>
        <td><button class="btn" data-editar="${c.id}" style="min-height:30px">Editar</button></td></tr>`).join('')}
      </tbody></table></div>
      <div><button class="btn principal" id="novo" style="border-style:dashed">+ NOVO BOTÃO</button></div>
      <div id="editor"></div>
    </div></section>

    <section class="perg moldura" style="flex:2 1 320px"><div class="faixa">TEXTOS DO APP</div><div class="corpo">
      <form id="textos" style="display:flex;flex-direction:column;gap:12px">
        ${TEXTOS.map(([k, rot, pad]) => `<label class="campo">${rot.toUpperCase()}<input name="${k}" maxlength="120" value="${esc(valores[k] ?? pad)}" placeholder="${esc(pad)}"></label>`).join('')}
        <div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="btn" id="padrao">RESTAURAR PADRÃO</button><button class="btn principal">SALVAR TEXTOS</button></div>
      </form>
      <p class="aviso">A descrição de cada caminho do início é editada no próprio botão, à esquerda.</p>
    </div></section>
  </div>`;

  const recarregar = async () => { await recarregarUI(); };

  // ordem
  const trocar = async (i, j) => {
    const a = caminhos[i], b = caminhos[j];
    const oa = a.ordem === b.ordem ? (i + 1) * 10 : a.ordem, ob = a.ordem === b.ordem ? (j + 1) * 10 : b.ordem;
    const r1 = await sb.from('caminhos').update({ ordem: ob }).eq('id', a.id);
    const r2 = await sb.from('caminhos').update({ ordem: oa }).eq('id', b.id);
    if (r1.error || r2.error) return falhou(r1.error || r2.error, 'mudar a ordem');
    recarregar();
  };
  alvo.querySelectorAll('[data-subir]').forEach((b) => (b.onclick = () => trocar(Number(b.dataset.subir), Number(b.dataset.subir) - 1)));
  alvo.querySelectorAll('[data-descer]').forEach((b) => (b.onclick = () => trocar(Number(b.dataset.descer), Number(b.dataset.descer) + 1)));

  alvo.querySelectorAll('[data-editar]').forEach((b) => (b.onclick = () => { editando = Number(b.dataset.editar); abrirEditor(alvo, caminhos, recarregar); }));
  alvo.querySelector('#novo').onclick = () => { editando = 'novo'; abrirEditor(alvo, caminhos, recarregar); };
  if (editando) abrirEditor(alvo, caminhos, recarregar);

  // textos
  const formT = alvo.querySelector('#textos');
  formT.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(formT);
    const linhas = TEXTOS.map(([k, , pad]) => ({ chave: k, valor: String(fd.get(k) || '').trim() || pad }));
    const { error: e } = await sb.from('textos_ui').upsert(linhas);
    if (e) return falhou(e, 'salvar os textos');
    aviso('Textos salvos.');
    recarregar();
  });
  alvo.querySelector('#padrao').onclick = () => TEXTOS.forEach(([k, , pad]) => (formT.elements[k].value = pad));
}

function abrirEditor(alvo, caminhos, recarregar) {
  const box = alvo.querySelector('#editor');
  const novo = editando === 'novo';
  const orig = novo ? null : caminhos.find((c) => c.id === editando);
  if (!novo && !orig) { editando = null; box.innerHTML = ''; return; }
  const c = orig ? { ...orig } : { titulo: '', descricao: '', icone: 'escudo', cor: CORES[0], destino: 'https://', niveis: ['administrador'], ativo: true, sistema: false, ordem: (caminhos.at(-1)?.ordem || 0) + 10 };
  const interno = !!ACESSO[c.destino];

  box.innerHTML = `
  <fieldset class="perg" style="padding:16px;border:1px solid #E6DED3;display:flex;flex-direction:column;gap:12px">
    <legend style="font-family:Montserrat,sans-serif;font-weight:700;padding:0 6px">${novo ? 'NOVO BOTÃO' : 'EDITAR BOTÃO'}</legend>
    <div class="colunas" style="align-items:flex-start">
      <form id="cam" style="flex:3 1 300px;display:flex;flex-direction:column;gap:12px">
        <label class="campo">TÍTULO<input name="titulo" required maxlength="30" value="${esc(c.titulo)}"></label>
        <label class="campo">DESCRIÇÃO DO CAMINHO<textarea name="descricao" rows="2" maxlength="140">${esc(c.descricao || '')}</textarea></label>
        <div class="campo">ÍCONE<div class="icones" role="radiogroup" aria-label="Ícone">
          ${Object.keys(ICONES).map((i) => `<button type="button" role="radio" aria-checked="${i === c.icone}" aria-label="${i}" title="${i}" data-icone="${i}" class="${i === c.icone ? 'sel' : ''}">${escudo(i, c.cor, 40)}</button>`).join('')}
        </div></div>
        <div class="campo">COR DO ESCUDO<div class="linha" style="align-items:center">
          ${CORES.map((k) => `<button type="button" data-cor="${k}" aria-label="Cor ${k}" style="width:30px;height:30px;border-radius:50%;background:${k};border:3px solid ${k === c.cor ? '#A85400' : '#E6DED3'};cursor:pointer"></button>`).join('')}
          <input type="color" name="cor" value="${esc(c.cor)}" aria-label="Outra cor" style="width:44px;height:34px;padding:0">
        </div></div>
        ${c.sistema ? `<p class="aviso">Botão do sistema: leva para <strong>${esc(AREAS[c.destino])}</strong> e segue as permissões fixas. Dá para mudar título, descrição, ícone, cor e ocultar.</p>`
        : `<label class="campo">DESTINO<select name="tipo_destino"><option value="externo" ${interno ? '' : 'selected'}>Link externo (https://)</option>
            ${Object.entries(AREAS).map(([k, n]) => `<option value="${k}" ${c.destino === k ? 'selected' : ''}>Área: ${n}</option>`).join('')}</select></label>
          <label class="campo" id="campo-url" ${interno ? 'hidden' : ''}>ENDEREÇO<input name="url" type="url" maxlength="300" value="${interno ? '' : esc(c.destino)}" placeholder="https://"></label>
          <fieldset id="campo-niveis" ${interno ? 'hidden' : ''} style="border:0;padding:0;margin:0"><legend class="campo">QUEM VÊ ESTE BOTÃO</legend><div class="linha">
            ${Object.entries(NIVEIS).map(([k, n]) => `<label class="chip" style="display:flex;gap:6px;align-items:center"><input type="checkbox" name="niveis" value="${k}" ${(c.niveis || []).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}
          </div></fieldset>`}
        <label class="chip" style="display:flex;gap:6px;align-items:center;align-self:flex-start"><input type="checkbox" name="ativo" ${c.ativo ? 'checked' : ''}> Visível no início</label>
        <div style="display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">
          ${!novo && !c.sistema ? '<button type="button" class="btn perigo" id="excluir">EXCLUIR</button>' : ''}
          <button type="button" class="btn" id="fechar">CANCELAR</button>
          <button class="btn principal">SALVAR BOTÃO</button>
        </div>
      </form>
      <div style="flex:1 1 200px;display:flex;flex-direction:column;align-items:center;gap:8px;background:#1A1A1A;border-radius:6px;padding:16px">
        <span class="sub" style="color:#5E5850">PRÉVIA</span><div id="previa" style="width:220px"></div>
      </div>
    </div>
  </fieldset>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  const form = box.querySelector('#cam');
  const previa = () => {
    c.titulo = form.elements.titulo.value || 'Título';
    c.descricao = form.elements.descricao.value;
    box.querySelector('#previa').innerHTML = cartao(c, false);
    box.querySelectorAll('[data-icone]').forEach((b) => (b.innerHTML = escudo(b.dataset.icone, c.cor, 40)));
  };
  form.addEventListener('input', previa);
  box.querySelectorAll('[data-icone]').forEach((b) => (b.onclick = () => {
    c.icone = b.dataset.icone;
    box.querySelectorAll('[data-icone]').forEach((x) => { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', x === b); });
    previa();
  }));
  box.querySelectorAll('[data-cor]').forEach((b) => (b.onclick = () => {
    c.cor = b.dataset.cor; form.elements.cor.value = c.cor;
    box.querySelectorAll('[data-cor]').forEach((x) => (x.style.borderColor = x === b ? '#A85400' : '#E6DED3'));
    previa();
  }));
  form.elements.cor.addEventListener('input', (e) => { c.cor = e.target.value; previa(); });
  const tipo = form.elements.tipo_destino;
  if (tipo) tipo.onchange = () => {
    const ext = tipo.value === 'externo';
    box.querySelector('#campo-url').hidden = !ext;
    box.querySelector('#campo-niveis').hidden = !ext;
  };
  previa();

  box.querySelector('#fechar').onclick = () => { editando = null; box.innerHTML = ''; };
  box.querySelector('#excluir')?.addEventListener('click', async () => {
    if (!confirm(`Excluir o botão "${orig.titulo}"?`)) return;
    const { error } = await sb.from('caminhos').delete().eq('id', orig.id);
    if (error) return falhou(error, 'excluir');
    editando = null;
    aviso('Botão excluído.');
    recarregar();
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const reg = {
      titulo: fd.get('titulo').trim(),
      descricao: fd.get('descricao').trim() || null,
      icone: ICONES[c.icone] ? c.icone : 'escudo',
      cor: /^#[0-9a-f]{6}$/i.test(c.cor) ? c.cor : CORES[0],
      ativo: !!fd.get('ativo'),
    };
    if (!reg.titulo) return aviso('Dê um título ao botão.', true);
    if (!c.sistema) {
      const t = fd.get('tipo_destino');
      if (t === 'externo') {
        const url = String(fd.get('url') || '').trim();
        if (!/^https:\/\/[^\s]+\.[^\s]+/i.test(url)) return aviso('O link precisa começar com https://', true);
        const niveis = fd.getAll('niveis');
        if (!niveis.length) return aviso('Marque pelo menos um nível que pode ver o botão.', true);
        Object.assign(reg, { destino: url, niveis });
      } else {
        Object.assign(reg, { destino: t, niveis: ACESSO[t] });
      }
    }
    const { error } = novo ? await sb.from('caminhos').insert({ ...reg, ordem: c.ordem }) : await sb.from('caminhos').update(reg).eq('id', orig.id);
    if (error) return falhou(error, 'salvar o botão');
    editando = null;
    aviso('Botão salvo.');
    recarregar();
  });
}
