-- Mesaí · migração 07: cores da casa no cardápio da mesa (pode rodar mais de uma vez)
-- Guarda as duas cores que o dono escolhe no painel: {"principal": "#161616", "destaque": "#e63b2e"}.
-- Vazio = o cardápio usa as cores do Mesaí.

alter table restaurants add column if not exists tema jsonb;

notify pgrst, 'reload schema';
