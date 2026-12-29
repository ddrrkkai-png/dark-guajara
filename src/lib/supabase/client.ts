import { createBrowserClient } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "@/lib/env";

/** Cliente do navegador: só URL + chave publicável. RLS protege os dados. */
export function createClient() {
  return createBrowserClient(supabaseUrl, supabasePublishableKey);
}
