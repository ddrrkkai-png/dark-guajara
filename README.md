# Guajará — app PWA de Guajará-Mirim/RO

Nome provisório, fácil de trocar. App mobile-first estilo banco: 0 cara de
site, 100% cara de aplicativo — tela cheia, navegação inferior, cadastro e
login **por fases** com barra de progresso.

**Fluxo:** boas-vindas → criar conta (e-mail/Gmail + senha forte) → confirmar
e-mail → ativar código de verificação (TOTP no autenticador) → perfil com
telefone brasileiro validado e endereço escolhido no catálogo oficial de
Guajará-Mirim → sucesso. Entrar depois pede senha + código, sempre.

Sem as variáveis do Supabase, o app abre em **pré-visualização visual
rotulada** (nenhuma conta real, nada salvo) para testar as telas. Com as
variáveis, o login é real e o perfil só abre com o código (`aal2`).

## Stack e decisões

- **Next.js App Router + TypeScript**, deploy no **Netlify**
  (`netlify.toml` na raiz; o runtime oficial do Next.js é instalado e
  atualizado automaticamente pelo Netlify — não fixamos a versão dele).
- A Vercel era a primeira escolha, mas o cadastro exigiu verificação por
  SMS e o dono do projeto não tem número de telefone para isso. A troca
  não muda nada da segurança: mesmo Next.js, mesmo Supabase, mesmo RLS.
- **Supabase** (Postgres + Auth) com **RLS em todas as tabelas**.
- **Sem Nest.js** agora: segundo serviço para proteger sem ganho; a
  segurança vem de Supabase Auth + RLS + validação no servidor.
- **Sem Prisma** acessando dados de usuário: ORM com credencial de banco
  contornaria o RLS. Todo acesso usa chave publicável + sessão do usuário.
- **A chave secreta (`service_role`) não é usada em lugar nenhum.**
- Detalhes em [`docs/SECURITY.md`](docs/SECURITY.md) e o portão anti-genérico
  em [`docs/QUALITY_GATE.md`](docs/QUALITY_GATE.md).

## Endereços de Guajará-Mirim (dados reais, nada inventado)

Fonte: **CNEFE/IBGE, Censo Demográfico 2022**, arquivo do município
`1100106_GUAJARA-MIRIM.csv` (19.955 endereços-fonte). Deduplicado:

- **120 localidades** catalogadas: **40 bairros urbanos**, 45 aldeias
  indígenas, 18 comunidades, 15 localidades rurais e 2 distrito/genérico.
- **671 combinações bairro/localidade + rua** (303 nomes de rua distintos).
- CEP não identifica rua aqui: 19.954 dos 19.955 endereços usam o CEP geral
  **76850-000**. Por isso o formulário é bairro → rua, por busca na lista.
- Endereço fora do catálogo não entra como válido: vai para a fila de
  revisão (`address_review_queue`) com referência obrigatória, e texto
  genérico ("Rua Principal", "teste"…) é barrado automaticamente.

Atualizar o catálogo:

```bash
# baixe e extraia o ZIP oficial do IBGE (link em scripts/import-cnefe.mjs)
npm run import:cnefe -- caminho/1100106_GUAJARA-MIRIM.csv
```

Isso regenera `data/catalog.json` e `supabase/seed.sql`.

## Rodar local

```bash
npm install
cp .env.example .env.local   # preencha com os dados do seu Supabase
npm run dev                  # http://localhost:3000
npm run check                # lint + typecheck + testes + portão de qualidade
npm run build
```

## Passo a passo: Supabase (você cria, sem mandar segredo no chat)

1. Crie um projeto em [supabase.com](https://supabase.com) (região
   `sa-east-1`, São Paulo, se disponível). Guarde a senha do banco no seu
   gerenciador de senhas — **não cole no chat**.
2. **SQL Editor** → rode, nesta ordem, o conteúdo de:
   - `supabase/migrations/0001_init.sql`
   - `supabase/seed.sql` (catálogo de Guajará-Mirim)
3. **Authentication → Providers → Email**: ligue **Confirm email**.
4. **Authentication → MFA**: ligue **TOTP**.
5. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (troque pelo domínio do Netlify depois)
   - Redirect URLs: `http://localhost:3000/auth/callback` e depois
     `https://SEU-SITE.netlify.app/auth/callback` (exatas, sem curinga)
6. **Project Settings → API**: copie a **Project URL** e a chave
   **publishable** (a pública). A chave secreta não é usada neste projeto.
7. Preencha o `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## Passo a passo: Netlify (colocar no ar para testar)

1. Crie a conta em [netlify.com](https://netlify.com) com **Sign up with
   GitHub** (mesma conta do repositório). Plano **Free**.
2. Suba esta pasta para um repositório seu no GitHub (sem `.env.local` —
   o `.gitignore` já protege).
3. No Netlify: **Add new site → Import an existing project → GitHub** e
   escolha o repositório. O `netlify.toml` já define build
   (`npm run build`), publish (`.next`) e Node 22 — não precisa mexer.
   **Não** adicione redirect de SPA (`/*` → `/index.html`): quebra o login.
4. Antes do primeiro deploy (ou logo depois, em **Site configuration →
   Environment variables**), cadastre as 3 variáveis:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e
   `NEXT_PUBLIC_SITE_URL=https://SEU-SITE.netlify.app` (o endereço que o
   Netlify gerar para o site; dá para renomear em **Site configuration →
   General → Site details**). Variável alterada só vale após **novo
   deploy** — mudou, redeploya.
5. **Deploy site**. Depois volte ao Supabase (passo 5 acima) e ajuste
   Site URL e Redirect URL para o domínio `.netlify.app` real. Sem isso,
   o link de confirmação de e-mail não volta para o app.
6. No celular, abra o domínio e use **"Adicionar à tela inicial"** para
   instalar como aplicativo.

### Limites do plano Free que importam (créditos)

O Free atual é por créditos: **300 créditos/mês, limite rígido, sem
cobrança** — acabou, o site pausa até o próximo ciclo ou upgrade. Cada
deploy de produção custa 15 créditos, banda 20 créditos/GB e requisições
2 créditos a cada 10 mil. Para testar está folgado (são ~20 deploys de
produção/mês se não houver tráfego), mas evite redeployar à toa: teste
local com `npm run check && npm run build` antes de subir.

## Antes de abrir para o público de verdade

Ligar CAPTCHA no Supabase Auth, rate limit global (Upstash Redis), CSP com
nonce, backups/PITR, termos de uso e política de privacidade publicados.
Está detalhado em `docs/SECURITY.md` — nada disso está fingido como pronto.
