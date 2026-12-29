# Segurança — modelo e decisões

Objetivo: tratar telefone e endereço do usuário com o cuidado que se trata
dado bancário, mesmo o app não sendo banco.

## Arquitetura (e o que foi recusado de propósito)

- **Next.js (App Router) no Netlify + Supabase (Postgres + Auth).** A
  Vercel foi a primeira escolha, mas exigiu verificação por SMS no cadastro
  e o dono do projeto não tem número de telefone para isso; o Netlify roda
  o mesmo Next.js (runtime oficial auto-instalado) sem mudar nada do modelo
  de segurança abaixo.
- **Sem Nest.js por enquanto.** Seria um segundo serviço para proteger,
  atualizar e monitorar, sem ganho de segurança: as regras vivem no Postgres
  (RLS) e na validação do servidor Next. Se um dia houver regra de negócio
  pesada ou integrações, reavaliar.
- **Sem Prisma acessando tabela de usuário.** Um ORM com credencial de banco
  contorna o RLS e vira a chave-mestra: se vazar, vaza tudo. Aqui todo acesso
  usa a chave publicável + sessão do usuário, e o RLS decide linha a linha.
- **A chave secreta (`service_role`) não é usada em lugar nenhum.** Nem no
  cliente, nem no servidor, nem em variável de ambiente. O que não existe
  não vaza.

## Autenticação em fases

1. E-mail (Gmail serve) + senha forte (12+, maiúscula, minúscula, número,
   símbolo). A senha nunca é armazenada por nós; o hash é do Supabase Auth.
2. Confirmação de e-mail obrigatória (link com troca de código no servidor,
   redirect apenas para caminhos internos conhecidos).
3. Código de verificação **TOTP** (app autenticador) obrigatório: o perfil
   só abre com sessão `aal2`. Isso é exigido na página, na API **e** nas
   policies do banco — três barreiras independentes.
4. Alternativa configurável: código por e-mail (OTP) pode ser ligado no
   Supabase Auth, mas é mais fraco que TOTP (quem invade o e-mail, entra).
   O padrão rígido deste projeto é TOTP.

## Banco de dados (RLS)

- RLS ligado em todas as tabelas.
- `profiles`: só o dono, só com `aal2`, sem DELETE pelo cliente.
- `neighborhoods`/`streets`: leitura para autenticados, escrita só via
  seed/SQL do dono do projeto.
- `address_review_queue`: usuário insere/vê só os próprios pedidos, com `aal2`.
- `audit_log`: escrita só por trigger `security definer`; cliente não lê
  nem escreve. Registra criação/edição de perfil sem guardar dado sensível.

## Aplicação

- Sessão em cookies httpOnly via `@supabase/ssr`; identidade sempre
  conferida com `getUser()` no servidor (nunca confiar em dado do cliente).
- Validação Zod no cliente **e** no servidor (telefone BR com DDD válido,
  endereço do catálogo conferido no banco: a rua precisa pertencer ao bairro).
- Rate limit nas rotas sensíveis. Limitação honesta: em memória por
  instância serverless reduz abuso grosseiro, mas não é global. Produção:
  Upstash Redis atrás da mesma interface + rate limits do painel
  do Supabase Auth.
- Headers: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy,
  Permissions-Policy restritiva. Endurecer a CSP com nonce (remover
  `unsafe-inline` de script) é a próxima etapa antes de dado sensível real.
- Mensagens de erro sem enumerar contas ("e-mail ou senha incorretos").
- Service worker nunca cacheia API nem área autenticada.
- No Netlify, os headers acima continuam vindo só do `next.config.ts`
  (duplicar no `netlify.toml` geraria CSP repetida); o `netlify.toml` só
  reforça o `no-cache` do `/sw.js`, que é arquivo estático da CDN. O
  proxy de sessão (`src/proxy.ts`) roda no runtime do Netlify sem acesso
  a sistema de arquivos — ele só usa cookies e `fetch` ao Supabase, então
  nada muda. Nunca usar redirect curinga de SPA nem
  `NETLIFY_NEXT_PLUGIN_SKIP`: quebraria SSR e login (o portão de
  qualidade barra os dois).

## Configuração obrigatória no painel do Supabase

- Auth → Providers → Email: **Confirm email** ligado.
- Auth → MFA: **TOTP** ligado.
- Auth → URL Configuration: Site URL = domínio do Netlify
  (`https://SEU-SITE.netlify.app`); Redirect URLs exatas:
  `https://SEU-SITE.netlify.app/auth/callback` e, para teste local,
  `http://localhost:3000/auth/callback`. Nada de curinga amplo.
- Auth → Rate limits: revisar e apertar login/cadastro/MFA.
- Auth → Bot protection (CAPTCHA hCaptcha/Turnstile): ligar antes de abrir
  cadastro público de verdade.
- Database → conferir que RLS está ativo em todas as tabelas (o portão de
  qualidade também confere nas migrations).

## O que ainda falta para "nível banco" de verdade

CAPTCHA ligado, rate limit global (Redis), CSP com nonce, backups/PITR do
Supabase em plano pago, revisão de logs e alertas, e política de privacidade/
termos publicados. Nada disso é fingido como pronto: está listado aqui e no
README como etapa de produção.
