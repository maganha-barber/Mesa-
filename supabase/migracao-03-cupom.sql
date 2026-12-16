-- Mesaí · migração 03: cupom na assinatura (pode rodar mais de uma vez)
-- O cupom MESAÍ100 tira R$ 100 por mês do plano mensal nos 3 primeiros meses.
-- A casa guarda qual cupom usou, quanto ele tira e até quando vale; a cobrança lê daqui.

alter table restaurants add column if not exists coupon_code text;
alter table restaurants add column if not exists coupon_discount_cents integer;
alter table restaurants add column if not exists coupon_until timestamptz;

notify pgrst, 'reload schema';
