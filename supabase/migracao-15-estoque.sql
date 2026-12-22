-- Mesaí · migração 15: estoque (pode rodar mais de uma vez)
-- Cada casa cadastra os ingredientes com a quantidade que tem. Cada prato ganha uma receita
-- (ingrediente × quantidade por porção). Quando a cozinha marca o pedido como Pronto, a receita sai do estoque.
-- Prato com ingrediente que não dá mais uma porção aparece esgotado nas mesas até repor.

create table if not exists ingredients (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  unit text not null default 'un' check (unit in ('un', 'g', 'kg', 'ml', 'l')),
  qty numeric(14, 3) not null default 0 check (qty >= 0),
  min_qty numeric(14, 3) not null default 0 check (min_qty >= 0),
  created_at timestamptz not null default now()
);
create index if not exists ingredients_restaurant_idx on ingredients (restaurant_id, name);
alter table ingredients enable row level security;

-- receita de uma porção: [{"ingredientId": "...", "qty": 0.2}]
alter table items add column if not exists receita jsonb not null default '[]'::jsonb;
-- a receita daquele pedido já saiu do estoque (não desconta duas vezes se voltar e marcar Pronto de novo)
alter table orders add column if not exists estoque_baixado boolean not null default false;

-- Tira a receita de um pedido do estoque, uma vez só, tudo de uma vez (sem corrida com outro pedido).
create or replace function baixar_estoque(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_lines jsonb;
  v_rest uuid;
begin
  update orders set estoque_baixado = true
   where id = p_order and not estoque_baixado
  returning lines, restaurant_id into v_lines, v_rest;
  if not found then return; end if;

  with uso as (
    select r->>'ingredientId' as ing, sum((r->>'qty')::numeric * (l->>'qty')::numeric) as total
      from jsonb_array_elements(v_lines) l
      join items i on i.id::text = l->>'itemId' and i.restaurant_id = v_rest
      cross join lateral jsonb_array_elements(i.receita) r
     group by 1
  )
  update ingredients g set qty = greatest(0, g.qty - uso.total)
    from uso
   where g.id::text = uso.ing and g.restaurant_id = v_rest;
end $$;

-- Entrada ou saída manual (repor, perda). Nunca fica negativo.
create or replace function mexer_estoque(p_id uuid, p_rest uuid, p_delta numeric) returns numeric
language sql security definer set search_path = public as $$
  update ingredients set qty = greatest(0, qty + p_delta)
   where id = p_id and restaurant_id = p_rest
  returning qty;
$$;

-- só o servidor (service role) chama
revoke execute on function baixar_estoque(uuid) from public, anon, authenticated;
revoke execute on function mexer_estoque(uuid, uuid, numeric) from public, anon, authenticated;

-- ===== Estoque da casa de exemplo. Só entra se ela ainda não tiver ingredientes. =====
do $$
declare r uuid;
begin
  select id into r from restaurants where slug = 'demo';
  if r is null or exists (select 1 from ingredients where restaurant_id = r) then return; end if;

  insert into ingredients (restaurant_id, name, unit, qty, min_qty) values
    (r, 'Massa fresca', 'kg', 8, 2),
    (r, 'Molho de tomate', 'l', 6, 1.5),
    (r, 'Carne moída', 'kg', 5, 1),
    (r, 'Queijo muçarela', 'kg', 4, 1),
    (r, 'Parmesão', 'kg', 2, 0.5),
    (r, 'Creme de leite', 'l', 4, 1),
    (r, 'Arroz arbóreo', 'kg', 5, 1),
    (r, 'Cogumelos', 'kg', 1.2, 0.5),
    (r, 'Filé de frango', 'un', 30, 8),
    (r, 'Pão italiano', 'un', 20, 5),
    (r, 'Tomate', 'kg', 4, 1),
    (r, 'Batata', 'kg', 10, 2),
    (r, 'Bolinho de bacalhau', 'un', 60, 12),
    (r, 'Água sem gás', 'un', 48, 12),
    (r, 'Água com gás', 'un', 10, 12),
    (r, 'Refrigerante lata', 'un', 48, 12),
    (r, 'Laranja', 'un', 40, 10),
    (r, 'Chope', 'l', 50, 10),
    (r, 'Tiramisù', 'un', 12, 3),
    (r, 'Petit gâteau', 'un', 12, 3),
    (r, 'Sorvete de creme', 'l', 3, 0.5);

  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Pão italiano', 1::numeric, 0), ('Tomate', 0.15::numeric, 1)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Bruschetta';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Batata', 0.4::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Batata rústica';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Bolinho de bacalhau', 6::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Bolinho de bacalhau';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Massa fresca', 0.2::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Massa do seu jeito';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Massa fresca', 0.2::numeric, 0), ('Creme de leite', 0.15::numeric, 1), ('Parmesão', 0.04::numeric, 2)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Fettuccine Alfredo';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Massa fresca', 0.15::numeric, 0), ('Carne moída', 0.15::numeric, 1), ('Molho de tomate', 0.15::numeric, 2), ('Queijo muçarela', 0.08::numeric, 3)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Lasanha à bolonhesa';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Arroz arbóreo', 0.1::numeric, 0), ('Cogumelos', 0.12::numeric, 1), ('Parmesão', 0.03::numeric, 2)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Risoto de cogumelos';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Filé de frango', 1::numeric, 0), ('Molho de tomate', 0.1::numeric, 1), ('Queijo muçarela', 0.08::numeric, 2), ('Massa fresca', 0.1::numeric, 3)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Frango à parmegiana';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Água sem gás', 1::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Água sem gás';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Água com gás', 1::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Água com gás';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Refrigerante lata', 1::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Refrigerante lata';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Laranja', 4::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Suco natural';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Chope', 0.3::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Chope Pilsen';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Tiramisù', 1::numeric, 0)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Tiramisù';
  update items i set receita = (select jsonb_agg(jsonb_build_object('ingredientId', g.id, 'qty', x.qty) order by x.ord)
      from (values ('Petit gâteau', 1::numeric, 0), ('Sorvete de creme', 0.08::numeric, 1)) x(nome, qty, ord)
      join ingredients g on g.restaurant_id = r and g.name = x.nome)
    where i.restaurant_id = r and i.name = 'Petit gâteau';
end $$;

notify pgrst, 'reload schema';
