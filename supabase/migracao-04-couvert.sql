-- Mesaí · migração 04: couvert artístico (pode rodar mais de uma vez)
-- A casa define o couvert por pessoa e liga nas noites de música.
-- A mesa guarda quantas pessoas estão nela (o cliente ajusta na conta); fechar a conta zera.

alter table restaurants add column if not exists couvert_cents integer not null default 0;
alter table restaurants add column if not exists couvert_on boolean not null default false;
alter table tables add column if not exists people integer;

-- exemplo: a Cantina da Praça cobra R$ 15 por pessoa (desligado; liga no painel pra testar)
update restaurants set couvert_cents = 1500 where slug = 'demo' and couvert_cents = 0;

notify pgrst, 'reload schema';
