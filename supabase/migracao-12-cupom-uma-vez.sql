-- Mesaí · migração 12: cupom vale uma vez por CPF/CNPJ, por celular e por conta (pode rodar mais de uma vez)
-- O registro fica mesmo se a casa ou a conta forem apagadas: criar outra conta não dá o desconto de novo.
-- Guarda só o "hash" do documento e do celular (não dá pra ler o número de volta).

create table if not exists coupon_uses (
  id uuid primary key default gen_random_uuid(),
  coupon_code text not null,
  doc_hash text not null,
  phone_hash text,
  user_id uuid,                                                        -- sem ligação: fica depois de apagar a conta
  restaurant_id uuid references restaurants(id) on delete set null,
  name_key text,                                                       -- nome da casa sem acento, espaço nem número
  ip_hash text,                                                        -- IP de quem cadastrou (hash)
  suspeita text,                                                       -- por que o admin deve olhar (mesmo nome, mesmo IP)
  created_at timestamptz not null default now()
);
alter table coupon_uses add column if not exists name_key text;
alter table coupon_uses add column if not exists ip_hash text;
alter table coupon_uses add column if not exists suspeita text;
create unique index if not exists coupon_uses_doc_idx on coupon_uses (coupon_code, doc_hash);
create index if not exists coupon_uses_phone_idx on coupon_uses (coupon_code, phone_hash);
create index if not exists coupon_uses_user_idx on coupon_uses (coupon_code, user_id);
create index if not exists coupon_uses_name_idx on coupon_uses (coupon_code, name_key);
create index if not exists coupon_uses_ip_idx on coupon_uses (coupon_code, ip_hash);
alter table coupon_uses enable row level security;  -- só o servidor lê e grava

-- casas que já usaram cupom entram no registro
insert into coupon_uses (coupon_code, doc_hash, phone_hash, user_id, restaurant_id, name_key, created_at)
select r.coupon_code,
       encode(sha256(convert_to('mesai-cupom|doc:' || r.billing_doc, 'UTF8')), 'hex'),
       case when r.billing_phone is null then null else encode(sha256(convert_to('mesai-cupom|tel:' || r.billing_phone, 'UTF8')), 'hex') end,
       (select m.user_id from restaurant_members m where m.restaurant_id = r.id and m.role = 'dono' limit 1),
       r.id,
       regexp_replace(regexp_replace(lower(translate(r.name, 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9]', '', 'g'), '[0-9]+$', ''),
       r.created_at
from restaurants r
where r.coupon_code is not null and r.billing_doc is not null
on conflict do nothing;

notify pgrst, 'reload schema';
