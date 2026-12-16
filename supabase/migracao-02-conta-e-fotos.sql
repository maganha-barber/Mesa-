-- Mesaí: taxa de serviço, motivo do cancelamento, fotos do cardápio, tamanhos/adicionais, fechar e trocar mesa, senha do tablet.
-- Pode rodar de novo sem problema.

alter table restaurants
  add column if not exists service_fee_pct numeric(4,2) not null default 10;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'restaurants_service_fee_pct_check') then
    alter table restaurants add constraint restaurants_service_fee_pct_check
      check (service_fee_pct >= 0 and service_fee_pct <= 30);
  end if;
end $$;

alter table orders
  add column if not exists cancel_reason text not null default '';

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'orders_cancel_reason_len') then
    alter table orders add constraint orders_cancel_reason_len check (char_length(cancel_reason) <= 120);
  end if;
end $$;

-- plano escolhido no cadastro: mensal ou anual (o anual tem desconto)
alter table restaurants
  add column if not exists billing text not null default 'mensal';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'restaurants_billing_check') then
    alter table restaurants add constraint restaurants_billing_check check (billing in ('mensal', 'anual'));
  end if;
end $$;

-- fotos dos pratos: pasta pública (qualquer um vê a foto), só o servidor grava
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cardapio', 'cardapio', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- variações (tamanho, sabor) e grupos de escolha (proteína, adicionais…) de cada prato
alter table items add column if not exists options jsonb not null default '{}'::jsonb;

-- exemplos no restaurante de demonstração
insert into items (restaurant_id, category_id, name, description, price_cents, photo, position)
select r.id, c.id, 'Massa do seu jeito', 'Escolha a massa, o molho e os adicionais', 4490, '/fotos/fettuccine.jpg', 0
from restaurants r join categories c on c.restaurant_id = r.id and c.name = 'Pratos'
where r.slug = 'demo' and not exists (select 1 from items i where i.restaurant_id = r.id and i.name = 'Massa do seu jeito');
update items set description = '350 ml', price_cents = 690 where name = 'Refrigerante lata' and restaurant_id = (select id from restaurants where slug = 'demo');
update items set description = '500 ml, feito na hora', price_cents = 1090 where name = 'Suco natural' and restaurant_id = (select id from restaurants where slug = 'demo');
update items set options = '{"variantLabel":"Sabor","variants":[{"id":"coca","name":"Coca-Cola","priceCents":790,"available":true},{"id":"coca-zero","name":"Coca-Cola sem açúcar","priceCents":790,"available":true},{"id":"guarana","name":"Guaraná Antarctica","priceCents":690,"available":true},{"id":"fanta","name":"Fanta laranja","priceCents":690,"available":true},{"id":"sprite","name":"Sprite","priceCents":690,"available":true}],"groups":[{"id":"gelo","name":"Copo com","min":0,"max":2,"repetir":false,"gratis":0,"porVariacao":{},"options":[{"id":"gelo","name":"Gelo","priceCents":0,"available":true},{"id":"limao","name":"Limão","priceCents":0,"available":true}]}]}'::jsonb where name = 'Refrigerante lata' and restaurant_id = (select id from restaurants where slug = 'demo');
update items set options = '{"variantLabel":"Sabor","variants":[{"id":"laranja","name":"Laranja","priceCents":1190,"available":true},{"id":"limao","name":"Limão","priceCents":1090,"available":true},{"id":"abacaxi","name":"Abacaxi com hortelã","priceCents":1290,"available":true}],"groups":[{"id":"acucar","name":"Como prefere","min":1,"max":1,"repetir":false,"gratis":0,"porVariacao":{},"options":[{"id":"com","name":"Com açúcar","priceCents":0,"available":true},{"id":"sem","name":"Sem açúcar","priceCents":0,"available":true},{"id":"adocante","name":"Com adoçante","priceCents":0,"available":true}]}]}'::jsonb where name = 'Suco natural' and restaurant_id = (select id from restaurants where slug = 'demo');
update items set options = '{"variantLabel":"Tamanho","variants":[{"id":"300","name":"300 ml","priceCents":1290,"available":true},{"id":"500","name":"500 ml","priceCents":1890,"available":true}],"groups":[]}'::jsonb where name = 'Chope Pilsen' and restaurant_id = (select id from restaurants where slug = 'demo');
update items set options = '{"variantLabel":"","variants":[],"groups":[{"id":"adicionais","name":"Adicionais","min":0,"max":3,"repetir":false,"gratis":0,"porVariacao":{},"options":[{"id":"cheddar","name":"Cheddar","priceCents":500,"available":true},{"id":"bacon","name":"Bacon","priceCents":600,"available":true},{"id":"parmesao","name":"Parmesão ralado","priceCents":400,"available":true}]}]}'::jsonb where name = 'Batata rústica' and restaurant_id = (select id from restaurants where slug = 'demo');
update items set options = '{"variantLabel":"Tamanho","variants":[{"id":"ind","name":"Individual","priceCents":4490,"available":true},{"id":"dois","name":"Pra dois","priceCents":7990,"available":true}],"groups":[{"id":"massa","name":"Massa","min":1,"max":1,"repetir":false,"gratis":0,"porVariacao":{},"options":[{"id":"fettuccine","name":"Fettuccine","priceCents":0,"available":true},{"id":"penne","name":"Penne","priceCents":0,"available":true},{"id":"espaguete","name":"Espaguete","priceCents":0,"available":true},{"id":"nhoque","name":"Nhoque de batata","priceCents":400,"available":true}]},{"id":"molho","name":"Molho","min":1,"max":1,"repetir":false,"gratis":0,"porVariacao":{"dois":{"min":1,"max":2}},"options":[{"id":"bolonhesa","name":"Bolonhesa","priceCents":0,"available":true},{"id":"queijos","name":"Quatro queijos","priceCents":0,"available":true},{"id":"pomodoro","name":"Pomodoro","priceCents":0,"available":true},{"id":"alfredo","name":"Alfredo","priceCents":0,"available":true}]},{"id":"extra","name":"Adicionais","min":0,"max":4,"repetir":true,"gratis":0,"porVariacao":{},"options":[{"id":"frango","name":"Frango grelhado","priceCents":800,"available":true},{"id":"bacon","name":"Bacon","priceCents":600,"available":true},{"id":"cogumelos","name":"Cogumelos","priceCents":700,"available":true},{"id":"parmesao","name":"Parmesão extra","priceCents":400,"available":true}]}]}'::jsonb where name = 'Massa do seu jeito' and restaurant_id = (select id from restaurants where slug = 'demo');

-- conta da mesa: começo da conta atual (fechar a conta zera a mesa pro próximo cliente)
alter table tables add column if not exists opened_at timestamptz;

-- senha dos garçons no tablet (guardada só como hash)
alter table restaurants add column if not exists staff_pin_hash text;

-- avisa a API que o esquema mudou
notify pgrst, 'reload schema';
