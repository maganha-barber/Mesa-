-- Mesaí · migração 06: trava da senha dos garçons guardada no banco (pode rodar mais de uma vez)
-- Antes a contagem de erros ficava na memória de cada servidor; na Vercel são vários, então dava pra chutar mais.
-- Agora 5 erros seguidos travam a senha da casa por 5 minutos em todos os servidores.

alter table restaurants add column if not exists pin_erros integer not null default 0;
alter table restaurants add column if not exists pin_bloqueio_ate timestamptz;

-- pedidos recentes de cada mesa (o limite de pedidos por minuto consulta isso)
create index if not exists orders_table_created_idx on orders (table_id, created_at desc);

notify pgrst, 'reload schema';
