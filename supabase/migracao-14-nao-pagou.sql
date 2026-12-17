-- Mesaí · migração 14: conta fechada sem pagamento (pode rodar mais de uma vez)
-- O garçom fecha a mesa com "Cliente não pagou" e diz o motivo; os pedidos daquela conta guardam o motivo.
-- Aparecem nas Finanças junto com os cancelados e não contam como vendido.
alter table orders add column if not exists unpaid_reason text;
notify pgrst, 'reload schema';
