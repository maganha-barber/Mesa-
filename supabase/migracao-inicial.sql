-- Mesaí — migração inicial. Rode inteira no SQL Editor do Supabase. Pode rodar de novo sem estragar nada.
-- Um banco só pra todos os restaurantes: cada linha carrega o restaurant_id.
-- RLS ligado em tudo e SEM policy pública: o navegador nunca fala direto com as tabelas,
-- tudo passa pelas rotas /api do Next, que usam a service role e conferem quem chama.

create extension if not exists pgcrypto;

create table if not exists restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 80),
  tagline text not null default '',
  cover_photo text not null default '/fotos/salao.jpg',
  address text not null default '',
  hours text not null default '',
  is_demo boolean not null default false, -- o restaurante de exemplo da landing: painel aberto sem login
  plan text not null default 'mesa' check (plan in ('mesa', 'salao')),
  created_at timestamptz not null default now()
);

create table if not exists restaurant_members (
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'dono' check (role in ('dono', 'equipe')),
  created_at timestamptz not null default now(),
  primary key (restaurant_id, user_id)
);
create index if not exists restaurant_members_user_idx on restaurant_members (user_id);

create table if not exists tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  number int not null check (number between 1 and 999),
  token text not null unique, -- vai no QR: /m/<token>
  unique (restaurant_id, number)
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position int not null default 0
);
create index if not exists categories_restaurant_idx on categories (restaurant_id, position);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  category_id uuid not null references categories(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '',
  price_cents int not null check (price_cents between 0 and 10000000),
  photo text not null default '',
  available boolean not null default true,
  position int not null default 0
);
create index if not exists items_restaurant_idx on items (restaurant_id, category_id, position);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  table_id uuid not null references tables(id) on delete cascade,
  table_number int not null,
  lines jsonb not null, -- [{itemId, name, priceCents, qty, note}] com preço copiado do cardápio na hora
  total_cents int not null check (total_cents >= 0),
  status text not null default 'recebido' check (status in ('recebido', 'preparando', 'pronto', 'entregue', 'cancelado')),
  created_at timestamptz not null default now()
);
create index if not exists orders_restaurant_idx on orders (restaurant_id, created_at desc);
create index if not exists orders_table_idx on orders (table_id, created_at desc);

create table if not exists calls (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  table_id uuid not null references tables(id) on delete cascade,
  table_number int not null,
  type text not null check (type in ('garcom', 'conta')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
-- Um chamado aberto por mesa e tipo: dois toques rápidos não viram dois chamados.
create unique index if not exists calls_um_aberto_idx on calls (table_id, type) where resolved_at is null;
create index if not exists calls_restaurant_idx on calls (restaurant_id) where resolved_at is null;

alter table restaurants enable row level security;
alter table restaurant_members enable row level security;
alter table tables enable row level security;
alter table categories enable row level security;
alter table items enable row level security;
alter table orders enable row level security;
alter table calls enable row level security;

-- ===== Restaurante de exemplo (o da landing). Só entra se ainda não existir. =====
do $$
declare
  r uuid;
  c_ent uuid; c_pra uuid; c_beb uuid; c_sob uuid;
begin
  if exists (select 1 from restaurants where slug = 'demo') then return; end if;

  insert into restaurants (slug, name, tagline, cover_photo, address, hours, is_demo, plan)
  values ('demo', 'Cantina da Praça', 'Massa fresca e chope gelado', '/fotos/salao.jpg',
          'Praça da Matriz, 41', 'Ter a dom · 11h30 às 23h', true, 'salao')
  returning id into r;

  insert into tables (restaurant_id, number, token)
  select r, n, 'demo-' || n from generate_series(1, 8) n;

  insert into categories (restaurant_id, name, position) values (r, 'Entradas', 1) returning id into c_ent;
  insert into categories (restaurant_id, name, position) values (r, 'Pratos', 2) returning id into c_pra;
  insert into categories (restaurant_id, name, position) values (r, 'Bebidas', 3) returning id into c_beb;
  insert into categories (restaurant_id, name, position) values (r, 'Sobremesas', 4) returning id into c_sob;

  insert into items (restaurant_id, category_id, name, description, price_cents, photo, position) values
    (r, c_ent, 'Bruschetta', 'Pão italiano tostado, tomate, manjericão e azeite', 2890, '/fotos/bruschetta.jpg', 1),
    (r, c_ent, 'Batata rústica', 'Com alecrim e maionese da casa', 3290, '/fotos/batata.webp', 2),
    (r, c_ent, 'Bolinho de bacalhau', '6 unidades', 3990, '/fotos/bolinho.jpg', 3),
    (r, c_pra, 'Fettuccine Alfredo', 'Molho de creme de leite e parmesão', 5890, '/fotos/fettuccine.jpg', 1),
    (r, c_pra, 'Lasanha à bolonhesa', 'Massa fresca, ragu de carne e queijo gratinado', 6290, '/fotos/lasanha.jpg', 2),
    (r, c_pra, 'Risoto de cogumelos', 'Arbóreo, mix de cogumelos e grana padano', 6490, '/fotos/risoto.jpg', 3),
    (r, c_pra, 'Frango à parmegiana', 'Com espaguete na manteiga e manjericão', 6990, '/fotos/parmegiana.jpg', 4),
    (r, c_beb, 'Água sem gás', '500 ml', 600, '/fotos/agua.jpg', 1),
    (r, c_beb, 'Água com gás', '500 ml', 650, '/fotos/agua-gas.jpg', 2),
    (r, c_beb, 'Refrigerante lata', 'Consulte os sabores', 790, '/fotos/refri.jpg', 3),
    (r, c_beb, 'Suco natural', 'Laranja, limão ou abacaxi', 1190, '/fotos/suco.jpg', 4),
    (r, c_beb, 'Chope Pilsen', '300 ml', 1290, '/fotos/chope.jpg', 5),
    (r, c_sob, 'Tiramisù', 'Receita da nonna', 2490, '/fotos/tiramisu.jpg', 1),
    (r, c_sob, 'Petit gâteau', 'Com sorvete de creme', 2790, '/fotos/petit-gateau.jpg', 2);
end $$;
