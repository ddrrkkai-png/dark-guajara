# Portão de qualidade rígido — nada genérico, nada inseguro

Este é o "agente" que barra qualquer coisa genérica neste projeto. Ele não é
uma pessoa nem um modelo de IA opinando: é um script determinístico
(`scripts/quality-gate.mjs`) que **falha o build** se qualquer regra abaixo
for quebrada. Rode com `npm run quality` ou tudo junto com `npm run check`.

## O que ele barra

1. **Texto genérico em tela final** — lorem ipsum, TODO/FIXME, "example.com",
   nomes fictícios de template, "em breve…". Tela que vai para o usuário tem
   texto real, em português, escrito para Guajará-Mirim.
2. **Segredos no código** — `service_role`, chave `sb_secret_`, chave privada,
   JWT colado, variável `NEXT_PUBLIC_` com cara de segredo. A chave secreta do
   Supabase **não existe** neste projeto: nem no cliente, nem no servidor.
3. **Tabela sem RLS** — toda tabela criada em migration precisa de
   `enable row level security`. Sem exceção.
4. **Policy permissiva em dado pessoal** — `using (true)` só é tolerado no
   catálogo público de endereços, nunca em perfil, revisão ou auditoria.
5. **Perfil sem código** — a migration precisa exigir sessão `aal2` (código
   TOTP validado) para ler/escrever perfil.
6. **Catálogo inventado** — `data/catalog.json` precisa ser do município
   1100106 (Guajará-Mirim), declarar fonte IBGE e ter volume real
   (≥30 localidades, ≥300 pares bairro+rua).
7. **PWA incompleta** — manifest, service worker e ícones 192/512/maskable
   obrigatórios; o service worker precisa conter a regra de nunca cachear
   API nem área autenticada.
8. **`.env.example` com segredo** — só nomes de variáveis e valores fictícios
   óbvios.
9. **Hospedagem quebrada** — `netlify.toml` precisa existir com build
   `npm run build`, publish `.next`, Node compatível e `no-cache` no
   `/sw.js`. `NETLIFY_NEXT_PLUGIN_SKIP` (desliga SSR/login) e redirect
   curinga de SPA (`/*`) são barrados: os dois quebram o app em silêncio.

## Regras humanas que acompanham o script

- Endereço nunca é inventado. Bairro/rua vêm do CNEFE/IBGE ou da fila de
  revisão humana. CEP não identifica rua em Guajará-Mirim (76850-000 geral).
- Erro de login nunca revela se o e-mail existe.
- Nenhuma tela nova entra sem estados de loading, erro e foco visível.
- Mudou uma regra do portão? Edite o script **e** este documento no mesmo
  commit, explicando o porquê. Afrouxar em silêncio é proibido.
- Antes de qualquer deploy: `npm run check && npm run build` verdes.
