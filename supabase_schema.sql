-- ============================================================
-- SCHEMA CRDA GESTION BUDGÉTAIRE (avec authentification)
-- À exécuter dans Supabase > SQL Editor
-- ============================================================

-- Table des caisses
create table if not exists caisses (
  id         uuid default gen_random_uuid() primary key,
  label      text not null,
  color      text not null default '#8a6d3b',
  created_at timestamptz default now()
);

-- Table des opérations
create table if not exists operations (
  id          uuid default gen_random_uuid() primary key,
  caisse_id   uuid references caisses(id) on delete cascade not null,
  date        date not null,
  type        text not null check (type in ('entree', 'sortie')),
  montant     numeric(15,0) not null check (montant > 0),
  designation text not null,
  created_at  timestamptz default now()
);

-- Index pour accélérer les requêtes par caisse
create index if not exists ops_caisse_idx on operations(caisse_id, date);

-- ============================================================
-- SÉCURITÉ : accès réservé aux utilisateurs connectés
-- ============================================================

alter table caisses    enable row level security;
alter table operations enable row level security;

-- Seuls les utilisateurs authentifiés peuvent accéder aux données
create policy "auth_caisses" on caisses
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "auth_operations" on operations
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ============================================================
-- DONNÉES INITIALES (tes 3 caisses de départ)
-- ============================================================

insert into caisses (label, color) values
  ('COMPTA',   '#8a6d3b'),
  ('FPV',      '#2f6b5e'),
  ('Munition', '#7a3b3b');

-- ============================================================
-- CRÉER UN COMPTE UTILISATEUR
-- Dans Supabase > Authentication > Users > "Add user"
-- Entre l'email et le mot de passe de chaque utilisateur autorisé.
-- Tu peux en créer autant que nécessaire.
-- ============================================================
