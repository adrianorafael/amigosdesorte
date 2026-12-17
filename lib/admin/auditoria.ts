/**
 * RN-201. Toda ação e toda consulta da administração passa por aqui, na mesma transação
 * do efeito. Nunca grava e-mail, código de convite, texto de mensagem ou par.
 */
import 'server-only';
import type { Transacao } from '@/lib/db';
import { sql } from '@/lib/db';
import { detalhesValidos } from '@/lib/servicos/administracao';

export type AcaoAdmin =
  | 'admin.usuario.consultar' | 'admin.usuario.listar' | 'admin.usuario.restringir' | 'admin.usuario.suspender' | 'admin.usuario.banir'
  | 'admin.usuario.encerrar_sessoes' | 'admin.usuario.desfazer_medida'
  | 'admin.equipe.dar_papel' | 'admin.equipe.tirar_papel'
  | 'admin.atendimento.responder' | 'admin.atendimento.arquivar' | 'admin.atendimento.ver_email'
  | 'admin.denuncia.arquivar' | 'admin.denuncia.remover_capa' | 'admin.denuncia.excluir_grupo'
  | 'admin.grupo.consultar' | 'admin.grupo.bloquear' | 'admin.grupo.desbloquear' | 'admin.grupo.suspender' | 'admin.grupo.reativar'
  | 'admin.ver_como_organizador'
  | 'admin.limite_estourado';

export type AlvoTipo = 'usuario' | 'grupo' | 'denuncia' | 'atendimento' | 'sancao' | 'nao_encontrado';

export type RegistroAdmin = {
  adminId: string;
  acao: AcaoAdmin;
  alvoTipo: AlvoTipo | null;
  alvoId: string | null;
  motivo: string | null;
  detalhes?: Record<string, string | number | null>;
};

export async function auditarAdmin(tx: Transacao | null, r: RegistroAdmin): Promise<void> {
  if (!detalhesValidos(r.detalhes)) throw new Error('detalhes de auditoria fora da lista');
  const q = tx ?? sql;
  await q`
    insert into public.auditoria (usuario_id, acao, alvo, alvo_tipo, motivo, detalhes)
    values (${r.adminId}, ${r.acao}, ${r.alvoId}, ${r.alvoTipo}, ${r.motivo ? r.motivo.slice(0, 500) : null},
            ${r.detalhes ? q.json(r.detalhes) : null})
  `;
}
