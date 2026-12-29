-- Guajará — schema inicial com segurança em camadas.
-- Princípios:
--  * RLS ligado em TODAS as tabelas, sem exceção.
--  * Perfil só é lido/escrito pelo dono E com sessão aal2 (código TOTP).
--  * Catálogo de endereços é somente leitura para usuários autenticados.
--  * Auditoria é escrita por trigger; cliente não lê nem escreve nela.
--  * Nenhuma senha é armazenada aqui: quem cuida disso é o Supabase Auth.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- catálogo
create table public.neighborhoods (
  id uuid primary key default gen_random_uuid(),
  municipality_ibge_code text not null check (municipality_ibge_code ~ '^[0-9]{7}$'),
  name text not null check (char_length(name) between 2 and 120),
  source_name text not null,
  kind text not null check (kind in ('bairro','aldeia_indigena','comunidade','localidade_rural','distrito_ou_generico')),
  address_count integer not null default 0 check (address_count >= 0),
  source text not null,
  source_date date not null,
  review_status text not null default 'imported'
    check (review_status in ('imported','verified','needs_review','rejected')),
  created_at timestamptz not null default now(),
  unique (municipality_ibge_code, source_name)
);

create table public.streets (
  id uuid primary key default gen_random_uuid(),
  neighborhood_id uuid not null references public.neighborhoods(id) on delete restrict,
  name text not null check (char_length(name) between 3 and 160),
  source_name text not null,
  address_count integer not null default 0 check (address_count >= 0),
  source text not null,
  source_date date not null,
  review_status text not null default 'imported'
    check (review_status in ('imported','verified','needs_review','rejected')),
  created_at timestamptz not null default now(),
  unique (neighborhood_id, source_name)
);
create index streets_neighborhood_idx on public.streets (neighborhood_id);
create index neighborhoods_name_idx on public.neighborhoods (lower(name));
create index streets_name_idx on public.streets (lower(name));

-- ------------------------------------------------------------------ perfil
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 5 and 120),
  phone_e164 text not null check (phone_e164 ~ '^\+55[0-9]{10,11}$'),
  neighborhood_id uuid references public.neighborhoods(id) on delete restrict,
  street_id uuid references public.streets(id) on delete restrict,
  street_number text not null check (street_number ~ '^([0-9]{1,6}[A-Za-z]?|S/N)$'),
  complement text check (complement is null or char_length(complement) <= 80),
  reference text check (reference is null or char_length(reference) <= 120),
  address_status text not null default 'catalog'
    check (address_status in ('catalog','pending_review','verified','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (address_status = 'pending_review' and neighborhood_id is null and street_id is null)
    or (address_status <> 'pending_review' and neighborhood_id is not null and street_id is not null)
  )
);

-- ------------------------------------------------------- fila de revisão
create table public.address_review_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  neighborhood_name text not null check (char_length(neighborhood_name) between 2 and 120),
  street_name text not null check (char_length(street_name) between 3 and 160),
  street_number text not null,
  complement text,
  reference text not null check (char_length(reference) >= 10),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index address_review_user_idx on public.address_review_queue (user_id);

-- ---------------------------------------------------------------- auditoria
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid,
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.audit_profile_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_log (user_id, event, detail)
  values (
    new.id,
    case when tg_op = 'INSERT' then 'profile_created' else 'profile_updated' end,
    jsonb_build_object('address_status', new.address_status)
  );
  return new;
end;
$$;

create trigger profiles_audit
  after insert or update on public.profiles
  for each row execute function public.audit_profile_change();

-- --------------------------------------------------------------------- RLS
alter table public.neighborhoods enable row level security;
alter table public.streets enable row level security;
alter table public.profiles enable row level security;
alter table public.address_review_queue enable row level security;
alter table public.audit_log enable row level security;

-- Catálogo: leitura apenas para quem está logado; escrita só via SQL/seed
-- executado pelo dono do projeto (nenhuma policy de escrita para cliente).
create policy "catalogo bairros leitura autenticada"
  on public.neighborhoods for select to authenticated using (true);
create policy "catalogo ruas leitura autenticada"
  on public.streets for select to authenticated using (true);

-- Perfil: dono + aal2 (código TOTP validado na sessão). Sem aal2, nada.
create policy "perfil leitura do dono com codigo"
  on public.profiles for select to authenticated
  using (
    (select auth.uid()) = id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
create policy "perfil criacao do dono com codigo"
  on public.profiles for insert to authenticated
  with check (
    (select auth.uid()) = id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
create policy "perfil edicao do dono com codigo"
  on public.profiles for update to authenticated
  using (
    (select auth.uid()) = id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    (select auth.uid()) = id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
-- Sem policy de DELETE: perfil não se apaga pelo cliente.

-- Fila de revisão: usuário insere e vê só os próprios pedidos, com aal2.
create policy "revisao insercao do dono com codigo"
  on public.address_review_queue for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );
create policy "revisao leitura do dono com codigo"
  on public.address_review_queue for select to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() ->> 'aal') = 'aal2'
  );

-- audit_log: nenhuma policy para cliente. Só o trigger (security definer)
-- escreve e só o dono do projeto lê pelo painel/SQL.
revoke all on public.audit_log from anon, authenticated;
revoke all on public.neighborhoods from anon;
revoke all on public.streets from anon;
revoke all on public.profiles from anon;
revoke all on public.address_review_queue from anon;
