#!/usr/bin/env node
/**
 * Portão de qualidade rígido ("agente anti-genérico").
 * Falha (exit 1) se encontrar qualquer item abaixo. Sem exceções silenciosas:
 * para mudar uma regra, edite este arquivo E docs/QUALITY_GATE.md no mesmo commit.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const fail = (msg) => failures.push(msg);

function walk(dir, exts) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (["node_modules", ".next", ".git"].includes(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...walk(path, exts));
    else if (exts.some((e) => entry.endsWith(e))) out.push(path);
  }
  return out;
}

const sourceFiles = [
  ...walk(join(root, "src"), [".ts", ".tsx", ".css"]),
  ...walk(join(root, "scripts"), [".mjs"]),
].filter((f) => !f.endsWith("quality-gate.mjs"));

// 1) Nada genérico em tela final.
const GENERIC = [
  /lorem ipsum/i,
  /\bTODO\b/,
  /\bFIXME\b/,
  /placeholder text/i,
  /your (app|company|name) here/i,
  /example\.com/i,
  /john doe|jane doe|fulano de tal/i,
  /coming soon|em breve\.\.\./i,
];
for (const file of sourceFiles) {
  const text = readFileSync(file, "utf8");
  for (const pattern of GENERIC) {
    if (pattern.test(text)) {
      fail(`Texto genérico (${pattern}) em ${relative(root, file)}`);
    }
  }
}

// 2) Segredos proibidos no código e no cliente.
const SECRET_PATTERNS = [
  /service_role/i,
  /sb_secret_[A-Za-z0-9]/,
  /SUPABASE_SERVICE/,
  /-----BEGIN (RSA |EC )?PRIVATE KEY-----/,
  /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/, // JWT colado no código
];
for (const file of sourceFiles) {
  const text = readFileSync(file, "utf8");
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(text)) {
      fail(`Possível segredo (${pattern}) em ${relative(root, file)}`);
    }
  }
  if (/NEXT_PUBLIC_[A-Z_]*(SECRET|PRIVATE|SERVICE)/.test(text)) {
    fail(`Variável pública com cara de segredo em ${relative(root, file)}`);
  }
}

// 3) RLS em toda tabela criada nas migrations.
const migrationsDir = join(root, "supabase/migrations");
for (const file of walk(migrationsDir, [".sql"])) {
  const sql = readFileSync(file, "utf8").toLowerCase();
  const tables = [...sql.matchAll(/create table (?:if not exists )?public\.(\w+)/g)].map(
    (m) => m[1],
  );
  for (const table of tables) {
    if (!sql.includes(`alter table public.${table} enable row level security`)) {
      fail(`Tabela public.${table} sem RLS em ${relative(root, file)}`);
    }
  }
  if (/using\s*\(\s*true\s*\)/.test(sql) && /profiles|audit_log|address_review/.test(sql)) {
    // Catálogo pode ler com true; dado pessoal, nunca. Checagem fina:
    const personalPolicies = sql.match(
      /create policy[^;]*(profiles|audit_log|address_review_queue)[^;]*;/g,
    ) ?? [];
    for (const policy of personalPolicies) {
      if (/using\s*\(\s*true\s*\)|with check\s*\(\s*true\s*\)/.test(policy)) {
        fail(`Policy permissiva demais em dado pessoal: ${policy.slice(0, 80)}…`);
      }
    }
  }
}

// 4) Perfil exige aal2 nas policies.
const initSql = readFileSync(join(migrationsDir, "0001_init.sql"), "utf8");
if (!initSql.includes("aal") || !initSql.includes("aal2")) {
  fail("Migration inicial sem exigência de aal2 para o perfil.");
}

// 5) Catálogo real presente e com fonte.
const catalogPath = join(root, "data/catalog.json");
if (!existsSync(catalogPath)) {
  fail("data/catalog.json ausente: rode o importador do CNEFE.");
} else {
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  if (catalog.ibge_code !== "1100106") fail("Catálogo não é de Guajará-Mirim (1100106).");
  if (!catalog.source?.includes("IBGE")) fail("Catálogo sem fonte IBGE declarada.");
  if ((catalog.neighborhoods?.length ?? 0) < 30) fail("Catálogo com localidades demais de menos.");
  if ((catalog.streets?.length ?? 0) < 300) fail("Catálogo com ruas demais de menos.");
}

// 6) PWA completa.
for (const required of [
  "src/app/manifest.ts",
  "public/sw.js",
  "public/icons/icon-192.png",
  "public/icons/icon-512.png",
  "public/icons/maskable-512.png",
]) {
  if (!existsSync(join(root, required))) fail(`Arquivo PWA ausente: ${required}`);
}
const sw = readFileSync(join(root, "public/sw.js"), "utf8");
if (!sw.includes("/api/") || !sw.includes("/perfil")) {
  fail("Service worker sem a regra de nunca cachear área autenticada/API.");
}

// 7) .env.example sem segredo e sem chave secreta.
const envExample = readFileSync(join(root, ".env.example"), "utf8");
if (/sb_secret_|service_role/i.test(envExample.replace(/#.*$/gm, ""))) {
  fail(".env.example contém referência a chave secreta fora de comentário.");
}


// 8) Hospedagem Netlify íntegra: runtime do Next.js ativo, sem atalhos que
// quebram SSR/login e service worker sempre fresco na CDN.
const netlifyTomlPath = join(root, "netlify.toml");
if (!existsSync(netlifyTomlPath)) {
  fail("netlify.toml ausente: hospedagem sem configuração versionada.");
} else {
  const toml = readFileSync(netlifyTomlPath, "utf8");
  if (!/command\s*=\s*"npm run build"/.test(toml))
    fail("netlify.toml sem build command 'npm run build'.");
  if (!/publish\s*=\s*"\.next"/.test(toml))
    fail("netlify.toml sem publish '.next' (runtime do Next.js).");
  if (!/NODE_VERSION\s*=\s*"2[0-9]"/.test(toml))
    fail("netlify.toml sem NODE_VERSION compatível com Next.js 16 (>=20.9).");
  if (/NETLIFY_NEXT_PLUGIN_SKIP/.test(toml.replace(/#.*$/gm, "")))
    fail("NETLIFY_NEXT_PLUGIN_SKIP desligaria SSR/login. Proibido.");
  if (/from\s*=\s*"\/\*"/.test(toml))
    fail("Redirect curinga de SPA no netlify.toml quebra rotas do Next.js.");
  if (!toml.includes('for = "/sw.js"') || !toml.includes("no-cache"))
    fail("netlify.toml sem no-cache para /sw.js na CDN.");
}

if (failures.length > 0) {
  console.error("QUALITY GATE REPROVOU:\n" + failures.map((f) => ` - ${f}`).join("\n"));
  process.exit(1);
}
console.log("Quality gate aprovado: nada genérico, nenhum segredo, RLS e PWA conferidos.");
