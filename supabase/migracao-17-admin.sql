-- Mesaí · migração 17: escolhas do aviso de cookies e números do Clarity no admin (pode rodar mais de uma vez)
-- Rode depois da 16.

-- Conta também quantos aceitaram e recusaram os cookies (só o total do dia).
alter table funil_dia drop constraint if exists funil_dia_evento_check;
alter table funil_dia add constraint funil_dia_evento_check
  check (evento in ('visita', 'teste', 'criar', 'lead', 'cookies_sim', 'cookies_nao'));

-- Respostas de fora que o admin guarda pra não pedir de novo (o Clarity só atende 10 pedidos por dia).
create table if not exists guardados (
  chave text primary key,
  valor jsonb not null,
  em timestamptz not null default now()
);
alter table guardados enable row level security;   -- ninguém de fora lê nem escreve

notify pgrst, 'reload schema';
