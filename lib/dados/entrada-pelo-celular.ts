/**
 * Entrar pelo celular, lado de quem entra (spec 0004, RF-236 a RF-240). Via 2. Quem chama
 * ainda não tem sessão: o número e o código vêm do formulário e são conferidos aqui contra
 * a lista do grupo. O PIN só existe como parâmetro desta consulta e como hash no banco.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { avisarSeTodosEntraram } from '@/lib/dados/celulares';

/** Erros de PIN seguidos que bloqueiam o número, e por quanto tempo (RN-239). */
export const ERROS_ATE_BLOQUEAR = 5;
export const MINUTOS_DE_BLOQUEIO = 15;

export type GrupoDoCelular = { grupoId: string; nome: string; status: 'aberto' | 'sorteado' | 'encerrado'; cheio: boolean };

/** O grupo do código ativo, só se ele tem "Entrar pelo celular" ligado. */
export async function grupoComEntradaPeloCelular(codigo: string): Promise<GrupoDoCelular | null> {
  const [g] = await sql<{ id: string; nome: string; status: GrupoDoCelular['status']; cheio: boolean }[]>`
    select g.id, g.nome, g.status, g.total_membros >= g.limite as cheio
      from public.convites c join public.grupos g on g.id = c.grupo_id
     where c.codigo = ${codigo} and c.revogado_em is null and g.entrar_pelo_celular
       and g.bloqueado_em is null and g.suspenso_em is null
  `;
  return g ? { grupoId: g.id, nome: g.nome, status: g.status, cheio: g.cheio } : null;
}

/**
 * O que fazer com o número digitado no convite do grupo:
 * - `fora`: fora da lista, ou já usado por outra pessoa (a mesma resposta, RN-240);
 * - `primeiro`: número livre, a pessoa cria a conta de convidado;
 * - `novo-pin`: conta de convidado com o PIN zerado (RF-235);
 * - `pin`: conta de convidado com PIN;
 * - `google`: o número é de uma conta completa, que entra pelo Google (D6).
 */
export type SituacaoDoNumero = 'fora' | 'primeiro' | 'novo-pin' | 'pin' | 'google';

export async function situacaoDoNumero(grupoId: string, numero: string): Promise<SituacaoDoNumero> {
  const [l] = await sql<{ entrou: string | null; dono: string | null; convidado: boolean | null; tem_pin: boolean | null }[]>`
    select gc.usuario_id as entrou, c.usuario_id as dono, p.conta_de_convidado as convidado, c.pin_hash is not null as tem_pin
      from public.grupo_celulares gc
      left join public.celulares c on c.numero = gc.numero
      left join public.perfis p on p.id = c.usuario_id
     where gc.grupo_id = ${grupoId} and gc.numero = ${numero}
  `;
  if (!l) return 'fora';
  // Quem entrou com o número neste grupo não é mais o dono dele: o número já é de outra pessoa.
  if (l.entrou && l.entrou !== l.dono) return 'fora';
  if (!l.dono) return 'primeiro';
  if (!l.convidado) return 'google';
  return l.tem_pin ? 'pin' : 'novo-pin';
}

/** Dono do número, se for conta de convidado. */
export async function contaDeConvidadoDoNumero(numero: string): Promise<{ usuarioId: string; temPin: boolean } | null> {
  const [c] = await sql<{ usuario_id: string; tem_pin: boolean }[]>`
    select c.usuario_id, c.pin_hash is not null as tem_pin
      from public.celulares c join public.perfis p on p.id = c.usuario_id
     where c.numero = ${numero} and p.conta_de_convidado
  `;
  return c ? { usuarioId: c.usuario_id, temPin: c.tem_pin } : null;
}

/**
 * Grava o perfil e o celular da conta de convidado recém-criada no Supabase Auth, numa
 * transação. Devolve false se o número ganhou dono nesse meio tempo (a conta deve ser apagada).
 */
export async function gravarContaDeConvidado(
  usuarioId: string, numero: string, nome: string, pin: string, versaoDosTermos: string,
): Promise<boolean> {
  try {
    await sql.begin(async (tx) => {
      await tx`
        update public.perfis
           set apelido = ${nome}, nome_completo = ${nome.length >= 3 ? nome : null}, conta_de_convidado = true,
               termos_versao = ${versaoDosTermos}, termos_aceitos_em = now(), cadastro_completo_em = now()
         where id = ${usuarioId}
      `;
      await tx`
        insert into public.celulares (usuario_id, numero, pin_hash)
        values (${usuarioId}, ${numero}, extensions.crypt(${pin}, extensions.gen_salt('bf', 10)))
      `;
    });
    return true;
  } catch (e) {
    // 23505: o número já tem dono (unique). Qualquer outro erro sobe.
    if ((e as { code?: string }).code === '23505') return false;
    throw e;
  }
}

/** RF-235: grava o PIN novo de quem teve o PIN zerado. Só vale se ainda está zerado. */
export async function gravarPinNovo(usuarioId: string, numero: string, pin: string): Promise<boolean> {
  const r = await sql`
    update public.celulares set pin_hash = extensions.crypt(${pin}, extensions.gen_salt('bf', 10)), pin_erros = 0, bloqueado_ate = null
     where usuario_id = ${usuarioId} and numero = ${numero} and pin_hash is null
    returning usuario_id
  `;
  return r.length === 1;
}

/**
 * RN-239: confere o PIN do número com a linha travada. Errou: soma um erro, e no quinto
 * bloqueia por 15 minutos. Acertou: zera os erros. Número bloqueado nem compara.
 *
 * @returns o id da conta de convidado, ou null (número sem conta, bloqueado ou PIN errado).
 */
export async function conferirPin(numero: string, pin: string): Promise<string | null> {
  return sql.begin(async (tx) => {
    const [c] = await tx<{ usuario_id: string; certo: boolean; bloqueado: boolean; erros: number }[]>`
      select c.usuario_id, coalesce(c.pin_hash = extensions.crypt(${pin}, c.pin_hash), false) as certo,
             coalesce(c.bloqueado_ate > now(), false) as bloqueado, c.pin_erros as erros
        from public.celulares c join public.perfis p on p.id = c.usuario_id
       where c.numero = ${numero} and p.conta_de_convidado and c.pin_hash is not null
       for update of c
    `;
    if (!c || c.bloqueado) return null;
    if (c.certo) {
      await tx`update public.celulares set pin_erros = 0, bloqueado_ate = null where usuario_id = ${c.usuario_id}`;
      return c.usuario_id;
    }
    const erros = c.erros + 1;
    if (erros >= ERROS_ATE_BLOQUEAR) {
      await tx`
        update public.celulares set pin_erros = 0, bloqueado_ate = now() + make_interval(mins => ${MINUTOS_DE_BLOQUEIO})
         where usuario_id = ${c.usuario_id}
      `;
    } else {
      await tx`update public.celulares set pin_erros = ${erros} where usuario_id = ${c.usuario_id}`;
    }
    return null;
  });
}

/**
 * Marca na lista do grupo quem entrou com o número, se ainda está livre. Se era o último
 * que faltava, avisa quem organiza que já dá para sortear (RN-248).
 */
export async function marcarQuemEntrou(grupoId: string, numero: string, usuarioId: string): Promise<void> {
  await sql.begin(async (tx) => {
    const marcados = await tx`
      update public.grupo_celulares set usuario_id = ${usuarioId}
       where grupo_id = ${grupoId} and numero = ${numero} and usuario_id is null
      returning numero
    `;
    if (marcados.length) await avisarSeTodosEntraram(tx, grupoId);
  });
}

/**
 * Spec 0004, RF-241: a conta de convidado que ligou o Google vira conta completa. O número
 * fica, o PIN sai (quem tem Google entra pelo Google) e o nome completo vem do Google quando
 * a pessoa ainda não tinha um. Grupos, listas, porta, pares e mensagens não mudam: a conta é
 * a mesma, com o mesmo id.
 *
 * @param usuarioId conta de convidado da sessão, conferida pelo chamador
 * @param nomeDoGoogle nome que o Google devolveu, ou null
 * @returns true se a conta era de convidado e virou completa
 */
export async function completarContaDeConvidado(usuarioId: string, nomeDoGoogle: string | null): Promise<boolean> {
  const nome = nomeDoGoogle && nomeDoGoogle.trim().length >= 3 ? nomeDoGoogle.trim().slice(0, 80) : null;
  return sql.begin(async (tx) => {
    const r = await tx`
      update public.perfis
         set conta_de_convidado = false, nome_completo = coalesce(nome_completo, ${nome})
       where id = ${usuarioId} and conta_de_convidado
    `;
    if (r.count === 0) return false;
    await tx`update public.celulares set pin_hash = null, pin_erros = 0, bloqueado_ate = null where usuario_id = ${usuarioId}`;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${usuarioId}, 'conta.completada_com_google', null)`;
    return true;
  });
}
