/**
 * Entrar pelo celular (spec 0004): a lista de números do grupo, cuidada por quem organiza.
 * Via 2. Toda função aqui é chamada depois de `exigirOrganizador(grupoId)`; o id de quem
 * organiza vem da sessão. Os números da lista só saem daqui para a página de quem organiza
 * (RN-233).
 */
import 'server-only';
import { sql, type Transacao } from '@/lib/db';
import { criarAvisos } from '@/lib/dados/avisos';
import { removerNaTransacao } from '@/lib/dados/membresia';
import { MINIMO_PARTICIPANTES } from '@/lib/servicos/sorteio';

export type NumeroDaLista = {
  numero: string;
  /** Apelido de quem entrou com o número; null quando ainda não entrou. */
  entrouComo: string | null;
  /** Quem entrou é conta de convidado com este mesmo número: dá para zerar o PIN. */
  podeZerarPin: boolean;
};

/** A lista do grupo, na ordem em que os números entraram. */
export async function listarNumeros(grupoId: string): Promise<NumeroDaLista[]> {
  const linhas = await sql<{ numero: string; apelido: string | null; zeravel: boolean }[]>`
    select gc.numero, p.apelido,
           (p.conta_de_convidado and c.numero = gc.numero) as zeravel
      from public.grupo_celulares gc
      left join public.perfis p on p.id = gc.usuario_id
      left join public.celulares c on c.usuario_id = gc.usuario_id
     where gc.grupo_id = ${grupoId}
     order by gc.criado_em, gc.numero
  `;
  return linhas.map((l) => ({ numero: l.numero, entrouComo: l.apelido, podeZerarPin: Boolean(l.zeravel) }));
}

/** RF-232. Liga ou desliga a opção. Desligar guarda a lista (RN-234). */
export async function mudarEntradaPeloCelular(grupoId: string, organizadoraId: string, ligado: boolean): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`update public.grupos set entrar_pelo_celular = ${ligado} where id = ${grupoId}`;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${organizadoraId}, ${ligado ? 'celular.ligar' : 'celular.desligar'}, ${grupoId})`;
  });
}

export type DesfechoAdicionar = { adicionados: number; repetidos: number; semVaga: number };

/**
 * RF-233 e RN-232. Acrescenta números já validados por `lib/celular.ts`. Repetidos na lista
 * são ignorados. A lista tem no máximo o limite de pessoas do grupo; o que passa fica de fora.
 */
export async function adicionarNumeros(grupoId: string, numeros: string[]): Promise<DesfechoAdicionar> {
  return sql.begin(async (tx) => {
    const [g] = await tx<{ limite: number }[]>`select limite from public.grupos where id = ${grupoId} for update`;
    if (!g) return { adicionados: 0, repetidos: 0, semVaga: numeros.length };
    const ja = await tx<{ numero: string }[]>`select numero from public.grupo_celulares where grupo_id = ${grupoId}`;
    const existentes = new Set(ja.map((l) => l.numero));
    const novos = numeros.filter((n) => !existentes.has(n));
    const vagas = Math.max(g.limite - existentes.size, 0);
    const entram = novos.slice(0, vagas);
    if (entram.length) {
      await tx`
        insert into public.grupo_celulares (grupo_id, numero)
        select ${grupoId}, unnest(${entram}::text[])
        on conflict (grupo_id, numero) do nothing
      `;
    }
    return { adicionados: entram.length, repetidos: numeros.length - novos.length, semVaga: novos.length - entram.length };
  });
}

/** RN-235. Tira o número da lista; quem já entrou com ele continua no grupo. */
export async function removerNumero(grupoId: string, numero: string): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`delete from public.grupo_celulares where grupo_id = ${grupoId} and numero = ${numero}`;
    // Tirar o último número que faltava também completa a lista.
    await avisarSeTodosEntraram(tx, grupoId);
  });
}

/**
 * RN-248. Quando todo número da lista já entrou e está no grupo, avisa quem organiza que é
 * hora do sorteio. Só com o grupo aberto e gente bastante para sortear. A chave única leva o
 * tamanho da lista: o aviso sai uma vez, e de novo só se a lista crescer e se completar outra vez.
 */
export async function avisarSeTodosEntraram(tx: Transacao, grupoId: string): Promise<void> {
  const [l] = await tx<{ nome: string; organizador: string | null; numeros: number; faltam: number; participantes: number }[]>`
    select g.nome,
           (select m.usuario_id from public.membros m where m.grupo_id = g.id and m.papel = 'organizador') as organizador,
           (select count(*)::int from public.grupo_celulares gc where gc.grupo_id = g.id) as numeros,
           (select count(*)::int from public.grupo_celulares gc
             where gc.grupo_id = g.id
               and not exists (select 1 from public.membros m where m.grupo_id = g.id and m.usuario_id = gc.usuario_id)) as faltam,
           (select count(*)::int from public.membros m where m.grupo_id = g.id and m.participa_sorteio) as participantes
      from public.grupos g
     where g.id = ${grupoId} and g.status = 'aberto'
  `;
  if (!l?.organizador || l.numeros === 0 || l.faltam > 0 || l.participantes < MINIMO_PARTICIPANTES) return;
  await criarAvisos(tx, [
    { usuarioId: l.organizador, grupoId, tipo: 'todos_entraram', dados: { grupo: l.nome }, chaveUnica: `todos:${grupoId}:${l.numeros}` },
  ]);
}

/**
 * RF-234 e RN-236. Quem entrou com o número sai do grupo pela regra de remoção (desfaz o
 * sorteio, se houver) e o número volta para "Ainda não entrou". Se a conta é de convidado e
 * tem este número, ela perde o número, para que a pessoa certa entre com ele (D4).
 */
export async function liberarNumero(grupoId: string, organizadoraId: string, numero: string): Promise<'ok' | 'encerrado' | 'livre'> {
  return sql.begin(async (tx) => {
    const [l] = await tx<{ usuario_id: string | null }[]>`
      select usuario_id from public.grupo_celulares where grupo_id = ${grupoId} and numero = ${numero} for update
    `;
    if (!l?.usuario_id) return 'livre' as const;
    const alvo = l.usuario_id;
    const r = await removerNaTransacao(tx, grupoId, organizadoraId, alvo);
    if (r === 'encerrado') return 'encerrado' as const;
    await tx`update public.grupo_celulares set usuario_id = null where grupo_id = ${grupoId} and numero = ${numero}`;
    await tx`
      delete from public.celulares c using public.perfis p
       where c.usuario_id = ${alvo} and c.numero = ${numero} and p.id = c.usuario_id and p.conta_de_convidado
    `;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${organizadoraId}, 'celular.liberar', ${grupoId})`;
    return 'ok' as const;
  });
}

/**
 * RF-235. Zera o PIN da conta de convidado que entrou com o número: no próximo acesso, a
 * pessoa cria um PIN novo e a conta continua a mesma.
 */
export async function zerarPin(grupoId: string, organizadoraId: string, numero: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    const zerados = await tx`
      update public.celulares c set pin_hash = null, pin_erros = 0, bloqueado_ate = null
        from public.grupo_celulares gc, public.perfis p
       where gc.grupo_id = ${grupoId} and gc.numero = ${numero} and gc.usuario_id = c.usuario_id
         and c.numero = gc.numero and p.id = c.usuario_id and p.conta_de_convidado
      returning c.usuario_id
    `;
    if (!zerados.length) return false;
    await tx`insert into public.auditoria (usuario_id, acao, alvo) values (${organizadoraId}, 'celular.zerar_pin', ${grupoId})`;
    return true;
  });
}

/** O celular da própria conta, para Minha conta. Só com o id da sessão. */
export async function lerCelularDaConta(usuarioId: string): Promise<string | null> {
  const [c] = await sql<{ numero: string }[]>`select numero from public.celulares where usuario_id = ${usuarioId}`;
  return c?.numero ?? null;
}
