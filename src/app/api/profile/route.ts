import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { clientKey, rateLimit } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { profileSchema, validateProfileAddress } from "@/lib/validation/schemas";

/**
 * Salva o perfil. Defesas em camadas, nenhuma confiando no cliente:
 * 1) rate limit; 2) sessão válida via getUser(); 3) aal2 obrigatório;
 * 4) Zod no servidor; 5) bairro/rua conferidos no catálogo do banco;
 * 6) RLS no Postgres (só o dono, só com aal2) como última barreira.
 */
export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured) {
    return NextResponse.json(
      { error: "Supabase não conectado neste ambiente." },
      { status: 503 },
    );
  }
  const limit = rateLimit(clientKey(request, "profile"), 20, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Muitas tentativas. Aguarde um instante." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sessão expirada. Entre de novo." }, { status: 401 });
  }
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") {
    return NextResponse.json(
      { error: "Confirme o código de verificação para continuar." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }
  const input = parsed.data;
  const addressError = validateProfileAddress(input);
  if (addressError) {
    return NextResponse.json({ error: addressError }, { status: 400 });
  }

  if (!input.outsideCatalog) {
    // A rua precisa existir E pertencer ao bairro escolhido.
    const { data: street } = await supabase
      .from("streets")
      .select("id,neighborhood_id")
      .eq("id", input.streetId)
      .maybeSingle();
    if (!street || street.neighborhood_id !== input.neighborhoodId) {
      return NextResponse.json(
        { error: "Rua e bairro não conferem no catálogo oficial." },
        { status: 400 },
      );
    }
  }

  const { error: upsertError } = await supabase.from("profiles").upsert({
    id: user.id,
    full_name: input.fullName,
    phone_e164: input.phone,
    neighborhood_id: input.outsideCatalog ? null : input.neighborhoodId,
    street_id: input.outsideCatalog ? null : input.streetId,
    street_number: input.streetNumber.toUpperCase(),
    complement: input.complement || null,
    reference: input.reference || null,
    address_status: input.outsideCatalog ? "pending_review" : "catalog",
    updated_at: new Date().toISOString(),
  });
  if (upsertError) {
    return NextResponse.json(
      { error: "Não foi possível salvar agora. Tente de novo." },
      { status: 500 },
    );
  }

  if (input.outsideCatalog) {
    await supabase.from("address_review_queue").insert({
      user_id: user.id,
      neighborhood_name: input.neighborhoodName,
      street_name: input.streetName,
      street_number: input.streetNumber.toUpperCase(),
      complement: input.complement || null,
      reference: input.reference,
      status: "pending",
    });
  }

  return NextResponse.json({ ok: true, addressStatus: input.outsideCatalog ? "pending_review" : "catalog" });
}
