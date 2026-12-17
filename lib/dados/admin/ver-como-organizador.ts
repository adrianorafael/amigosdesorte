/**
 * "Ver como organizador" (spec 0003, seção 17): o administrador vê o grupo como quem organiza
 * vê, só para leitura. Via 2, sempre depois de exigirAdmin(). Daqui só sai quem organiza e o
 * registro da abertura: as telas leem pelas mesmas funções das páginas do grupo, nunca pares,
 * listas de desejos, mensagens anônimas nem conversas.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { auditarAdmin } from '@/lib/admin/auditoria';
import { precisaRegistrarVerComo } from '@/lib/servicos/admin-grupos';

/** Quem organiza o grupo agora, ou null se ninguém. */
export async function organizadorDoGrupo(grupoId: string): Promise<string | null> {
  const [l] = await sql<{ usuario_id: string }[]>`
    select usuario_id from public.membros where grupo_id = ${grupoId} and papel = 'organizador' order by entrou_em limit 1
  `;
  return l?.usuario_id ?? null;
}

/**
 * Registra a abertura na auditoria do grupo (`admin.ver_como_organizador`, com o administrador
 * como quem fez) e na auditoria da administração, numa transação, no máximo uma vez a cada 30
 * minutos por grupo e administrador. Sem detalhes: nada de página, texto ou pessoa vista.
 *
 * @returns true se gravou agora; false se já havia registro dentro da janela
 */
export async function registrarVerComoOrganizador(adminId: string, grupoId: string): Promise<boolean> {
  return sql.begin(async (tx) => {
    // Duas abas abrindo ao mesmo tempo não gravam duas vezes.
    await tx`select pg_advisory_xact_lock(hashtextextended(${`ver-como:${adminId}:${grupoId}`}, 0))`;
    const [l] = await tx<{ ultimo: Date | null; agora: Date }[]>`
      select max(criado_em) as ultimo, now() as agora from public.auditoria
       where usuario_id = ${adminId} and acao = 'admin.ver_como_organizador' and alvo = ${grupoId}
    `;
    if (!precisaRegistrarVerComo(l?.ultimo ?? null, l?.agora ?? new Date())) return false;
    await tx`select privado.registrar_evento_do_grupo(${grupoId}, 'admin.ver_como_organizador', ${adminId}, null, '{}'::jsonb)`;
    await auditarAdmin(tx, { adminId, acao: 'admin.ver_como_organizador', alvoTipo: 'grupo', alvoId: grupoId, motivo: null });
    return true;
  });
}
