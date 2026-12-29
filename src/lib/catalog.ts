import catalog from "../../data/catalog.json";

export type Neighborhood = {
  name: string;
  source_name: string;
  kind: string;
  address_count: number;
};
export type Street = {
  neighborhood: string;
  name: string;
  source_name: string;
  address_count: number;
};

export const CATALOG_META = {
  municipality: catalog.municipality,
  uf: catalog.uf,
  ibgeCode: catalog.ibge_code,
  source: catalog.source,
  generatedAt: catalog.generated_at,
  totalAddresses: catalog.total_addresses,
  neighborhoodCount: catalog.neighborhoods.length,
  streetPairCount: catalog.streets.length,
};

export const NEIGHBORHOODS = catalog.neighborhoods as Neighborhood[];
export const STREETS = catalog.streets as Street[];

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function searchNeighborhoods(query: string, limit = 8): Neighborhood[] {
  const q = normalizeSearch(query);
  const pool = q
    ? NEIGHBORHOODS.filter((n) => normalizeSearch(n.name).includes(q))
    : [...NEIGHBORHOODS].sort((a, b) => b.address_count - a.address_count);
  return pool.slice(0, limit);
}

export function searchStreets(
  neighborhoodName: string,
  query: string,
  limit = 10,
): Street[] {
  const q = normalizeSearch(query);
  return STREETS.filter(
    (s) =>
      s.neighborhood === neighborhoodName &&
      (!q || normalizeSearch(s.name).includes(q)),
  )
    .sort((a, b) => b.address_count - a.address_count)
    .slice(0, limit);
}
