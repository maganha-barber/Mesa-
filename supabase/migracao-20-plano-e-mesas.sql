-- Mesaí · migração 20: troca de plano marcada, mesas extras e tirar mesa sem perder as vendas (pode rodar mais de uma vez)
begin;
alter table restaurants add column if not exists next_plan text check (next_plan in ('mesa', 'salao'));

-- tirar uma mesa não apaga os pedidos dela: eles seguem nas Finanças, com o número da mesa
alter table orders alter column table_id drop not null;
alter table orders drop constraint if exists orders_table_id_fkey;
alter table orders add constraint orders_table_id_fkey foreign key (table_id) references tables(id) on delete set null;

-- por último: o site só libera tirar mesa quando esta coluna existe
alter table restaurants add column if not exists extra_tables integer not null default 0 check (extra_tables >= 0);
commit;
notify pgrst, 'reload schema';
