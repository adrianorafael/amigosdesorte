import type { Grupo } from '@/lib/dados/grupos';
import type { VisaoDoGrupo } from '@/lib/visao-do-grupo';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { InterruptorDoGrupo } from '@/components/celulares/interruptor-do-grupo';
import { SecaoAdicionarNumeros } from '@/components/celulares/secao-adicionar';
import { SecaoListaDeNumeros } from '@/components/celulares/secao-lista';

/**
 * Spec 0004, RF-232 a RF-235: o interruptor, a lista de números e, por número, quem entrou.
 * Só quem organiza vê (RN-233); nem aqui aparece quem tirou quem. Na leitura do
 * administrador, só a lista, com o ⋮ desabilitado.
 */
export async function TelaCelulares({ visao, grupo }: { visao: VisaoDoGrupo; grupo: Grupo }) {
  const id = visao.grupoId;
  const encerrado = grupo.soLeitura || visao.leitura;

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Entrar pelo celular"
        quemVe={visao.leitura ? 'Só quem organiza vê estes números. Ninguém mais do grupo vê.' : 'Só você, que organiza, vê estes números. Ninguém mais do grupo vê.'} />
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
