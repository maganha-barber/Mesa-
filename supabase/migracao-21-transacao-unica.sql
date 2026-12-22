-- Mesaí · migração 21: um pagamento da InfinitePay quita uma cobrança só (pode rodar mais de uma vez)
create unique index if not exists payments_transacao_unica on payments (transaction_nsu) where transaction_nsu is not null;
notify pgrst, 'reload schema';
