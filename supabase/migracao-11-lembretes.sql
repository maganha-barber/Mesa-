-- Mesaí · migração 11: lembrete de vencimento por e-mail (pode rodar mais de uma vez)
-- Guarda o último aviso mandado pra casa ("<paid_until>|<etapa>"), pra não repetir o mesmo e-mail.

alter table restaurants add column if not exists last_reminder text;

notify pgrst, 'reload schema';
