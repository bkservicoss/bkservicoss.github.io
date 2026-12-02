// Edge Function "equipe-admin" (cadastro central dos membros de todas as equipes): primeiro acesso, usuários, configuração da IA e domínio do site (com 2FA).
import { Erro, exigir, gravarSegredo, lerSegredos, servir, usuarioAtual } from "./comum.ts";

const email = (login: string) => `${login}@usuarios.bkservicoss.app`;

function validarLogin(login: string) {
  const l = String(login || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(l)) throw new Erro(400, "Login: 3 a 32 letras minúsculas, números, ponto, hífen ou sublinhado.");
  return l;
}
function validarSenha(senha: string) {
  if (String(senha || "").length < 8) throw new Erro(400, "A senha precisa ter pelo menos 8 caracteres.");
  return String(senha);
}
function validarEmail(valor: string) {
  const e = String(valor || "").trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/.test(e)) throw new Erro(400, "Informe um e-mail válido do Gmail (ex.: nome@gmail.com).");
  return e;
}
const final = (chave?: string) => (chave ? `••••${chave.slice(-4)}` : "");

// ----- configuração por módulo: e-mail, chaves de API e domínio ficam na área (schema) de cada um -----
const SITES: Record<string, { area: string; repo: string; padrao: string }> = {
  bk: { area: "equipe", repo: "bkservicoss/bkservicoss.github.io", padrao: "bkservicoss.github.io" },
  storyworks: { area: "storyworks", repo: "bkservicoss/bkstoryworks-site", padrao: "bkservicoss.github.io/bkstoryworks-site" },
  webbuilder: { area: "webbuilder", repo: "bkservicoss/bkwebbuilder-site", padrao: "bkservicoss.github.io/bkwebbuilder-site" },
};
function site(modulo: unknown) {
  const s = SITES[String(modulo || "bk")];
  if (!s) throw new Erro(400, "Módulo inválido.");
  return s;
}
/** Cliente apontado para a área do módulo (para ler e gravar os segredos dele). */
const areaDe = (db: any, modulo: unknown): any => db.schema(site(modulo).area);
const DOMINIO = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Ações sensíveis só com a sessão confirmada pelo autenticador (nível aal2 do Supabase). */
function exigirDoisFatores(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  try {
    const base = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const dados = JSON.parse(atob(base + "=".repeat((4 - (base.length % 4)) % 4)));
    if (dados.aal === "aal2") return;
  } catch { /* cai no erro abaixo */ }
  throw new Erro(403, "Confirme com o código do autenticador BK Serviços para continuar.");
}

async function github(token: string, metodo: string, corpo?: unknown, repo = SITES.bk.repo) {
  const r = await fetch(`https://api.github.com/repos/${repo}/pages`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "bk-equipe" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  if (!r.ok) {
    let msg = texto.slice(0, 200);
    try { msg = JSON.parse(texto).message || msg; } catch { /* texto puro */ }
    if (r.status === 401) throw new Erro(400, "O token do GitHub foi recusado (vencido ou revogado). Gere outro.");
    if (r.status === 403 || r.status === 404) throw new Erro(400, `O token do GitHub não tem permissão de Pages no ${repo}. (${msg})`);
    throw new Erro(400, `O GitHub recusou: ${msg}`);
  }
  return texto ? JSON.parse(texto) : {};
}

function resumoPages(p: Record<string, any>) {
  return {
    dominio: p.cname || "",
    endereco: p.html_url || "",
    https_obrigatorio: !!p.https_enforced,
    certificado: p.https_certificate?.state || "",
    status: p.status || "",
  };
}

// ----- equipes do banco integrado: um login por pessoa, um nível por equipe -----
const EQUIPES: Record<string, { area: string; niveis: string[]; temEmail: boolean }> = {
  bk: { area: "equipe", niveis: ["administrador", "escritor", "treinador", "financeiro", "vendedor"], temEmail: true },
  storyworks: { area: "storyworks", niveis: ["administrador", "escritor", "treinador", "financeiro", "vendedor"], temEmail: true },
  webbuilder: { area: "webbuilder", niveis: ["administrador", "desenvolvedor", "modelista", "financeiro", "vendedor"], temEmail: false },
};

function lerNiveis(bruto: unknown, parcial = false): Record<string, string | null> {
  const n = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
  const saida: Record<string, string | null> = {};
  for (const [k, eq] of Object.entries(EQUIPES)) {
    if (parcial && !(k in n)) continue;
    const v = n[k] ? String(n[k]) : null;
    if (v && !eq.niveis.includes(v)) throw new Erro(400, `Nível inválido na equipe ${k}.`);
    saida[k] = v;
  }
  return saida;
}

/** Grava (ou tira) a pessoa de cada equipe, no perfis da área correspondente. */
async function aplicarEquipes(db: any, pessoa: { user_id: string; nome: string; login: string; email: string | null }, niveis: Record<string, string | null>, clienteId?: number | null) {
  for (const [k, nivel] of Object.entries(niveis)) {
    const eq = EQUIPES[k];
    const tabela = db.schema(eq.area).from("perfis");
    if (!nivel) {
      const { error } = await tabela.delete().eq("user_id", pessoa.user_id);
      if (error) throw new Erro(400, error.message);
      continue;
    }
    const linha: Record<string, unknown> = { user_id: pessoa.user_id, nome: pessoa.nome, login: pessoa.login, nivel, ativo: true };
    if (eq.temEmail) linha.email = pessoa.email;
    if (k === "bk" && clienteId !== undefined) linha.cliente_id = clienteId || null;
    const { error } = await tabela.upsert(linha, { onConflict: "user_id" });
    if (error) throw new Erro(400, error.message);
  }
}

async function pessoaDaBK(db: any, userId: string) {
  const { data } = await db.from("pessoas").select("*").eq("user_id", String(userId || "")).maybeSingle();
  if (!data) throw new Erro(404, "Membro não encontrado.");
  return data;
}

servir({
  // Cria o primeiro administrador com o código de instalação (só funciona uma vez).
  // Ele entra como administrador em todas as equipes (BK, Storyworks e WebBuilder).
  async primeiro_admin(_req, c, db) {
    const { count } = await db.from("perfis").select("user_id", { count: "exact", head: true }).eq("nivel", "administrador");
    if (count) throw new Erro(403, "O administrador já foi criado.");
    const seg = await lerSegredos(db);
    if (!seg.codigo_instalacao || c.codigo !== seg.codigo_instalacao) throw new Erro(403, "Código de instalação inválido.");
    const login = validarLogin(c.login);
    const { data, error } = await db.auth.admin.createUser({ email: email(login), password: validarSenha(c.senha), email_confirm: true });
    if (error) throw new Erro(400, error.message);
    const pessoa = { user_id: data.user.id, nome: String(c.nome || login).slice(0, 80), login, email: null };
    await db.from("pessoas").insert(pessoa);
    await aplicarEquipes(db, pessoa, { bk: "administrador", storyworks: "administrador", webbuilder: "administrador" });
    await db.from("segredos").delete().eq("chave", "codigo_instalacao");
    return { ok: true };
  },

  async registrar_acesso(req, _c, db) {
    const p = await usuarioAtual(req, db);
    await db.from("perfis").update({ ultimo_acesso: new Date().toISOString() }).eq("user_id", p.user_id);
    return { ok: true };
  },

  // Membros de todas as equipes, com o nível em cada uma.
  async listar_usuarios(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const { data: pessoas, error } = await db.from("pessoas").select("*").order("nome");
    if (error) throw new Erro(400, error.message);
    const por: Record<string, Record<string, any>> = {};
    for (const [k, eq] of Object.entries(EQUIPES)) {
      const { data } = await db.schema(eq.area).from("perfis").select("*");
      por[k] = Object.fromEntries((data || []).map((p: any) => [p.user_id, p]));
    }
    const usuarios = (pessoas || []).map((p: any) => {
      const niveis = Object.fromEntries(Object.keys(EQUIPES).map((k) => [k, por[k][p.user_id]?.nivel || null]));
      const acessos = Object.keys(EQUIPES).map((k) => por[k][p.user_id]?.ultimo_acesso).filter(Boolean).sort();
      return { ...p, niveis, cliente_id: por.bk[p.user_id]?.cliente_id || null, ultimo_acesso: acessos.at(-1) || null };
    });
    return { usuarios };
  },

  async criar_usuario(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const login = validarLogin(c.login);
    const contato = validarEmail(c.email);
    const niveis = lerNiveis(c.niveis);
    if (!Object.values(niveis).some(Boolean)) throw new Erro(400, "Marque pelo menos uma equipe para o membro.");
    const { data: igual } = await db.from("pessoas").select("user_id").eq("email", contato);
    if ((igual || []).length) throw new Erro(400, "Esse e-mail já está em outro membro.");
    const { data, error } = await db.auth.admin.createUser({ email: email(login), password: validarSenha(c.senha), email_confirm: true });
    if (error) throw new Erro(400, error.message.includes("already") ? "Esse login já existe." : error.message);
    const pessoa = { user_id: data.user.id, nome: String(c.nome || login).slice(0, 80), login, email: contato };
    try {
      const { error: e2 } = await db.from("pessoas").insert(pessoa);
      if (e2) throw new Erro(400, e2.message);
      await aplicarEquipes(db, pessoa, niveis, c.cliente_id || null);
    } catch (e) {
      await db.auth.admin.deleteUser(data.user.id);
      throw e;
    }
    return { ok: true };
  },

  async atualizar_usuario(req, c, db) {
    const eu = await usuarioAtual(req, db);
    exigir(eu, "administrador");
    const atual = await pessoaDaBK(db, c.user_id);
    const mudancas: Record<string, unknown> = {};
    if (c.nome !== undefined) mudancas.nome = String(c.nome).slice(0, 80);
    if (c.email !== undefined) {
      mudancas.email = validarEmail(c.email);
      const { data: igual } = await db.from("pessoas").select("user_id").eq("email", mudancas.email);
      if ((igual || []).some((p: { user_id: string }) => p.user_id !== c.user_id)) throw new Erro(400, "Esse e-mail já está em outro membro.");
    }
    if (c.ativo !== undefined) mudancas.ativo = !!c.ativo;
    const niveis = c.niveis !== undefined ? lerNiveis(c.niveis, true) : {};
    if (c.user_id === eu.user_id && (mudancas.ativo === false || ("bk" in niveis && niveis.bk !== "administrador"))) {
      throw new Erro(400, "Você não pode tirar seu próprio acesso de administrador da BK.");
    }
    if (Object.keys(mudancas).length) {
      const { error } = await db.from("pessoas").update(mudancas).eq("user_id", c.user_id);
      if (error) throw new Erro(400, error.message);
    }
    const pessoa = { ...atual, ...mudancas };
    // nome, e-mail e situação acompanham a pessoa em todas as equipes de que ela já participa
    for (const [k, eq] of Object.entries(EQUIPES)) {
      const campos: Record<string, unknown> = {};
      if (mudancas.nome !== undefined) campos.nome = mudancas.nome;
      if (mudancas.email !== undefined && eq.temEmail) campos.email = mudancas.email;
      if (mudancas.ativo !== undefined) campos.ativo = mudancas.ativo;
      if (k === "bk" && c.cliente_id !== undefined) campos.cliente_id = c.cliente_id || null;
      if (Object.keys(campos).length) await db.schema(eq.area).from("perfis").update(campos).eq("user_id", c.user_id);
    }
    if (Object.keys(niveis).length) await aplicarEquipes(db, pessoa, niveis, c.cliente_id);
    if (c.ativo !== undefined) {
      await db.auth.admin.updateUserById(c.user_id, { ban_duration: c.ativo ? "none" : "876000h" });
    }
    return { ok: true };
  },

  async redefinir_senha(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    await pessoaDaBK(db, c.user_id);
    const { error } = await db.auth.admin.updateUserById(c.user_id, { password: validarSenha(c.senha) });
    if (error) throw new Erro(400, error.message);
    return { ok: true };
  },

  async excluir_usuario(req, c, db) {
    const eu = await usuarioAtual(req, db);
    exigir(eu, "administrador");
    if (c.user_id === eu.user_id) throw new Erro(400, "Você não pode excluir o próprio usuário.");
    await pessoaDaBK(db, c.user_id);
    const { error } = await db.auth.admin.deleteUser(c.user_id); // apaga a pessoa e os perfis de todas as equipes
    if (error) throw new Erro(400, error.message);
    return { ok: true };
  },

  // ----- IA: provedor, modelo e chave (a chave nunca volta para o site, só o final) -----
  async ia_config_ler(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(areaDe(db, c.modulo));
    return {
      provedor: s.ia_provedor || "gemini",
      modelo_gemini: s.ia_modelo_gemini || "", modelo_anthropic: s.ia_modelo_anthropic || "",
      chave_gemini: final(s.ia_chave_gemini), chave_anthropic: final(s.ia_chave_anthropic),
    };
  },

  async ia_config_salvar(req, c, dbBK) {
    exigir(await usuarioAtual(req, dbBK), "administrador");
    const db = areaDe(dbBK, c.modulo);
    if (c.provedor !== undefined) {
      if (!["gemini", "anthropic"].includes(c.provedor)) throw new Erro(400, "Provedor inválido.");
      await gravarSegredo(db, "ia_provedor", c.provedor);
    }
    for (const p of ["gemini", "anthropic"]) {
      if (c[`chave_${p}`]) await gravarSegredo(db, `ia_chave_${p}`, String(c[`chave_${p}`]).trim());
      if (c[`modelo_${p}`] !== undefined) await gravarSegredo(db, `ia_modelo_${p}`, String(c[`modelo_${p}`]).trim());
    }
    return { ok: true };
  },

  // ----- domínio do site de cada módulo (GitHub Pages) -----
  async dominio_ler(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const st = site(c.modulo);
    const s = await lerSegredos(areaDe(db, c.modulo));
    const base = { padrao: st.padrao, repositorio: st.repo, token: final(s.github_token_pages), dominio_salvo: s.site_dominio || "" };
    if (!s.github_token_pages) return { ...base, pages: null };
    try { return { ...base, pages: resumoPages(await github(s.github_token_pages, "GET", undefined, st.repo)) }; }
    catch (e) { return { ...base, pages: null, erro: (e as Error).message }; }
  },

  async dominio_trocar(req, c, dbBK) {
    exigir(await usuarioAtual(req, dbBK), "administrador");
    exigirDoisFatores(req);
    const st = site(c.modulo), db = areaDe(dbBK, c.modulo);
    if (c.token) await gravarSegredo(db, "github_token_pages", String(c.token).trim());
    const s = await lerSegredos(db);
    if (!s.github_token_pages) throw new Erro(400, "Salve antes o token do GitHub com permissão de Pages.");
    const dominio = String(c.dominio || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (dominio && !DOMINIO.test(dominio)) throw new Erro(400, "Domínio inválido. Use só o endereço, por exemplo: bkservicoss.com.br");
    if (dominio.endsWith("github.io")) throw new Erro(400, "Esse já é o endereço padrão. Para voltar a ele, use Remover domínio próprio.");
    await github(s.github_token_pages, "PUT", { cname: dominio || null }, st.repo);
    await gravarSegredo(db, "site_dominio", dominio);
    return { ok: true, pages: resumoPages(await github(s.github_token_pages, "GET", undefined, st.repo)) };
  },

  async dominio_https(req, c, dbBK) {
    exigir(await usuarioAtual(req, dbBK), "administrador");
    exigirDoisFatores(req);
    const st = site(c.modulo);
    const s = await lerSegredos(areaDe(dbBK, c.modulo));
    if (!s.github_token_pages) throw new Erro(400, "Salve antes o token do GitHub.");
    const atual = await github(s.github_token_pages, "GET", undefined, st.repo);
    if (!atual.cname) throw new Erro(400, "Não há domínio próprio configurado.");
    await github(s.github_token_pages, "PUT", { cname: atual.cname, https_enforced: true }, st.repo).catch((e) => {
      throw new Erro(400, `O GitHub ainda não liberou o HTTPS (o certificado pode levar até 24 h depois do DNS). ${e.message}`);
    });
    return { ok: true, pages: resumoPages(await github(s.github_token_pages, "GET", undefined, st.repo)) };
  },

  // ----- e-mail dos pedidos de orçamento de cada site -----
  async email_ler(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(areaDe(db, c.modulo));
    return {
      destino: s.orcamento_email || "", provedor: s.email_provedor || "brevo",
      remetente: s.email_remetente || "", remetente_resend: s.email_remetente_resend || "onboarding@resend.dev",
      chave_brevo: final(s.email_chave_brevo), chave_resend: final(s.email_chave_resend),
    };
  },

  async email_salvar(req, c, dbBK) {
    exigir(await usuarioAtual(req, dbBK), "administrador");
    const db = areaDe(dbBK, c.modulo);
    const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
    if (c.destino !== undefined) {
      const d = String(c.destino).trim().toLowerCase();
      if (!EMAIL.test(d)) throw new Erro(400, "E-mail de destino inválido.");
      await gravarSegredo(db, "orcamento_email", d);
    }
    if (c.provedor !== undefined) {
      if (!["brevo", "resend"].includes(c.provedor)) throw new Erro(400, "Serviço de envio inválido.");
      await gravarSegredo(db, "email_provedor", c.provedor);
    }
    for (const [campo, chave] of [["remetente", "email_remetente"], ["remetente_resend", "email_remetente_resend"]]) {
      if (c[campo]) {
        const v = String(c[campo]).trim().toLowerCase();
        if (!EMAIL.test(v)) throw new Erro(400, "E-mail do remetente inválido.");
        await gravarSegredo(db, chave, v);
      }
    }
    for (const p of ["brevo", "resend"]) if (c[`chave_${p}`]) await gravarSegredo(db, `email_chave_${p}`, String(c[`chave_${p}`]).trim().slice(0, 300));
    return { ok: true };
  },

  async email_testar(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(areaDe(db, c.modulo));
    const para = s.orcamento_email || "";
    if (!para) throw new Erro(400, "Informe o e-mail que recebe os orçamentos.");
    const provedor = s.email_provedor || "brevo";
    const chave = s[`email_chave_${provedor}`];
    if (!chave) throw new Erro(400, "Salve a chave do serviço de envio antes de testar.");
    const assunto = "Teste · avisos de orçamento da BK Serviços & Sistemas";
    const texto = "Se você recebeu este e-mail, os avisos de orçamento deste site estão funcionando.\n\nBK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas";
    const r = provedor === "brevo"
      ? await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST", headers: { "api-key": chave, "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: { name: "BK Serviços & Sistemas", email: s.email_remetente || "" }, to: [{ email: para }], subject: assunto, textContent: texto }),
      })
      : await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: `BK Serviços & Sistemas <${s.email_remetente_resend || "onboarding@resend.dev"}>`, to: [para], subject: assunto, text: texto }),
      });
    if (!r.ok) throw new Erro(400, `${provedor === "brevo" ? "Brevo" : "Resend"} recusou (${r.status}): ${(await r.text()).slice(0, 200)}`);
    return { ok: true, para };
  },
});
