-- Mesaí · migração 16: leads do site e contagem do funil (pode rodar mais de uma vez)

-- Quem pediu pra conhecer o Mesaí pelo formulário da página inicial.
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text not null unique,      -- só números, com DDD; a mesma pessoa não vira dois leads
  restaurante text not null,
  cidade text not null default '',
  fonte text not null default '',     -- instagram, google… vazio = acesso direto
  campanha text not null default '',
  status text not null default 'novo' check (status in ('novo', 'conversando', 'cliente', 'perdido')),
  nota text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists leads_created_idx on leads (created_at desc);
alter table leads enable row level security;   -- ninguém de fora lê nem escreve

-- Só números por dia: não guarda quem visitou.
create table if not exists funil_dia (
  dia date not null,
  evento text not null check (evento in ('visita', 'teste', 'criar', 'lead')),
  fonte text not null default '',
  n int not null default 0,
  primary key (dia, evento, fonte)
);
alter table funil_dia enable row level security;

create or replace function contar_funil(p_dia date, p_evento text, p_fonte text) returns void
language sql security definer set search_path = public as $$
  insert into funil_dia as f (dia, evento, fonte, n) values (p_dia, p_evento, p_fonte, 1)
  on conflict (dia, evento, fonte) do update set n = f.n + 1;
$$;
revoke execute on function contar_funil(date, text, text) from public, anon, authenticated;

notify pgrst, 'reload schema';
