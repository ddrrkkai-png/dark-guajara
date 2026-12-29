import { NextResponse, type NextRequest } from "next/server";
import { searchNeighborhoods, searchStreets } from "@/lib/catalog";
import { isSupabaseConfigured } from "@/lib/env";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";

const KIND_LABEL: Record<string, string> = {
  bairro: "Bairro",
  aldeia_indigena: "Aldeia indígena",
  comunidade: "Comunidade",
  localidade_rural: "Localidade rural",
  distrito_ou_generico: "Distrito/localidade",
};

/**
 * Busca no catálogo oficial. Com Supabase conectado, lê das tabelas
 * (RLS permite leitura do catálogo a usuários autenticados) e devolve os
 * IDs reais. Sem Supabase, usa o catálogo empacotado (mesma fonte IBGE)
 * só para pré-visualização, sem IDs.
 */
export async function GET(request: NextRequest) {
  const limit = rateLimit(clientKey(request, "address-search"), 120, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Muitas buscas. Aguarde um instante." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  const q = (searchParams.get("q") ?? "").slice(0, 80);
  const neighborhood = searchParams.get("neighborhood") ?? "";

  if (isSupabaseConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Entre para buscar endereços." }, { status: 401 });
    }
    if (type === "neighborhood") {
      let query = supabase
        .from("neighborhoods")
        .select("id,name,kind,address_count")
        .eq("municipality_ibge_code", "1100106")
        .order("address_count", { ascending: false })
        .limit(8);
      if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
      const { data } = await query;
      return NextResponse.json({
        results: (data ?? []).map((n) => ({
          id: n.id,
          name: n.name,
          detail: KIND_LABEL[n.kind] ?? "Localidade",
        })),
      });
    }
    if (type === "street" && neighborhood) {
      const { data: hood } = await supabase
        .from("neighborhoods")
        .select("id")
        .eq("municipality_ibge_code", "1100106")
        .eq("name", neighborhood)
        .maybeSingle();
      if (!hood) return NextResponse.json({ results: [] });
      let query = supabase
        .from("streets")
        .select("id,name,address_count")
        .eq("neighborhood_id", hood.id)
        .order("address_count", { ascending: false })
        .limit(10);
      if (q) query = query.ilike("name", `%${q.replace(/[%_]/g, "")}%`);
      const { data } = await query;
      return NextResponse.json({
        results: (data ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          detail: `${s.address_count} endereços no IBGE`,
        })),
      });
    }
    return NextResponse.json({ results: [] });
  }

  if (type === "neighborhood") {
    return NextResponse.json({
      results: searchNeighborhoods(q).map((n) => ({
        id: null,
        name: n.name,
        detail: KIND_LABEL[n.kind] ?? "Localidade",
      })),
    });
  }
  if (type === "street" && neighborhood) {
    return NextResponse.json({
      results: searchStreets(neighborhood, q).map((s) => ({
        id: null,
        name: s.name,
        detail: `${s.address_count} endereços no IBGE`,
      })),
    });
  }
  return NextResponse.json({ results: [] });
}
