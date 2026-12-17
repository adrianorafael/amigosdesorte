import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirOrganizador, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { InterruptorDoGrupo } from '@/components/celulares/interruptor-do-grupo';
import { SecaoAdicionarNumeros } from '@/components/celulares/secao-adicionar';
import { SecaoListaDeNumeros } from '@/components/celulares/secao-lista';

export const metadata: Metadata = { title: 'Entrar pelo celular' };

/**
 * Spec 0004, RF-232 a RF-235: o interruptor, a lista de números e, por número, quem entrou.
 * Só quem organiza vê (RN-233); nem aqui aparece quem tirou quem.
 */
export default async function CelularesDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  await exigirOrganizador(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const encerrado = grupo.status === 'encerrado';

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Entrar pelo celular"
        quemVe="Só você, que organiza, vê estes números. Ninguém mais do grupo vê." />
      <div className="sheet">
        <div className="wrap miolo secoes">
          {!encerrado && (
            <section aria-label="Opção do grupo">
              <InterruptorDoGrupo grupoId={id} ligado={grupo.entrarPeloCelular} />
            </section>
          )}
          {!encerrado && <SecaoAdicionarNumeros grupoId={id} />}
          <SecaoListaDeNumeros grupoId={id} status={grupo.status} />
        </div>
      </div>
    </div>
  );
}
