-- Mesaí · migração 05: dados de quem paga a assinatura (pode rodar mais de uma vez)
-- Preenchidos no cadastro da casa (etapa "Seus dados"). O pagamento por Pix ou cartão
-- começa "pendente" e muda quando a empresa de pagamento confirmar.

alter table restaurants add column if not exists billing_name text;
alter table restaurants add column if not exists billing_doc text;     -- CPF ou CNPJ, só números
alter table restaurants add column if not exists billing_phone text;   -- celular com DDD, só números
alter table restaurants add column if not exists billing_method text;  -- 'pix' ou 'cartao'
alter table restaurants add column if not exists payment_status text;  -- 'pendente', 'ativo', 'atrasado', 'cancelado'

notify pgrst, 'reload schema';
