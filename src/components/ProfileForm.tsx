"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AddressPicker, type CatalogChoice } from "@/components/AddressPicker";
import { DemoNotice, StepProgress } from "@/components/AppShell";
import { isSupabaseConfigured } from "@/lib/env";
import {
  formatPhone,
  profileSchema,
  validateProfileAddress,
} from "@/lib/validation/schemas";

export function ProfileForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState("");
  const [neighborhood, setNeighborhood] = useState<CatalogChoice | null>(null);
  const [street, setStreet] = useState<CatalogChoice | null>(null);
  const [outsideCatalog, setOutsideCatalog] = useState(false);
  const [manualNeighborhood, setManualNeighborhood] = useState("");
  const [manualStreet, setManualStreet] = useState("");
  const [streetNumber, setStreetNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const payload = {
      fullName,
      phone,
      neighborhoodId: outsideCatalog ? null : neighborhood?.id ?? null,
      neighborhoodName: outsideCatalog
        ? manualNeighborhood
        : neighborhood?.name ?? "",
      streetId: outsideCatalog ? null : street?.id ?? null,
      streetName: outsideCatalog ? manualStreet : street?.name ?? "",
      streetNumber,
      complement,
      reference,
      outsideCatalog,
    };
    const parsed = profileSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os dados.");
      return;
    }
    const addressError = validateProfileAddress({
      ...parsed.data,
      // Na pré-visualização o catálogo local não tem IDs do banco.
      neighborhoodId: parsed.data.neighborhoodId ?? (isSupabaseConfigured ? null : "00000000-0000-4000-8000-000000000000"),
      streetId: parsed.data.streetId ?? (isSupabaseConfigured ? null : "00000000-0000-4000-8000-000000000001"),
    });
    if (addressError) {
      setError(addressError);
      return;
    }
    if (!isSupabaseConfigured) {
      router.push("/sucesso");
      return;
    }
    setLoading(true);
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
    setLoading(false);
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as
        | { error?: string }
        | null;
      setError(data?.error ?? "Não foi possível salvar. Tente de novo.");
      return;
    }
    router.push("/sucesso");
    router.refresh();
  }

  return (
    <section className="sheet">
      <StepProgress current={4} total={4} label="Perfil" />
      <h2>Seu perfil em Guajará-Mirim</h2>
      <p className="lead">
        Telefone com DDD e endereço escolhido na lista oficial da cidade
        (cadastro do IBGE). Endereço fora da lista vai para revisão — nunca
        entra como válido sozinho.
      </p>
      {!isSupabaseConfigured && <DemoNotice />}
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="fullName">Nome completo</label>
          <input id="fullName" type="text" autoComplete="name" value={fullName}
            onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="phone">Celular com DDD</label>
          <input id="phone" type="tel" autoComplete="tel" inputMode="tel"
            placeholder="(69) 9 9999-9999" value={phone}
            onChange={(e) => setPhone(formatPhone(e.target.value))} required />
          <p className="hint">Em Guajará-Mirim o DDD é 69.</p>
        </div>

        {!outsideCatalog ? (
          <>
            <AddressPicker
              label="Bairro ou localidade"
              placeholder="Digite para buscar: Centro, Caetano…"
              params={{ type: "neighborhood" }}
              value={neighborhood}
              onChange={(choice) => {
                setNeighborhood(choice);
                setStreet(null);
              }}
              hint="Lista oficial do IBGE para Guajará-Mirim/RO."
            />
            <AddressPicker
              label="Rua, avenida ou travessa"
              placeholder={
                neighborhood ? "Digite o nome da rua" : "Escolha o bairro primeiro"
              }
              params={{ type: "street", neighborhood: neighborhood?.name ?? "" }}
              disabled={!neighborhood}
              value={street}
              onChange={setStreet}
              hint="Só aparecem ruas catalogadas no bairro escolhido."
            />
          </>
        ) : (
          <>
            <div className="alert alert-warn" role="note">
              Endereço fora do catálogo: ele será revisado por uma pessoa
              antes de valer. Descreva com precisão — texto genérico é
              barrado automaticamente.
            </div>
            <div className="field">
              <label htmlFor="manualNeighborhood">Bairro ou localidade</label>
              <input id="manualNeighborhood" type="text" value={manualNeighborhood}
                onChange={(e) => setManualNeighborhood(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="manualStreet">Rua, avenida, ramal ou linha</label>
              <input id="manualStreet" type="text" value={manualStreet}
                onChange={(e) => setManualStreet(e.target.value)} required />
            </div>
          </>
        )}

        <div className="grid-2">
          <div className="field">
            <label htmlFor="streetNumber">Número</label>
            <input id="streetNumber" type="text" inputMode="numeric"
              placeholder="123 ou S/N" value={streetNumber}
              onChange={(e) => setStreetNumber(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="complement">Complemento</label>
            <input id="complement" type="text" placeholder="Casa 2, fundos…"
              value={complement}
              onChange={(e) => setComplement(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="reference">
            Ponto de referência{outsideCatalog ? " (obrigatório)" : ""}
          </label>
          <input id="reference" type="text"
            placeholder="Perto da escola, esquina com…"
            value={reference}
            onChange={(e) => setReference(e.target.value)} />
        </div>

        <label className="switch-row">
          <input type="checkbox" checked={outsideCatalog}
            onChange={(e) => setOutsideCatalog(e.target.checked)} />
          <span>Meu endereço não está na lista oficial</span>
        </label>

        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <button className="btn" type="submit" disabled={loading}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? "Salvando com segurança…" : "Salvar meu perfil"}
        </button>
      </form>
      <p className="foot-note">
        CEP de Guajará-Mirim é 76850-000 para quase toda a cidade, por isso
        ele não identifica sua rua — quem identifica é bairro + rua da lista.
      </p>
    </section>
  );
}
