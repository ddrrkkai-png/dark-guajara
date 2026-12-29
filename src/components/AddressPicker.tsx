"use client";

import { useEffect, useRef, useState } from "react";

export type CatalogChoice = { id: string | null; name: string; detail: string };

async function search(params: Record<string, string>): Promise<CatalogChoice[]> {
  const qs = new URLSearchParams(params).toString();
  const response = await fetch(`/api/addresses/search?${qs}`);
  if (!response.ok) return [];
  const data = (await response.json()) as { results: CatalogChoice[] };
  return data.results;
}

export function AddressPicker({
  label,
  placeholder,
  params,
  disabled,
  value,
  onChange,
  hint,
}: {
  label: string;
  placeholder: string;
  params: Record<string, string>;
  disabled?: boolean;
  value: CatalogChoice | null;
  onChange: (choice: CatalogChoice | null) => void;
  hint?: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogChoice[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const paramsKey = JSON.stringify(params);

  useEffect(() => {
    if (disabled || value) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const found = await search({ ...JSON.parse(paramsKey), q: query });
      setResults(found);
      setOpen(true);
    }, 180);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, paramsKey, disabled, value]);

  if (value) {
    return (
      <div className="field">
        <label>{label}</label>
        <span className="selected-chip">
          ✓ {value.name}
          <button type="button" onClick={() => onChange(null)} aria-label={`Trocar ${label}`}>
            Trocar
          </button>
        </span>
        {hint && <p className="hint">{hint}</p>}
      </div>
    );
  }

  return (
    <div className="field">
      <label>{label}</label>
      <input
        type="text" autoComplete="off" placeholder={placeholder}
        value={query} disabled={disabled}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        role="combobox" aria-expanded={open} aria-controls={`${label}-listbox`}
      />
      {open && !disabled && results.length > 0 && (
        <div className="suggestions" role="listbox" id={`${label}-listbox`} aria-label={label}>
          {results.map((r) => (
            <button
              key={`${r.id ?? r.name}-${r.detail}`} type="button"
              className="suggestion" role="option" aria-selected="false"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(r);
                setOpen(false);
              }}
            >
              <span>{r.name}</span>
              <small>{r.detail}</small>
            </button>
          ))}
        </div>
      )}
      {open && !disabled && query.length >= 2 && results.length === 0 && (
        <p className="hint">
          Nada encontrado na lista oficial com esse nome. Confira a grafia ou
          use a opção de endereço fora do catálogo, que passa por revisão.
        </p>
      )}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
