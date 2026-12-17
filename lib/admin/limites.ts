/**
 * RN-204. Limites da administração, por conta de administrador. Ao estourar: recusa,
 * grava `admin.limite_estourado` e avisa o dono (um aviso por hora, no máximo).
 * A trava da área depois de três estouros fica para a fatia 7.
 */
import 'server-only';
import { sql } from '@/lib/db';
import { agendarPushDosAvisos } from '@/lib/push';
import { consumir, DIA, HORA } from '@/lib/limite';
import { auditarAdmin } from '@/lib/admin/auditoria';

const LIMITES = {
  consulta: [[30, HORA], [200, DIA]],
  /** Seção 15: páginas da lista de usuários (cada "Carregar mais" conta uma). */
  lista: [[120, HORA], [600, DIA]],
  medida: [[30, HORA]],
  equipe: [[10, HORA]],
  atendimento: [[60, HORA]],
} as const;

export type FamiliaDeLimite = keyof typeof LIMITES;

export const ERRO_LIMITE_ADMIN = 'Você chegou ao limite de ações da administração por agora. O dono foi avisado.';

/** @returns true se cabe no limite. */
export async function dentroDoLimiteAdmin(adminId: string, familia: FamiliaDeLimite): Promise<boolean> {
  for (const [maximo, janela] of LIMITES[familia]) {
    if (!(await consumir(`admin:${familia}:${janela}:${adminId}`, maximo, janela))) {
      await auditarAdmin(null, { adminId, acao: 'admin.limite_estourado', alvoTipo: null, alvoId: null, motivo: null, detalhes: { tipo: familia } });
      const hora = new Date().toISOString().slice(0, 13);
      const avisos = await sql<{ id: string }[]>`
        insert into public.notificacoes (usuario_id, tipo, dados, chave_unica)
        select u.id, 'alerta_administracao', jsonb_build_object('familia', ${familia}::text), 'alerta-admin:' || u.id || ':' || ${hora}::text
          from auth.users u join public.perfis p on p.id = u.id
         where u.raw_app_meta_data ->> 'dono' = 'true'
        on conflict (chave_unica) do nothing
        returning id
      `;
      agendarPushDosAvisos(avisos.map((a) => Number(a.id)));
      return false;
    }
  }
  return true;
}
