import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { fichaDoGrupo, listarEventosDoGrupo, pessoasDaAuditoria, registrarConsultaDoGrupo } from '@/lib/dados/admin/grupos';
import { AuditoriaDoGrupo } from '@/components/admin/auditoria-do-grupo';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Auditoria do grupo' };

/**
 * Spec 0003, seção 16: tudo o que aconteceu no grupo, do mais novo para o mais antigo, com
 * filtros por tipo de ação, pessoa e período. A primeira página vem do servidor; as outras,
 * de uma ação, sem query string.
 */
export default async function AuditoriaDoGrupoPagina({ params }: { params: Promise<{ id: string }> }) {
  const { sessao } = await exigirAdmin();
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const g = await fichaDoGrupo(id);
  if (!g) notFound();
  await registrarConsultaDoGrupo(sessao.usuarioId, id, 'auditoria');
  const [primeira, pessoas] = await Promise.all([
    listarEventosDoGrupo(id, { tipo: 'todos', pessoa: null, de: null, ate: null }, null),
    pessoasDaAuditoria(id),
  ]);
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" href={rota.adminGrupo(id)}><span aria-hidden="true">‹</span>&nbsp;{g.nome}</Link>
        <h1 className="slab h2">Auditoria do grupo</h1>
        <p className="cap" style={{ marginTop: 8 }}>
          Quem fez o quê e quando. Pares do sorteio, textos de posts e mensagens, quem denunciou e nomes de crianças nunca aparecem aqui.
        </p>
      </div>
      <div className="sheet">
        <div className="wrap">
          <AuditoriaDoGrupo
            grupoId={id}
            pessoas={pessoas}
            inicial={primeira.eventos.map((e) => ({ ...e, criadoEm: e.criadoEm.toISOString() }))}
            proximoInicial={primeira.proximo}
          />
        </div>
      </div>
    </>
  );
}
