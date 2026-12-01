// Edge Function "ia": estuda trechos de PDF (só técnica), monta a ficha do pseudônimo e redige textos.
// O texto dos PDFs nunca é guardado: só as notas de técnica que a IA devolve.
import { Erro, exigir, lerSegredos, servir, usuarioAtual } from "./comum.ts";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

type Opcoes = { json?: boolean; maxTokens?: number; temperatura?: number };
type Config = { provedor: string; chave: string; modelo: string };

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const ANTHROPIC = "https://api.anthropic.com/v1";

async function configIA(db: SupabaseClient): Promise<Config> {
  const s = await lerSegredos(db);
  const provedor = s.ia_provedor || "gemini";
  const chave = s[`ia_chave_${provedor}`];
  if (!chave) throw new Erro(400, "A IA ainda não está configurada. O Administrador precisa salvar a chave em Administrativo → IA.");
  let modelo = s[`ia_modelo_${provedor}`];
  if (!modelo) modelo = escolherPadrao(provedor, await listarModelos(provedor, chave));
  return { provedor, chave, modelo };
}

export function escolherPadrao(provedor: string, modelos: string[]): string {
  const ok = (m: string) => !/(lite|image|tts|live|embed|audio|vision|preview-tts|aqa|learnlm|gemma)/i.test(m);
  const pref = provedor === "gemini" ? /flash/i : /sonnet/i;
  const m = modelos.find((x) => pref.test(x) && ok(x)) || modelos.find(ok) || modelos[0];
  if (!m) throw new Erro(400, "Nenhum modelo disponível para essa chave.");
  return m;
}

async function listarModelos(provedor: string, chave: string): Promise<string[]> {
  if (provedor === "gemini") {
    const r = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": chave } });
    if (!r.ok) throw new Erro(400, `Gemini recusou a chave (${r.status}).`);
    const d = await r.json();
    return (d.models || [])
      .filter((m: any) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m: any) => String(m.name).replace(/^models\//, ""));
  }
  const r = await fetch(`${ANTHROPIC}/models?limit=100`, { headers: { "x-api-key": chave, "anthropic-version": "2023-06-01" } });
  if (!r.ok) throw new Erro(400, `Anthropic recusou a chave (${r.status}).`);
  const d = await r.json();
  return (d.data || []).map((m: any) => m.id);
}

async function gerar(cfg: Config, sistema: string, usuario: string, o: Opcoes = {}): Promise<string> {
  const maxTokens = o.maxTokens ?? 4000;
  const temperatura = o.temperatura ?? 0.7;
  if (cfg.provedor === "gemini") {
    const r = await fetch(`${GEMINI}/models/${cfg.modelo}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": cfg.chave, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sistema }] },
        contents: [{ role: "user", parts: [{ text: usuario }] }],
        generationConfig: { maxOutputTokens: maxTokens, temperature: temperatura, ...(o.json ? { responseMimeType: "application/json" } : {}) },
      }),
    });
    if (r.status === 429) throw new Erro(429, "Limite da cota gratuita do Gemini atingido. Aguarde um minuto e tente de novo.");
    if (!r.ok) throw new Erro(502, `Gemini respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const d = await r.json();
    const texto = (d.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
    if (!texto) throw new Erro(502, "O Gemini não devolveu texto (pode ter sido bloqueado pelo filtro de segurança).");
    return texto;
  }
  const r = await fetch(`${ANTHROPIC}/messages`, {
    method: "POST",
    headers: { "x-api-key": cfg.chave, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.modelo, max_tokens: maxTokens, temperature: temperatura, system: sistema,
      messages: [{ role: "user", content: o.json ? `${usuario}\n\nResponda só com o JSON, sem texto antes ou depois.` : usuario }],
    }),
  });
  if (r.status === 429) throw new Erro(429, "Limite da API da Anthropic atingido. Aguarde e tente de novo.");
  if (!r.ok) throw new Erro(502, `Anthropic respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return (d.content || []).map((b: any) => b.text || "").join("");
}

export function lerJSON(texto: string): any {
  const limpo = texto.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const ini = limpo.indexOf("{"), fim = limpo.lastIndexOf("}");
  try { return JSON.parse(limpo.slice(ini, fim + 1)); } catch { throw new Erro(502, "A IA devolveu uma ficha em formato inválido. Tente de novo."); }
}

export const contarPalavras = (t: string) => (t.trim().match(/\S+/g) || []).length;

const REGRA_TECNICA = `Você estuda TÉCNICA de escrita. Nunca reproduza frases do texto, nunca cite trechos com mais de 6 palavras, ` +
  `nunca mencione nomes de autores, títulos, personagens ou lugares do texto estudado. Descreva só o COMO: estrutura, ritmo, ` +
  `construção de personagem, revelação de informação, diálogo, atmosfera, vocabulário e recursos narrativos. Escreva em português do Brasil.`;

const ATRIBUTOS = ["construcao_personagem", "atmosfera", "ritmo", "dialogo", "worldbuilding", "acao", "humor"];

servir({
  async listar_modelos(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(db);
    const provedor = c.provedor || s.ia_provedor || "gemini";
    const chave = s[`ia_chave_${provedor}`];
    if (!chave) throw new Erro(400, "Salve a chave desse provedor primeiro.");
    const modelos = await listarModelos(provedor, chave);
    return { modelos, sugerido: escolherPadrao(provedor, modelos) };
  },

  async testar(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const cfg = await configIA(db);
    const t = await gerar(cfg, "Responda em uma frase curta, em português.", "Diga 'A pena está pronta.'", { maxTokens: 50 });
    return { ok: true, provedor: cfg.provedor, modelo: cfg.modelo, resposta: t.trim() };
  },

  // Um trecho do PDF → notas de técnica (nada é gravado).
  async estudar_trecho(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador", "treinador");
    const trecho = String(c.trecho || "").slice(0, 20000);
    if (trecho.length < 200) throw new Erro(400, "Trecho curto demais para estudar.");
    const cfg = await configIA(db);
    const notas = await gerar(cfg, REGRA_TECNICA,
      `Foco do estudo: ${c.foco || "técnicas gerais de narrativa"}.\n\nListe de 6 a 10 técnicas observadas neste trecho, ` +
      `cada uma com: nome curto, como funciona e quando usar. Sem citar o texto.\n\n<trecho>\n${trecho}\n</trecho>`,
      { maxTokens: 1500, temperatura: 0.3 });
    return { notas };
  },

  // Notas dos trechos → técnicas do volume, gravadas no banco.
  async consolidar_volume(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador", "treinador");
    const notas: string[] = (c.notas || []).map((n: unknown) => String(n).slice(0, 6000)).slice(0, 20);
    if (!notas.length) throw new Erro(400, "Nenhuma nota para consolidar.");
    const cfg = await configIA(db);
    const tecnicas = await gerar(cfg, REGRA_TECNICA,
      `Junte estas notas de estudo de um mesmo livro numa lista única, sem repetições, das técnicas mais marcantes ` +
      `(até 15 itens, cada um com nome, como funciona e quando usar).\n\n${notas.map((n, i) => `<notas parte="${i + 1}">\n${n}\n</notas>`).join("\n")}`,
      { maxTokens: 3000, temperatura: 0.3 });
    const { data: ult } = await db.from("volumes").select("numero").eq("pseudonimo_id", c.pseudonimo_id)
      .order("numero", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await db.from("volumes").insert({
      pseudonimo_id: c.pseudonimo_id, numero: (ult?.numero || 0) + 1, paginas: c.paginas || null, tecnicas, status: "pronto",
    }).select().single();
    if (error) throw new Erro(400, error.message);
    return { volume: data };
  },

  // Técnicas de todos os volumes → ficha de RPG do pseudônimo.
  async atualizar_ficha(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador", "treinador");
    const { data: pseu } = await db.from("pseudonimos").select("*").eq("id", c.pseudonimo_id).single();
    const { data: vols } = await db.from("volumes").select("id, numero, tecnicas").eq("pseudonimo_id", c.pseudonimo_id)
      .eq("status", "pronto").order("numero");
    if (!vols?.length) {
      await db.from("pseudonimos").update({ ficha: null, ficha_em: new Date().toISOString() }).eq("id", c.pseudonimo_id);
      return { ficha: null };
    }
    const cfg = await configIA(db);
    const texto = await gerar(cfg, REGRA_TECNICA + " Você monta fichas de escritor no estilo de ficha de RPG.",
      `Pseudônimo: ${pseu.nome}. Foco: ${pseu.foco || "geral"}.\nCom base nas técnicas abaixo, devolva JSON com: ` +
      `{"classe": "título de classe, ex.: Cronista Sombrio", "lema": "uma frase curta de estilo", ` +
      `"atributos": {${ATRIBUTOS.map((a) => `"${a}": 1-20`).join(", ")}}, ` +
      `"tecnicas": ["3 a 6 técnicas de assinatura"], "tom": "tom e vocabulário em 1-2 frases", ` +
      `"fraquezas": "o que ele faz pouco ou mal, em 1-2 frases", ` +
      `"contribuicoes": [{"volume": número, "contribuicao": "alta|media|baixa"}]}\n\n` +
      vols.map((v) => `<volume numero="${v.numero}">\n${v.tecnicas}\n</volume>`).join("\n"),
      { json: true, maxTokens: 2500, temperatura: 0.3 });
    const f = lerJSON(texto);
    const atributos: Record<string, number> = {};
    for (const a of ATRIBUTOS) atributos[a] = Math.max(1, Math.min(20, Math.round(Number(f.atributos?.[a]) || 10)));
    const ficha = {
      classe: String(f.classe || "Redator").slice(0, 60), lema: String(f.lema || "").slice(0, 160), atributos,
      tecnicas: (f.tecnicas || []).map((t: unknown) => String(t).slice(0, 200)).slice(0, 6),
      tom: String(f.tom || "").slice(0, 400), fraquezas: String(f.fraquezas || "").slice(0, 400), nivel: vols.length,
    };
    for (const k of f.contribuicoes || []) {
      const v = vols.find((x) => x.numero === Number(k.volume));
      if (v && ["alta", "media", "baixa"].includes(k.contribuicao)) {
        await db.from("volumes").update({ contribuicao: k.contribuicao }).eq("id", v.id);
      }
    }
    await db.from("pseudonimos").update({ ficha, ficha_em: new Date().toISOString() }).eq("id", c.pseudonimo_id);
    return { ficha };
  },

  // Prompt + cliente + pseudônimo → rascunho gravado em "textos".
  async redigir(req, c, db) {
    const eu = await usuarioAtual(req, db);
    exigir(eu, "administrador", "escritor", "treinador");
    const palavras = Math.max(100, Math.min(6000, Number(c.palavras) || 1000));
    const prompt = String(c.prompt || "").slice(0, 8000);
    if (prompt.length < 10) throw new Erro(400, "Escreva o prompt com as informações do texto.");
    const { data: pseu } = await db.from("pseudonimos").select("*").eq("id", c.pseudonimo_id).maybeSingle();
    if (!pseu) throw new Erro(400, "Escolha uma referência (pseudônimo).");
    const { data: vols } = await db.from("volumes").select("tecnicas, contribuicao").eq("pseudonimo_id", pseu.id).eq("status", "pronto");
    const tecnicas = (vols || []).filter((v) => v.contribuicao !== "baixa").map((v) => v.tecnicas).join("\n\n").slice(0, 24000);
    const { data: cli } = c.cliente_id
      ? await db.from("cad_clientes").select("nome, servidor, jogo").eq("id", c.cliente_id).maybeSingle() : { data: null };
    const cfg = await configIA(db);
    const sistema =
      `Você é redator da BK Serviços & Sistemas. Escreva em português do Brasil, texto original. ` +
      `Aplique as TÉCNICAS do pseudônimo "${pseu.nome}" (descritas abaixo), mas nunca copie frases de outras obras nem cite autores reais. ` +
      `Respeite as regras do servidor informadas pelo cliente. Entregue: primeira linha "# Título", depois o texto, ` +
      `com cerca de ${palavras} palavras (tolerância de 10%). Sem comentários antes ou depois.\n\n` +
      `<ficha>${JSON.stringify(pseu.ficha || {})}</ficha>\n<tecnicas>\n${tecnicas || "Sem volumes estudados: use boas práticas de narrativa."}\n</tecnicas>`;
    let usuario = `Tipo de texto: ${c.tipo || "Lore de personagem"}.\n` +
      (cli ? `Cliente: ${cli.nome}${cli.servidor ? ` · servidor ${cli.servidor}` : ""}${cli.jogo ? ` (${cli.jogo})` : ""}.\n` : "") +
      `\nPedido:\n${prompt}`;
    if (c.ajuste && c.texto_anterior) {
      usuario += `\n\nVersão anterior:\n${String(c.texto_anterior).slice(0, 40000)}\n\nReescreva aplicando este ajuste: ${String(c.ajuste).slice(0, 1000)}`;
    }
    const saida = await gerar(cfg, sistema, usuario, { maxTokens: Math.ceil(palavras * 2.6) + 800, temperatura: 0.85 });
    const linhas = saida.trim().split("\n");
    const titulo = linhas[0].startsWith("#") ? linhas.shift()!.replace(/^#+\s*/, "").trim() : "Sem título";
    const resultado = linhas.join("\n").trim();
    const { data: texto, error } = await db.from("textos").insert({
      autor_id: eu.user_id, cliente_id: c.cliente_id || null, pseudonimo_id: pseu.id, tipo: c.tipo || null,
      palavras_pedidas: palavras, palavras: contarPalavras(resultado), prompt, titulo, resultado,
    }).select().single();
    if (error) throw new Erro(400, error.message);
    return { texto, modelo: cfg.modelo };
  },
});
