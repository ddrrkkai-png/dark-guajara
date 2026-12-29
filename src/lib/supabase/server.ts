import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/**
 * Cliente do servidor com a sessão do usuário (cookies httpOnly gerenciados
 * pelo @supabase/ssr). Usa a MESMA chave publicável: o servidor não tem
 * privilégio especial, então o RLS vale também aqui. A chave secreta
 * do Supabase não existe neste projeto — de propósito.
 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Component sem permissão de escrita: o proxy renova a sessão.
        }
      },
    },
  });
}
