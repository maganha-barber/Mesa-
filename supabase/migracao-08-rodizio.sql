-- Mesaí · migração 08: rodízio (pode rodar mais de uma vez)
-- Guarda o rodízio da casa: {"on": true, "precoCents": 12990, "nome": "Rodízio", "detalhe": "...", "limite": 10}.
-- Vazio = a casa não tem rodízio. Os pratos dizem se entram no rodízio dentro de items.options (não precisa de coluna).

alter table restaurants add column if not exists rodizio jsonb;

notify pgrst, 'reload schema';
