// Endereço do Supabase e chave PÚBLICA (publishable) do projeto da Área da Equipe.
// Sem login, o banco não entrega nada além dos textos do login (regras de RLS).
// Aqui só entra a chave pública. Chaves secretas do Supabase e de IA nunca vão para o site.
// Enquanto os dois campos estiverem vazios, a Área da Equipe mostra o aviso de "ainda não configurada".
export const SUPABASE_URL = 'https://nmrxdymgxqlgrgeizgso.supabase.co';
export const SUPABASE_CHAVE_PUBLICA = 'sb_publishable_oomuLRswW7UKZJQoE9Bu-g_ejRtVgZO';
// Banco integrado da BK Serviços & Sistemas (projeto nmrxdymgxqlgrgeizgso, sa-east-1).
// Cada sistema tem a sua área (schema) e só enxerga a dela. As Edge Functions e o bucket de imagens levam o mesmo prefixo.
export const AREA = 'equipe';
export const BUCKET = `${AREA}-site`;
