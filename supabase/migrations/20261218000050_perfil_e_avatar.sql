-- Perfil na turma e avatar (spec 0005, fatia 3). Expandir: só acrescenta colunas que aceitam
-- nulo (nulo é "iniciais"), um grant de coluna e um gatilho. O código anterior não lê nem grava
-- `avatar` e segue funcionando (CT-MIG-014).
--
-- `perfis.avatar` e `kids_criancas.avatar`: uma chave da lista fechada do site (RN-251), a mesma
-- de `lib/avatares.ts` (`tests/unit/avatar.test.ts` confere que as duas batem). Nada de URL nem
-- de imagem enviada por alguém.
--
-- Quem troca: a própria pessoa, pela API (grant de update só na coluna) ou pela ação do servidor.
-- A política `perfis_update_dono` não muda: continua recusando a conta de convidado pela API.
-- A conta de convidado troca o avatar só pela ação do servidor (via 2, update só da coluna), e o
-- gatilho `privado.perfis_convidado_trava` recusa, em qualquer caminho, mudar o apelido, o nome
-- e os termos enquanto a conta continua de convidado (RN-252). Criar a conta de convidado e
-- completá-la com o Google continuam passando: nos dois, a marca de convidado muda junto.
-- A criança: só o responsável aceito, pela ação do servidor (via 2), como o resto da ficha.
--
-- Rollback: `drop trigger if exists perfis_convidado_trava on public.perfis;
-- drop function if exists privado.perfis_convidado_trava();
-- revoke update (avatar) on public.perfis from authenticated;
-- alter table public.perfis drop column if exists avatar;
-- alter table public.kids_criancas drop column if exists avatar;`
-- (as colunas saem com os grants de coluna e os checks).

alter table public.perfis add column if not exists avatar text;
alter table public.perfis drop constraint if exists perfis_avatar_check;
alter table public.perfis add constraint perfis_avatar_check check (avatar is null or avatar in (
  'gorro', 'presente', 'bola-futebol', 'bola-basquete', 'raquete', 'carro-corrida',
  'violao', 'fone', 'controle', 'skate', 'bicicleta', 'prancha',
  'pipa', 'camera', 'livro', 'xicara', 'sino', 'estrela',
  'bengala', 'meia', 'pinheiro', 'foguete', 'pizza', 'oculos-sol'
));

alter table public.kids_criancas add column if not exists avatar text;
alter table public.kids_criancas drop constraint if exists kids_criancas_avatar_check;
alter table public.kids_criancas add constraint kids_criancas_avatar_check check (avatar is null or avatar in (
  'gorro', 'presente', 'bola-futebol', 'bola-basquete', 'raquete', 'carro-corrida',
  'violao', 'fone', 'controle', 'skate', 'bicicleta', 'prancha',
  'pipa', 'camera', 'livro', 'xicara', 'sino', 'estrela',
  'bengala', 'meia', 'pinheiro', 'foguete', 'pizza', 'oculos-sol'
));

-- Quem vê o perfil (a pessoa e quem divide grupo com ela) vê o avatar; quem vê a criança (os
-- membros do grupo) vê o dela. Só a pessoa troca o próprio, e só esta coluna a mais.
grant select (avatar) on public.perfis to authenticated;
grant update (avatar) on public.perfis to authenticated;
grant select (avatar) on public.kids_criancas to authenticated;

create or replace function privado.perfis_convidado_trava() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.conta_de_convidado and new.conta_de_convidado and (
       new.apelido is distinct from old.apelido
    or new.nome_completo is distinct from old.nome_completo
    or new.termos_versao is distinct from old.termos_versao
    or new.termos_aceitos_em is distinct from old.termos_aceitos_em) then
    raise exception 'convidado_nao_muda_nome' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function privado.perfis_convidado_trava() from public, anon, authenticated;

drop trigger if exists perfis_convidado_trava on public.perfis;
create trigger perfis_convidado_trava before update on public.perfis
  for each row execute function privado.perfis_convidado_trava();
