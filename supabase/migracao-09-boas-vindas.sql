-- Mesaí · migração 09: textos da tela de boas-vindas (pode rodar mais de uma vez)
-- Guarda o que o dono escreve na aba Visual: {"saudacao": "...", "titulo": "...", "texto": "...", "botao": "...",
-- "pergunta": "...", "escuro": 70, "qr": true}. Vazio = textos padrão do Mesaí.

alter table restaurants add column if not exists boas_vindas jsonb;

notify pgrst, 'reload schema';
