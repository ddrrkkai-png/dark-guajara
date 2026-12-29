export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Sem as variáveis do Supabase o app abre em pré-visualização visual
 * claramente rotulada. Nenhuma conta real é criada nesse modo e nenhum
 * dado de perfil é salvo — é só para o Vanderson testar as telas.
 */
export const isSupabaseConfigured =
  supabaseUrl.startsWith("https://") &&
  supabasePublishableKey.length > 20 &&
  !supabaseUrl.includes("SEU-PROJETO");
