-- Mesaí: taxa de serviço, motivo do cancelamento que o cliente vê e o lugar das fotos do cardápio.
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

-- avisa a API que o esquema mudou
notify pgrst, 'reload schema';
