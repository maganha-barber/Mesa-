-- Casa de exemplo (demo): fotos novas e três pratos a mais. Pode rodar mais de uma vez.
-- Rode DEPOIS de publicar o site com as fotos novas.
update items i set photo = '/fotos/lasanha-bolonhesa.jpg' from restaurants r where r.id = i.restaurant_id and r.slug = 'demo' and i.name = 'Lasanha à bolonhesa';
update items i set photo = '/fotos/fettuccine-alfredo.jpg' from restaurants r where r.id = i.restaurant_id and r.slug = 'demo' and i.name = 'Fettuccine Alfredo';
update restaurants set cover_photo = '/fotos/lasanha-bolonhesa.jpg' where slug = 'demo' and cover_photo = '/fotos/lasanha.jpg';

insert into items (restaurant_id, category_id, name, description, price_cents, photo, position)
select r.id, c.id, x.nome, x.descricao, x.preco, x.foto, x.pos
from restaurants r
join categories c on c.restaurant_id = r.id and c.name = 'Pratos'
cross join (values
  ('Strogonoff', 'Com arroz branco e batata palha', 5490, '/fotos/strogonoff.jpg', 5),
  ('Hambúrguer da casa', 'Queijo, bacon e batata frita', 4490, '/fotos/hamburguer.jpg', 6),
  ('Churrasco misto', 'Com arroz, farofa e legumes', 6990, '/fotos/churrasco.jpg', 7)
) x(nome, descricao, preco, foto, pos)
where r.slug = 'demo' and not exists (select 1 from items i where i.restaurant_id = r.id and i.name = x.nome);
