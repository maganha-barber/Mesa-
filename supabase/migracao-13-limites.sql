-- Mesaí · migração 13: limite de tentativas contra robôs (pode rodar mais de uma vez)
-- Conta quantas vezes uma "chave" (IP, mesa, conta) fez algo numa janela de tempo.
-- Fica no banco porque a Vercel roda várias cópias do servidor ao mesmo tempo.

create table if not exists rate_limits (
  chave text primary key,
  inicio timestamptz not null default now(),
  contagem int not null default 0
);
alter table rate_limits enable row level security;  -- ninguém de fora lê nem escreve

-- Soma 1 e diz se ainda está dentro do limite. Atômico: dois pedidos juntos não passam os dois.
create or replace function bater_limite(p_chave text, p_max int, p_segundos int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  insert into rate_limits as r (chave, inicio, contagem) values (p_chave, now(), 1)
  on conflict (chave) do update
    set contagem = case when r.inicio < now() - make_interval(secs => p_segundos) then 1 else r.contagem + 1 end,
        inicio   = case when r.inicio < now() - make_interval(secs => p_segundos) then now() else r.inicio end
  returning contagem into n;
  -- de vez em quando limpa as chaves velhas
  if random() < 0.01 then delete from rate_limits where inicio < now() - interval '1 day'; end if;
  return n <= p_max;
end $$;

revoke all on function bater_limite(text, int, int) from public, anon, authenticated;
grant execute on function bater_limite(text, int, int) to service_role;

notify pgrst, 'reload schema';
