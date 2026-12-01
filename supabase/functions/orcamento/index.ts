// Orçamentos da landing page: recebe o formulário (público), grava no banco e avisa por e-mail.
// O administrador troca o e-mail de destino, o provedor (Brevo ou Resend) e a chave pelo app.
import { servir, Erro, usuarioAtual, exigir, lerSegredos, gravarSegredo } from "./comum.ts";

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
const LIMITE_HORA_POR_ORIGEM = 3;
const LIMITE_DIA_TOTAL = 60;

const limpar = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
const html = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const final = (v?: string) => (v ? `••••${v.slice(-4)}` : "");

async function hashOrigem(req: Request): Promise<string> {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "desconhecido";
  const dados = new TextEncoder().encode(`bks-orcamento:${ip}`);
  const h = await crypto.subtle.digest("SHA-256", dados);
  return Array.from(new Uint8Array(h)).slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Mensagem = { para: string; assunto: string; html: string; texto: string; responderPara?: { email: string; nome: string } };

async function enviarEmail(s: Record<string, string>, m: Mensagem) {
  const provedor = s.email_provedor || "brevo";
  const chave = s[`email_chave_${provedor}`];
  if (!chave) throw new Error("Chave do provedor de e-mail não configurada.");
  if (provedor === "brevo") {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": chave, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "BK Serviços & Sistemas", email: s.email_remetente || "bkservicoss@gmail.com" },
        to: [{ email: m.para }],
        replyTo: m.responderPara ? { email: m.responderPara.email, name: m.responderPara.nome } : undefined,
        subject: m.assunto, htmlContent: m.html, textContent: m.texto,
      }),
    });
    if (!r.ok) throw new Error(`Brevo recusou (${r.status}): ${(await r.text()).slice(0, 200)}`);
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: `BK Serviços & Sistemas <${s.email_remetente_resend || "onboarding@resend.dev"}>`,
      to: [m.para],
      reply_to: m.responderPara?.email,
      subject: m.assunto, html: m.html, text: m.texto,
    }),
  });
  if (!r.ok) throw new Error(`Resend recusou (${r.status}): ${(await r.text()).slice(0, 200)}`);
}

function montarEmail(o: Record<string, any>, id: number): Omit<Mensagem, "para"> {
  const linhas: [string, string][] = [
    ["Nome", o.nome], ["E-mail", o.email], ["Discord", o.discord], ["WhatsApp", o.whatsapp],
    ["Serviço", o.servico], ["Tipo de cliente", o.cenario], ["Empresa ou projeto", o.servidor], ["Prazo desejado", o.prazo],
    ["Adicionais", (o.adicionais || []).join(", ")],
  ].filter(([, v]) => v) as [string, string][];
  const corpo = `
  <div style="font-family:Georgia,serif;background:#EFE6D2;padding:24px;color:#1A1A1A">
    <div style="max-width:600px;margin:0 auto;background:#fff;border:1px solid #E47800;border-radius:6px;overflow:hidden">
      <div style="background:#1A1A1A;color:#A85400;padding:16px 22px;font-size:18px;letter-spacing:2px">BK SERVIÇOS & SISTEMAS · NOVO ORÇAMENTO Nº ${id}</div>
      <div style="padding:20px 22px">
        <table style="width:100%;border-collapse:collapse;font-size:15px">
          ${linhas.map(([k, v]) => `<tr><td style="padding:6px 8px;color:#A85400;white-space:nowrap;vertical-align:top"><b>${k}</b></td><td style="padding:6px 8px">${html(v)}</td></tr>`).join("")}
        </table>
        <h3 style="color:#A85400;margin:18px 0 6px">O que a pessoa quer</h3>
        <p style="white-space:pre-wrap;line-height:1.5;margin:0">${html(o.descricao)}</p>
        <p style="margin-top:22px;font-size:13px;color:#6b5a44">Responda este e-mail para falar direto com ${html(o.nome)}. O pedido também está em Administrativo → Orçamentos, na Área da Equipe.</p>
      </div>
      <div style="background:#1A1A1A;color:#5E5850;padding:10px 22px;font-size:12px">BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas</div>
    </div>
  </div>`;
  const texto = `Novo orçamento nº ${id}\n\n${linhas.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nO que a pessoa quer:\n${o.descricao}\n\nBK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas`;
  return { assunto: `Orçamento nº ${id} · ${o.servico} · ${o.nome}`, html: corpo, texto, responderPara: { email: o.email, nome: o.nome } };
}

servir({
  // Público: chamado pela landing page.
  async enviar(req, c, db) {
    if (c.site) throw new Erro(400, "Não foi possível enviar."); // campo isca: só robôs preenchem
    if (!c.aceite) throw new Erro(400, "Confirme que concorda com o uso dos seus dados para receber o orçamento.");
    const o = {
      nome: limpar(c.nome, 100), email: limpar(c.email, 200).toLowerCase(),
      discord: limpar(c.discord, 60) || null, whatsapp: limpar(c.whatsapp, 30) || null,
      servico: limpar(c.servico, 120), cenario: limpar(c.cenario, 60) || null,
      servidor: limpar(c.servidor, 120) || null, prazo: limpar(c.prazo, 60) || null,
      adicionais: (Array.isArray(c.adicionais) ? c.adicionais : []).slice(0, 6).map((a: unknown) => limpar(a, 60)).filter(Boolean),
      descricao: limpar(c.descricao, 4000),
    };
    if (o.nome.length < 2) throw new Erro(400, "Informe seu nome.");
    if (!EMAIL.test(o.email)) throw new Erro(400, "Informe um e-mail válido.");
    if (!o.servico) throw new Erro(400, "Escolha o serviço ou plano.");
    if (o.descricao.length < 30) throw new Erro(400, "Conte um pouco mais sobre o que você quer (pelo menos 30 caracteres).");

    const origem = await hashOrigem(req);
    const umaHora = new Date(Date.now() - 3600_000).toISOString();
    const umDia = new Date(Date.now() - 86400_000).toISOString();
    const [{ count: daOrigem }, { count: total }] = await Promise.all([
      db.from("orcamentos").select("id", { count: "exact", head: true }).eq("origem", origem).gte("criado_em", umaHora),
      db.from("orcamentos").select("id", { count: "exact", head: true }).gte("criado_em", umDia),
    ]);
    if ((daOrigem ?? 0) >= LIMITE_HORA_POR_ORIGEM) throw new Erro(429, "Você já enviou alguns pedidos agora há pouco. Tente de novo mais tarde.");
    if ((total ?? 0) >= LIMITE_DIA_TOTAL) throw new Erro(429, "Recebemos muitos pedidos hoje. Tente de novo amanhã.");

    const { data: reg, error } = await db.from("orcamentos").insert({ ...o, origem }).select("id").single();
    if (error) throw new Erro(500, error.message);

    const s = await lerSegredos(db);
    try {
      await enviarEmail(s, { para: s.orcamento_email || "bkservicoss@gmail.com", ...montarEmail(o, reg.id) });
      await db.from("orcamentos").update({ email_enviado: true }).eq("id", reg.id);
    } catch (e) {
      console.error(e);
      await db.from("orcamentos").update({ erro_email: String((e as Error).message).slice(0, 300) }).eq("id", reg.id);
    }
    return { ok: true, numero: reg.id };
  },

  // Administrador: configuração do aviso por e-mail.
  async config_ler(req, _c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    const s = await lerSegredos(db);
    return {
      destino: s.orcamento_email || "bkservicoss@gmail.com",
      provedor: s.email_provedor || "brevo",
      remetente: s.email_remetente || "bkservicoss@gmail.com",
      remetente_resend: s.email_remetente_resend || "onboarding@resend.dev",
      chave_brevo: final(s.email_chave_brevo), chave_resend: final(s.email_chave_resend),
    };
  },

  async config_salvar(req, c, db) {
    exigir(await usuarioAtual(req, db), "administrador");
    if (c.destino !== undefined) {
      const d = limpar(c.destino, 200).toLowerCase();
      if (!EMAIL.test(d)) throw new Erro(400, "E-mail de destino inválido.");
      await gravarSegredo(db, "orcamento_email", d);
    }
    if (c.provedor !== undefined) {
      if (!["brevo", "resend"].includes(c.provedor)) throw new Erro(400, "Provedor inválido.");
      await gravarSegredo(db, "email_provedor", c.provedor);
    }
    for (const [campo, chave] of [["remetente", "email_remetente"], ["remetente_resend", "email_remetente_resend"]]) {
      if (c[campo]) {
        const v = limpar(c[campo], 200).toLowerCase();
        if (!EMAIL.test(v)) throw new Erro(400, "E-mail do remetente inválido.");
        await gravarSegredo(db, chave, v);
      }
    }
    for (const p of ["brevo", "resend"]) if (c[`chave_${p}`]) await gravarSegredo(db, `email_chave_${p}`, limpar(c[`chave_${p}`], 300));
    return { ok: true };
  },

  async testar(req, _c, db) {
    const perfil = await usuarioAtual(req, db);
    exigir(perfil, "administrador");
    const s = await lerSegredos(db);
    const para = s.orcamento_email || "bkservicoss@gmail.com";
    try {
      await enviarEmail(s, {
        para, assunto: "Teste · avisos de orçamento da BK Serviços & Sistemas",
        html: `<p style="font-family:Georgia,serif">Se você recebeu este e-mail, os avisos de orçamento da landing page estão funcionando.</p><p style="font-family:Georgia,serif;color:#A85400">BK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas</p>`,
        texto: "Se você recebeu este e-mail, os avisos de orçamento da landing page estão funcionando.\n\nBK Serviços & Sistemas · Serviços, Sistemas e Soluções Tecnológicas",
      });
    } catch (e) { throw new Erro(400, (e as Error).message); }
    return { ok: true, para };
  },
});
