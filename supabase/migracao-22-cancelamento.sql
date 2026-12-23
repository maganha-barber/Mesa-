-- Mesaí · migração 22: cancelamento da assinatura (pode rodar mais de uma vez)
-- Quando o acesso da casa cancelada acaba. Vazio = assinatura normal.
alter table restaurants add column if not exists cancel_at timestamptz;

-- Um registro por cancelamento: é o comprovante da casa e a lista de devoluções do admin. Fica mesmo se a casa for apagada.
create table if not exists cancelamentos (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants(id) on delete set null,
  casa text not null,
  protocolo text not null unique,
  tipo text not null check (tipo in ('arrependimento', 'mensal', 'anual', 'teste')),
  motivo text not null default '',
  ate timestamptz not null,                  -- até quando a casa funciona
  devolver_cents integer not null default 0 check (devolver_cents >= 0),
  metodo text,                               -- como a casa pagou: 'pix' ou 'credit_card'
  criado_em timestamptz not null default now(),
  devolvido_em timestamptz,                  -- quando o admin marcou que devolveu
  desfeito_em timestamptz                    -- a casa voltou atrás
);
create index if not exists cancelamentos_restaurant_idx on cancelamentos (restaurant_id, criado_em desc);

-- só o servidor (service role) lê e grava
alter table cancelamentos enable row level security;

notify pgrst, 'reload schema';
