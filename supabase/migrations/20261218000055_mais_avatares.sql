-- Mais avatares (spec 0005, seção 4): 8 desenhos novos, pedido do dono em 18/12/2026 (batom,
-- bolsa, sapato de salto, laço, coroa, flor, esmalte e espelho). Expandir: o check de
-- perfis.avatar e kids_criancas.avatar só ganha chaves; tudo o que valia continua valendo, e o
-- código anterior nunca grava as chaves novas.
--
-- Rollback: refazer os dois checks com as 24 chaves de 20261218000050_perfil_e_avatar.sql, depois
-- de `update public.perfis set avatar = null where avatar in ('batom', 'bolsa', 'salto', 'laco',
-- 'coroa', 'flor', 'esmalte', 'espelho')` e o mesmo em kids_criancas.

alter table public.perfis drop constraint if exists perfis_avatar_check;
alter table public.perfis add constraint perfis_avatar_check check (avatar is null or avatar in (
  'gorro', 'presente', 'bola-futebol', 'bola-basquete', 'raquete', 'carro-corrida',
  'violao', 'fone', 'controle', 'skate', 'bicicleta', 'prancha',
  'pipa', 'camera', 'livro', 'xicara', 'sino', 'estrela',
  'bengala', 'meia', 'pinheiro', 'foguete', 'pizza', 'oculos-sol',
  'batom', 'bolsa', 'salto', 'laco', 'coroa', 'flor', 'esmalte', 'espelho'
));

alter table public.kids_criancas drop constraint if exists kids_criancas_avatar_check;
alter table public.kids_criancas add constraint kids_criancas_avatar_check check (avatar is null or avatar in (
  'gorro', 'presente', 'bola-futebol', 'bola-basquete', 'raquete', 'carro-corrida',
  'violao', 'fone', 'controle', 'skate', 'bicicleta', 'prancha',
  'pipa', 'camera', 'livro', 'xicara', 'sino', 'estrela',
  'bengala', 'meia', 'pinheiro', 'foguete', 'pizza', 'oculos-sol',
  'batom', 'bolsa', 'salto', 'laco', 'coroa', 'flor', 'esmalte', 'espelho'
));
