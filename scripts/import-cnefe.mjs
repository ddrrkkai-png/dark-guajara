#!/usr/bin/env node
/**
 * Importa o catálogo de endereços de Guajará-Mirim/RO do CNEFE/IBGE.
 *
 * Fonte oficial (Censo Demográfico 2022, arquivo por município):
 * https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/
 *   Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/11_RO/1100106_GUAJARA-MIRIM.zip
 *
 * Uso:
 *   1. Baixe o ZIP acima, extraia o CSV.
 *   2. node scripts/import-cnefe.mjs caminho/1100106_GUAJARA-MIRIM.csv
 * Gera data/catalog.json (app) e supabase/seed.sql (banco).
 * Nada é inventado: bairro = DSC_LOCALIDADE, rua = tipo + título + nome
 * do logradouro, deduplicados com contagem de endereços-fonte.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const csvPath = process.argv[2];
if (!csvPath) {
  console.error("Uso: node scripts/import-cnefe.mjs <1100106_GUAJARA-MIRIM.csv>");
  process.exit(1);
}

const norm = (s) => (s ?? "").trim().replace(/\s+/g, " ").toUpperCase();
const SMALL = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);
const title = (s) =>
  norm(s)
    .split(" ")
    .map((w, i) => (SMALL.has(w) && i > 0 ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(" ");

function kind(name) {
  const n = norm(name);
  if (n.startsWith("ALDEIA INDIGENA")) return "aldeia_indigena";
  if (n.startsWith("COMUNIDADE")) return "comunidade";
  if (/^(LINHA|RAMAL|BR )/.test(n) || n.includes("RIBEIRINHA")) return "localidade_rural";
  if (n === "DISTRITO DO IATA" || n === "GUAJARA MIRIM") return "distrito_ou_generico";
  return "bairro";
}

const lines = readFileSync(csvPath, "utf8").replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
const header = lines[0].split(";");
const col = (name) => header.indexOf(name);
const idx = {
  locality: col("DSC_LOCALIDADE"),
  type: col("NOM_TIPO_SEGLOGR"),
  title: col("NOM_TITULO_SEGLOGR"),
  name: col("NOM_SEGLOGR"),
  municipality: col("COD_MUNICIPIO"),
};
if (Object.values(idx).some((i) => i < 0)) {
  console.error("CSV sem as colunas esperadas do CNEFE. Confira o arquivo.");
  process.exit(1);
}

const localityCount = new Map();
const pairCount = new Map();
let total = 0;
for (const line of lines.slice(1)) {
  const cells = line.split(";");
  if (cells[idx.municipality] !== "1100106") continue;
  total++;
  const locality = norm(cells[idx.locality]);
  const street = [cells[idx.type], cells[idx.title], cells[idx.name]]
    .map(norm)
    .filter(Boolean)
    .join(" ");
  if (locality) localityCount.set(locality, (localityCount.get(locality) ?? 0) + 1);
  if (locality && street) {
    const key = `${locality}||${street}`;
    pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
  }
}

const neighborhoods = [...localityCount.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([source, count]) => ({
    name: title(source),
    source_name: source,
    kind: kind(source),
    address_count: count,
  }));
const streets = [...pairCount.entries()]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([key, count]) => {
    const [locality, street] = key.split("||");
    return {
      neighborhood: title(locality),
      name: title(street),
      source_name: street,
      address_count: count,
    };
  });

const catalog = {
  municipality: "Guajará-Mirim",
  uf: "RO",
  ibge_code: "1100106",
  source: "CNEFE/IBGE — Censo Demográfico 2022, arquivo 1100106_GUAJARA-MIRIM.csv",
  source_url:
    "https://ftp.ibge.gov.br/Cadastro_Nacional_de_Enderecos_para_Fins_Estatisticos/Censo_Demografico_2022/Arquivos_CNEFE/CSV/Municipio/11_RO/1100106_GUAJARA-MIRIM.zip",
  generated_at: new Date().toISOString().slice(0, 10),
  total_addresses: total,
  neighborhoods,
  streets,
};
writeFileSync(join(root, "data/catalog.json"), JSON.stringify(catalog, null, 1));

const esc = (s) => s.replace(/'/g, "''");
const seed = [
  "-- Seed gerado do CNEFE/IBGE 2022 (município 1100106). Não editar à mão: rode npm run import:cnefe.",
  `-- Endereços-fonte: ${total} | localidades: ${neighborhoods.length} | pares localidade+logradouro: ${streets.length}`,
  "insert into public.neighborhoods (municipality_ibge_code, name, source_name, kind, address_count, source, source_date, review_status) values",
  neighborhoods
    .map(
      (n) =>
        `('1100106','${esc(n.name)}','${esc(n.source_name)}','${n.kind}',${n.address_count},'CNEFE/IBGE 2022','2022-10-31','imported')`,
    )
    .join(",\n"),
  "on conflict (municipality_ibge_code, source_name) do update set address_count=excluded.address_count, kind=excluded.kind;",
  "insert into public.streets (neighborhood_id, name, source_name, address_count, source, source_date, review_status)",
  "select n.id, v.name, v.source_name, v.address_count, 'CNEFE/IBGE 2022', date '2022-10-31', 'imported' from (values",
  streets
    .map(
      (s) =>
        `('${esc(s.neighborhood)}','${esc(s.name)}','${esc(s.source_name)}',${s.address_count})`,
    )
    .join(",\n"),
  ") as v(neighborhood_name, name, source_name, address_count)",
  "join public.neighborhoods n on n.municipality_ibge_code='1100106' and n.name=v.neighborhood_name",
  "on conflict (neighborhood_id, source_name) do update set address_count=excluded.address_count;",
  "",
].join("\n");
writeFileSync(join(root, "supabase/seed.sql"), seed);

console.log(
  `OK: ${total} endereços-fonte, ${neighborhoods.length} localidades, ${streets.length} pares localidade+rua.`,
);
