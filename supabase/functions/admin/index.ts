// Edge Function "admin": primeiro acesso, usuários, configuração da IA e domínio do site (com 2FA).
import { Erro, exigir, exigirDoSistema, gravarSegredo, lerSegredos, servir, usuarioAtual } from "./comum.ts";

const NIVEIS = ["administrador", "escritor", "treinador", "financeiro"];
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
async function emailLivre(db: any, email: string, exceto?: string) {
  const { data } = await db.from("perfis").select("user_id").eq("email", email);
  if ((data || []).some((p: { user_id: string }) => p.user_id !== exceto)) throw new Erro(400, "Esse e-mail já está em outro usuário.");
}
function validarNivel(nivel: string) {
  if (!NIVEIS.includes(nivel)) throw new Erro(400, "Nível inválido.");
  return nivel;
}
const final = (chave?: string) => (chave ? `••••${chave.slice(-4)}` : "");

// ----- domínio do site (GitHub Pages do repositório público) -----
const REPO_SITE = "bkservicoss/bkservicoss.github.io";
const ENDERECO_PADRAO = "bkservicoss.github.io";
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

async function github(token: string, metodo: string, corpo?: unknown) {
  const r = await fetch(`https://api.github.com/repos/${REPO_SITE}/pages`, {
    method: metodo,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "bk-equipe" },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  if (!r.ok) {
    let msg = texto.slice(0, 200);
    try { msg = JSON.parse(texto).message || msg; } catch { /* texto puro */ }
    if (r.status === 401) throw new Erro(400, "O token do GitHub foi recusado (vencido ou revogado). Gere outro.");
    if (r.status === 403 || r.status === 404) throw new Erro(400, `O token do GitHub não tem permissão de Pages no ${REPO_SITE}. (${msg})`);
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

servir({
  // Cria o primeiro administrador com o código de instalação (só funciona uma vez).
  async primeiro_admin(_req, c, db) {
    const { count } = await db.from("perfis").select("user_id", { count: "exact", head: true }).eq("nivel", "administrador");
    if (count) throw new Erro(403, "O administrador já foi criado.");
    const seg = await lerSegredos(db);
    if (!seg.codigo_instalacao || c.codigo !== seg.codigo_instalacao) throw new Erro(403, "Código de instalação inválido.");
    const login = validarLogin(c.login);
    const { data, error } = await db.auth.admin.createUser({ email: email(login), password: validarSenha(c.senha), email_confirm: true });
    if (error) throw new Erro(400, error.message);
    await db.from("perfis").insert({ user_id: data.user.id, nome: String(c.nome || login).slice(0, 80), login, nivel: "administrador" });
    await db.from("segredos").delete().eq("chave", "codigo_instalacao");
    return { ok: true };
  },

  async registrar_acesso(req, _c, db) {
    const p = await usuarioAtual(req, db);
    await db.from("perfis").update({ ultimo_acesso: new Date().toISOString() }).eq("user_id", p.user_id);
    return { ok: true };
  },

  async listar_usuarios(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const { data } = await db.from("perfis").select("*").order("nome");
    return { usuarios: data };
  },

  async criar_usuario(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const login = validarLogin(c.login);
    const contato = validarEmail(c.email);
    await emailLivre(db, contato);
    const { data, error } = await db.auth.admin.createUser({ email: email(login), password: validarSenha(c.senha), email_confirm: true });
    if (error) throw new Erro(400, error.message.includes("already") ? "Esse login já existe." : error.message);
    const { error: e2 } = await db.from("perfis").insert({
      user_id: data.user.id, nome: String(c.nome || login).slice(0, 80), login, nivel: validarNivel(c.nivel),
      cliente_id: c.cliente_id || null, email: contato,
    });
    if (e2) { await db.auth.admin.deleteUser(data.user.id); throw new Erro(400, e2.message); }
    return { ok: true };
  },

  async atualizar_usuario(req, c, db) {
    const eu = await usuarioAtual(req, db);
    exigir(eu, "administrador");
    const mudancas: Record<string, unknown> = {};
    if (c.nome !== undefined) mudancas.nome = String(c.nome).slice(0, 80);
    if (c.nivel !== undefined) mudancas.nivel = validarNivel(c.nivel);
    if (c.ativo !== undefined) mudancas.ativo = !!c.ativo;
    if (c.cliente_id !== undefined) mudancas.cliente_id = c.cliente_id || null;
    if (c.email !== undefined) {
      mudancas.email = validarEmail(c.email);
      await emailLivre(db, mudancas.email as string, c.user_id);
    }
    if (c.user_id === eu.user_id && (mudancas.nivel && mudancas.nivel !== "administrador" || mudancas.ativo === false)) {
      throw new Erro(400, "Você não pode tirar seu próprio acesso de administrador.");
    }
    await exigirDoSistema(db, c.user_id);
    const { error } = await db.from("perfis").update(mudancas).eq("user_id", c.user_id);
    if (error) throw new Erro(400, error.message);
    if (c.ativo !== undefined) {
      await db.auth.admin.updateUserById(c.user_id, { ban_duration: c.ativo ? "none" : "876000h" });
    }
    return { ok: true };
  },

  async redefinir_senha(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    await exigirDoSistema(db, c.user_id);
    const { error } = await db.auth.admin.updateUserById(c.user_id, { password: validarSenha(c.senha) });
    if (error) throw new Erro(400, error.message);
    return { ok: true };
  },

  async excluir_usuario(req, c, db) {
    const eu = await usuarioAtual(req, db);
    exigir(eu, "administrador");
    if (c.user_id === eu.user_id) throw new Erro(400, "Você não pode excluir o próprio usuário.");
    await exigirDoSistema(db, c.user_id);
    const { error } = await db.auth.admin.deleteUser(c.user_id);
    if (error) throw new Erro(400, error.message);
    return { ok: true };
  },

  // ----- IA: provedor, modelo e chave (a chave nunca volta para o site, só o final) -----
  async ia_config_ler(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(db);
    return {
      provedor: s.ia_provedor || "gemini",
      modelo_gemini: s.ia_modelo_gemini || "", modelo_anthropic: s.ia_modelo_anthropic || "",
      chave_gemini: final(s.ia_chave_gemini), chave_anthropic: final(s.ia_chave_anthropic),
    };
  },

  async ia_config_salvar(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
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

  // ----- domínio do site -----
  async dominio_ler(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(db);
    const base = { padrao: ENDERECO_PADRAO, repositorio: REPO_SITE, token: final(s.github_token_pages), dominio_salvo: s.site_dominio || "" };
    if (!s.github_token_pages) return { ...base, pages: null };
    try { return { ...base, pages: resumoPages(await github(s.github_token_pages, "GET")) }; }
    catch (e) { return { ...base, pages: null, erro: (e as Error).message }; }
  },

  async dominio_trocar(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    exigirDoisFatores(req);
    if (c.token) await gravarSegredo(db, "github_token_pages", String(c.token).trim());
    const s = await lerSegredos(db);
    if (!s.github_token_pages) throw new Erro(400, "Salve antes o token do GitHub com permissão de Pages.");
    const dominio = String(c.dominio || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    if (dominio && !DOMINIO.test(dominio)) throw new Erro(400, "Domínio inválido. Use só o endereço, por exemplo: bkservicoss.com.br");
    if (dominio.endsWith("github.io")) throw new Erro(400, "Esse já é o endereço padrão. Para voltar a ele, use Remover domínio próprio.");
    await github(s.github_token_pages, "PUT", { cname: dominio || null });
    await gravarSegredo(db, "site_dominio", dominio);
    return { ok: true, pages: resumoPages(await github(s.github_token_pages, "GET")) };
  },

  async dominio_https(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    exigirDoisFatores(req);
    const s = await lerSegredos(db);
    if (!s.github_token_pages) throw new Erro(400, "Salve antes o token do GitHub.");
    const atual = await github(s.github_token_pages, "GET");
    if (!atual.cname) throw new Erro(400, "Não há domínio próprio configurado.");
    await github(s.github_token_pages, "PUT", { cname: atual.cname, https_enforced: true }).catch((e) => {
      throw new Erro(400, `O GitHub ainda não liberou o HTTPS (o certificado pode levar até 24 h depois do DNS). ${e.message}`);
    });
    return { ok: true, pages: resumoPages(await github(s.github_token_pages, "GET")) };
  },
});
