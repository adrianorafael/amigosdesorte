import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirOrganizador, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarNumeros } from '@/lib/dados/celulares';
import { formatarCelular } from '@/lib/celular';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { InterruptorDoGrupo } from '@/components/celulares/interruptor-do-grupo';
import { FormAdicionarCelulares } from '@/components/celulares/form-adicionar';
import { liberarCelular, removerCelular, zerarPinDoCelular } from '@/actions/celulares';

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
  const numeros = await listarNumeros(id);
  const encerrado = grupo.status === 'encerrado';
  const sorteado = grupo.status === 'sorteado';
  const entraram = numeros.filter((n) => n.entrouComo).length;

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

          {!encerrado && (
            <section aria-labelledby="t-adicionar">
              <h2 className="slab h3" id="t-adicionar">Adicionar números</h2>
              <p>Cadastre o celular de quem você vai convidar e mande o link do grupo de sempre. Quem abrir o link entra com o número e cria um PIN. Só números desta lista entram.</p>
              <FormAdicionarCelulares grupoId={id} />
            </section>
          )}

          <section aria-labelledby="t-lista">
            <h2 className="slab h3" id="t-lista">Lista</h2>
            {numeros.length === 0 ? (
              <p>Nenhum número ainda.</p>
            ) : (
              <>
                <p className="cap">{numeros.length === 1 ? '1 número' : `${numeros.length} números`}, {entraram === 0 ? 'ninguém entrou ainda' : entraram === 1 ? '1 já entrou' : `${entraram} já entraram`}.</p>
                <ul className="rows lista-celulares">
                  {numeros.map((n) => {
                    const formatado = formatarCelular(n.numero);
                    const campos = { grupoId: id, numero: n.numero };
                    const itens: ItemDoMenu[] = [];
                    if (n.entrouComo && !encerrado) {
                      itens.push({
                        rotulo: 'Liberar o número de novo', perigo: true,
                        confirmar: {
                          acao: liberarCelular, campos, titulo: `Liberar ${formatado} de novo?`, botao: 'Liberar o número', enviando: 'Liberando',
                          texto: <p>{n.entrouComo} sai do grupo e o número volta para a lista. {sorteado ? 'O sorteio já foi feito, então ele é desfeito e você precisa sortear de novo. Todo mundo é avisado.' : 'Se o sorteio já foi feito, ele precisa ser refeito.'}</p>,
                        },
                      });
                    }
                    if (n.podeZerarPin && !encerrado) {
                      itens.push({
                        rotulo: 'Zerar o PIN',
                        confirmar: {
                          acao: zerarPinDoCelular, campos, titulo: `Zerar o PIN de ${n.entrouComo}?`, botao: 'Zerar o PIN', enviando: 'Zerando', classeBotao: 'btn btn-green',
                          texto: <p>No próximo acesso, quem entrar com {formatado} cria um PIN novo. A conta continua a mesma, com os grupos e a lista de desejos.</p>,
                        },
                      });
                    }
                    itens.push({
                      rotulo: 'Remover da lista', perigo: true,
                      confirmar: {
                        acao: removerCelular, campos, titulo: `Remover ${formatado} da lista?`, botao: 'Remover', enviando: 'Removendo',
                        texto: n.entrouComo
                          ? <p>{n.entrouComo} continua no grupo. Para tirar a pessoa do grupo, use Liberar o número de novo.</p>
                          : <p>Quem tem esse número não consegue mais entrar pelo celular neste grupo.</p>,
                      },
                    });
                    return (
                      <li key={n.numero}>
                        <span className="quem">
                          <span className="nm">{formatado}</span>
                          <span className="sub">{n.entrouComo ? `Entrou como ${n.entrouComo}` : 'Ainda não entrou'}</span>
                        </span>
                        <MenuDeOpcoes rotulo={`Opções para ${formatado}`} itens={itens} />
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
