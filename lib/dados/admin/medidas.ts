/**
 * Administração: medidas em pessoas (spec 0003, RN-206 a RN-211) e a equipe (RN-224).
 * Cada efeito e a sua auditoria vão na mesma transação. As chamadas ao Supabase Auth
 * (banir, tirar o papel) vêm depois, fora dela, porque não participam da transação.
 * Este arquivo não lê o sorteio: a saída dos grupos usa a mesma rotina da exclusão de conta.
 */
import 'server-only';
import { sql, ErroDeNegocio, type Transacao } from '@/lib/db';
import { criarClienteAdmin } from '@/lib/supabase/server';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { sairDeTodosOsGrupos } from '@/lib/dados/conta';
import { apagarArquivos } from '@/lib/dados/capas';
import { criarAvisos } from '@/lib/dados/avisos';
import { hmacsDaConta } from '@/lib/dados/medidas';
import { MESES_DA_IDENTIDADE_BANIDA, TETO_DA_EQUIPE, type Categoria } from '@/lib/servicos/administracao';
import { papelDoAlvo } from '@/lib/dados/admin/usuarios';

/** Cem anos: o `ban_duration` do Supabase Auth não tem "para sempre". */
const BANIMENTO = '876000h';

/** RN-206: ninguém aplica medida em si, no dono, nem administrador em administrador. */
export async function conferirAlvo(adminId: string, alvoId: string): Promise<{ apelido: string | null }> {
  if (adminId === alvoId) throw new ErroDeNegocio('Você não aplica medida na sua própria conta.');
  const alvo = await papelDoAlvo(alvoId);
  if (!alvo) throw new ErroDeNegocio('Essa conta não existe mais.');
  if (alvo.dono) throw new ErroDeNegocio('Ninguém aplica medida na conta do dono.');
  if (alvo.admin) throw new ErroDeNegocio('Esta conta é da equipe. Primeiro o dono tira o papel de administrador.');
  return { apelido: alvo.apelido };
}

type NovaMedida = {
  adminId: string;
  usuarioId: string;
  tipo: 'restricao' | 'suspensao';
  dias: number | null;
  categoria: Categoria;
  motivo: string;
};

/** Restringe ou suspende. Uma medida ativa por tipo: a nova substitui a anterior. */
export async function aplicarMedida(m: NovaMedida): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      update public.sancoes set desfeita_em = now(), desfeita_por = ${m.adminId}, motivo_da_reversao = 'Substituída por uma medida nova.'
       where usuario_id = ${m.usuarioId} and tipo = ${m.tipo} and desfeita_em is null
    `;
    const [s] = await tx<{ id: string; ate: Date | null }[]>`
      insert into public.sancoes (alvo_tipo, usuario_id, tipo, categoria, motivo, ate, aplicada_por)
      values ('usuario', ${m.usuarioId}, ${m.tipo}, ${m.categoria}, ${m.motivo},
              case when ${m.dias}::int is null then null else now() + make_interval(days => ${m.dias}::int) end, ${m.adminId})
      returning id, ate
    `;
    // Sempre há aviso de suspensão e de bloqueio (pedido do dono, seção 15).
    await criarAvisos(tx, [{
      usuarioId: m.usuarioId, grupoId: null, tipo: m.tipo === 'restricao' ? 'conta_restrita' : 'conta_bloqueada',
      dados: { ate: s?.ate ? s.ate.toISOString() : null }, chaveUnica: `${m.tipo === 'restricao' ? 'restrita' : 'bloqueada'}:${s?.id}`,
    }]);
    await auditarAdmin(tx, {
      adminId: m.adminId, acao: m.tipo === 'restricao' ? 'admin.usuario.restringir' : 'admin.usuario.suspender',
      alvoTipo: 'usuario', alvoId: m.usuarioId, motivo: m.motivo, detalhes: { dias: m.dias, categoria: m.categoria },
    });
  });
}

/**
 * RN-209 e seção 15. Em transação: sai dos grupos como na exclusão de conta (transfere ou
 * exclui os que organiza, desfaz o sorteio dos grupos sorteados com o aviso de sempre), grava
 * a medida e os HMAC do e-mail, dos provedores e do celular, por 24 meses a partir de agora. Depois: banimento
 * no Supabase Auth e fim das sessões. Não se desfaz pela administração.
 */
export async function banir(adminId: string, usuarioId: string, categoria: Categoria, motivo: string): Promise<void> {
  const hmacs = await hmacsDaConta(usuarioId);
  const capas = await sql.begin(async (tx) => {
    const c = await sairDeTodosOsGrupos(tx, usuarioId, new Map());
    const [s] = await tx<{ id: string }[]>`
      insert into public.sancoes (alvo_tipo, usuario_id, tipo, categoria, motivo, aplicada_por)
      values ('usuario', ${usuarioId}, 'banimento', ${categoria}, ${motivo}, ${adminId}) returning id
    `;
    for (const h of hmacs) {
      await tx`
        insert into public.identidades_banidas (identificador_hmac, sancao_id, expira_em, criado_em)
        values (${h}, ${s!.id}, now() + make_interval(months => ${MESES_DA_IDENTIDADE_BANIDA}::int), now())
        on conflict (identificador_hmac) do update
          set sancao_id = excluded.sancao_id, expira_em = excluded.expira_em, criado_em = excluded.criado_em
      `;
    }
    await auditarAdmin(tx, { adminId, acao: 'admin.usuario.banir', alvoTipo: 'usuario', alvoId: usuarioId, motivo, detalhes: { categoria } });
    return c;
  });
  if (capas.length) await apagarArquivos(capas);
  const { error } = await criarClienteAdmin().auth.admin.updateUserById(usuarioId, { ban_duration: BANIMENTO });
  if (error) throw new Error('banimento no Auth: ' + error.message);
  await apagarSessoes(usuarioId);
}

/**
 * Apaga as sessões da pessoa em `auth.sessions` (as renovações caem em cascata), para a
 * renovação não devolver token novo. Conferido no Supabase local: o papel `postgres`
 * apaga essas linhas. Se um dia não puder, o caminho da RN-211 é um `ban_duration` curto.
 */
async function apagarSessoes(usuarioId: string): Promise<void> {
  try {
    await sql`delete from auth.sessions where user_id = ${usuarioId}`;
  } catch {
    const { error } = await criarClienteAdmin().auth.admin.updateUserById(usuarioId, { ban_duration: '1h' });
    if (error) throw new Error('saída forçada no Auth: ' + error.message);
  }
}

/** RN-211. Marco de tempo (token anterior não vale) e as sessões apagadas. */
export async function encerrarSessoes(adminId: string | null, usuarioId: string, categoria: Categoria, motivo: string, tx?: Transacao): Promise<void> {
  const gravar = async (t: Transacao) => {
    await t`
      insert into public.sancoes (alvo_tipo, usuario_id, tipo, categoria, motivo, aplicada_por)
      values ('usuario', ${usuarioId}, 'saida_forcada', ${categoria}, ${motivo}, ${adminId})
    `;
    if (adminId) {
      await auditarAdmin(t, { adminId, acao: 'admin.usuario.encerrar_sessoes', alvoTipo: 'usuario', alvoId: usuarioId, motivo, detalhes: { categoria } });
    }
  };
  if (tx) await gravar(tx);
  else await sql.begin(gravar);
  await apagarSessoes(usuarioId);
}

/**
 * Desfaz uma suspensão (`restricao`) ou um bloqueio (`suspensao`). O banimento não se desfaz
 * pela administração (seção 15): a identidade banida vale 24 meses.
 */
export async function desfazerMedida(adminId: string, usuarioId: string, sancaoId: number, motivo: string): Promise<void> {
  await sql.begin(async (tx) => {
    const [s] = await tx<{ tipo: string }[]>`
      update public.sancoes set desfeita_em = now(), desfeita_por = ${adminId}, motivo_da_reversao = ${motivo}
       where id = ${sancaoId} and usuario_id = ${usuarioId} and desfeita_em is null
         and tipo in ('restricao', 'suspensao')
      returning tipo
    `;
    if (!s) throw new ErroDeNegocio('Essa medida já não está valendo ou não se desfaz por aqui.');
    await criarAvisos(tx, [{
      usuarioId, grupoId: null, tipo: s.tipo === 'restricao' ? 'conta_reativada' : 'conta_desbloqueada',
      chaveUnica: `desfeita:${sancaoId}`,
    }]);
    await auditarAdmin(tx, {
      adminId, acao: 'admin.usuario.desfazer_medida', alvoTipo: 'usuario', alvoId: usuarioId, motivo, detalhes: { tipo: s.tipo },
    });
  });
}

/**
 * RN-224. Só o dono chama (exigirDono). Conta com cadastro completo, sem medida ativa,
 * e a equipe com menos de TETO_DA_EQUIPE administradores além do dono.
 */
export async function darPapel(donoId: string, usuarioId: string, motivo: string): Promise<void> {
  await sql.begin(async (tx) => {
    // Trava a equipe: dois pedidos ao mesmo tempo não passam juntos do teto.
    await tx`select pg_advisory_xact_lock(hashtext('admin:equipe'))`;
    const [alvo] = await tx<{ papel: string | null; completo: boolean; medida: boolean }[]>`
      select u.raw_app_meta_data ->> 'papel' as papel, p.cadastro_completo_em is not null as completo,
             exists (select 1 from public.sancoes s where s.usuario_id = u.id and s.tipo in ('restricao', 'suspensao', 'banimento')
                      and s.desfeita_em is null and (s.ate is null or s.ate > now())) as medida
        from auth.users u join public.perfis p on p.id = u.id where u.id = ${usuarioId}
    `;
    if (!alvo || !alvo.completo) throw new ErroDeNegocio('Essa conta ainda não terminou o cadastro.');
    if (alvo.papel === 'admin') throw new ErroDeNegocio('Essa conta já é da equipe.');
    if (alvo.medida) throw new ErroDeNegocio('Essa conta está com uma medida valendo.');
    const [n] = await tx<{ total: number }[]>`
      select count(*)::int as total from auth.users
       where raw_app_meta_data ->> 'papel' = 'admin' and coalesce(raw_app_meta_data ->> 'dono', '') <> 'true'
    `;
    if ((n?.total ?? 0) >= TETO_DA_EQUIPE) throw new ErroDeNegocio(`A equipe já tem ${TETO_DA_EQUIPE} pessoas além de você. Tire alguém antes.`);
    await auditarAdmin(tx, { adminId: donoId, acao: 'admin.equipe.dar_papel', alvoTipo: 'usuario', alvoId: usuarioId, motivo });
    // Dentro da transação: se o Auth recusar, a auditoria também volta.
    const { error } = await criarClienteAdmin().auth.admin.updateUserById(usuarioId, { app_metadata: { papel: 'admin' } });
    if (error) throw new Error('dar papel no Auth: ' + error.message);
  });
}

/** RN-224. Tirar o papel vale na hora (RN-200) e encerra as sessões da conta (RN-211). */
export async function tirarPapel(donoId: string, usuarioId: string, motivo: string): Promise<void> {
  if (donoId === usuarioId) throw new ErroDeNegocio('O dono não tira o próprio papel por aqui.');
  const alvo = await papelDoAlvo(usuarioId);
  if (!alvo?.admin) throw new ErroDeNegocio('Essa conta não é da equipe.');
  if (alvo.dono) throw new ErroDeNegocio('O papel do dono não sai por aqui.');
  // `null` apaga a chave: o Supabase Auth junta o app_metadata enviado ao que já existe.
  const { error } = await criarClienteAdmin().auth.admin.updateUserById(usuarioId, { app_metadata: { papel: null } });
  if (error) throw new Error('tirar papel no Auth: ' + error.message);
  await sql.begin(async (tx) => {
    await auditarAdmin(tx, { adminId: donoId, acao: 'admin.equipe.tirar_papel', alvoTipo: 'usuario', alvoId: usuarioId, motivo });
    await encerrarSessoes(null, usuarioId, 'seguranca_da_conta', 'Papel de administrador retirado pelo dono.', tx);
  });
}
