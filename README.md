# Mesaí

Cardápio e pedido direto da mesa. O cliente aponta a câmera pro QR da mesa (ou usa o tablet), vê o cardápio com foto, pede, chama o garçom e pede a conta. O restaurante recebe tudo num painel que atualiza sozinho.

SaaS com mensalidade: um único banco para todos os restaurantes.

## Telas

| Rota | O que é |
|---|---|
| `/` | Landing, com a demonstração ao vivo (cardápio + cozinha lado a lado) |
| `/m/[token]` | Cardápio da mesa (o QR leva pra cá) |
| `/entrar` | Login e criação de conta do restaurante |
| `/painel` | Casas da conta logada; cadastro de casa nova |
| `/painel/[slug]` | Pedidos, chamados, mesas com QR e cardápio. Só para membros da casa |

O restaurante de exemplo (`/painel/demo`, mesas `demo-1` a `demo-8`) fica aberto para demonstração.

## Rodar

```bash
npm install
cp .env.example .env.local   # preencha com as chaves do Supabase
npm run dev
```

Sem as chaves, o app roda em **modo local**, com tudo na memória e sem login.

## Supabase

1. Rode `supabase/migracao-inicial.sql` no SQL Editor. Pode rodar de novo sem problema.
2. Copie a URL, a anon key e a service role key para o `.env.local` (e para as variáveis de ambiente da Vercel).
3. Em **Authentication → URL Configuration**, coloque o domínio do site em *Site URL* e `https://SEU-DOMINIO/auth/callback` em *Redirect URLs*.

O RLS fica ligado em todas as tabelas, sem nenhuma policy pública. O navegador nunca fala direto com o banco: tudo passa pelas rotas `/api`, que conferem quem chama e usam a service role.

## Identidade

Jabuticaba `#3A1230`, Manga `#FFB000`, Goiabada `#B3284C`, Louça `#F6F1F5`. Gabarito nos títulos e preços, Atkinson Hyperlegible Next na interface. O acento do "í" (`components/Marca.tsx`) é o sinal da marca.

As fotos de exemplo em `public/fotos` têm licença aberta. Os créditos estão em `public/fotos/credits.json` e no rodapé da landing.
