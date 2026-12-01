// Código comum às Edge Functions do app da BK Serviços & Sistemas.
// Cópia idêntica em admin/, ia/ e orcamento/ (o deploy envia cada pasta sozinha).
// Fonte: supabase/functions/_compartilhado/comum.ts; o teste confere que as cópias são iguais.
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export class Erro extends Error {
  constructor(public status: number, mensagem: string) { super(mensagem); }
}

export function resposta(dados: unknown, status = 200) {
  return new Response(JSON.stringify(dados), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Área (schema) deste sistema no banco integrado da BK Serviços & Sistemas.
export const AREA = "equipe";

export function servico(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    db: { schema: AREA },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type Perfil = { user_id: string; nome: string; login: string; nivel: string; ativo: boolean };

/** Confere o token do usuário logado e devolve o perfil ativo. */
export async function usuarioAtual(req: Request, db: SupabaseClient): Promise<Perfil> {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw new Erro(401, "Faça login para continuar.");
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new Erro(401, "Sessão expirada. Entre de novo.");
  const { data: perfil } = await db.from("perfis").select("*").eq("user_id", data.user.id).maybeSingle();
  if (!perfil || !perfil.ativo) throw new Erro(403, "Seu acesso não está liberado.");
  return perfil as Perfil;
}

/** No banco integrado, o login (auth) é um só para todos os sistemas: só mexe em usuário que tem perfil nesta área. */
export async function exigirDoSistema(db: SupabaseClient, userId: string) {
  const { data } = await db.from("perfis").select("user_id").eq("user_id", String(userId || "")).maybeSingle();
  if (!data) throw new Erro(404, "Usuário não encontrado neste sistema.");
}

export function exigir(perfil: Perfil, ...niveis: string[]) {
  if (!niveis.includes(perfil.nivel)) throw new Erro(403, "Seu nível de acesso não permite esta ação.");
}

export async function lerSegredos(db: SupabaseClient): Promise<Record<string, string>> {
  const { data } = await db.from("segredos").select("chave, valor");
  return Object.fromEntries((data || []).map((r) => [r.chave, r.valor]));
}

export async function gravarSegredo(db: SupabaseClient, chave: string, valor: string) {
  const { error } = await db.from("segredos").upsert({ chave, valor, atualizado_em: new Date().toISOString() });
  if (error) throw new Erro(500, error.message);
}

export function servir(acoes: Record<string, (req: Request, corpo: any, db: SupabaseClient) => Promise<unknown>>) {
  Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
    if (req.method !== "POST") return resposta({ erro: "Use POST." }, 405);
    try {
      const corpo = await req.json().catch(() => ({}));
      const acao = acoes[corpo?.acao];
      if (!acao) throw new Erro(400, "Ação desconhecida.");
      return resposta(await acao(req, corpo, servico()));
    } catch (e) {
      const status = e instanceof Erro ? e.status : 500;
      if (status === 500) console.error(e);
      return resposta({ erro: e instanceof Erro ? e.message : "Erro interno. Tente de novo." }, status);
    }
  });
}
