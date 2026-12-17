-- Mesaí · migração 10: mensalidade pela InfinitePay (pode rodar mais de uma vez)
-- Cada cobrança é um link de pagamento. Quando a InfinitePay confirma, a casa fica paga até `paid_until`.

alter table restaurants add column if not exists paid_until timestamptz;

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  order_nsu text not null unique,          -- nosso código da cobrança (vai pra InfinitePay)
  description text not null,
  amount_cents integer not null,
  months integer not null,                 -- 1 no mensal, 12 no anual
  url text not null,                       -- link do checkout
  status text not null default 'aberta',   -- 'aberta' ou 'paga'
  invoice_slug text,
  transaction_nsu text,
  capture_method text,                     -- 'pix' ou 'credit_card'
  paid_amount_cents integer,
  receipt_url text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_restaurant_idx on payments (restaurant_id, created_at desc);

-- só o servidor (service role) lê e grava
alter table payments enable row level security;

notify pgrst, 'reload schema';
