import type { ReactNode } from 'react';
import { listarNumeros } from '@/lib/dados/celulares';
import { formatarCelular } from '@/lib/celular';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { liberarCelular, removerCelular, zerarPinDoCelular } from '@/actions/celulares';
import type { StatusGrupo } from '@/lib/dados/grupos';

type Props = {
  grupoId: string;
  status: StatusGrupo;
  /** Título da seção; em Organizar é "Lista", na Turma diz de que lista se trata. */
  titulo?: string;
  /** Texto curto logo abaixo do título (por exemplo, quem vê os números). */
  aviso?: ReactNode;
};

/**
 * RF-234 e RF-235: a lista de números do grupo, com o estado de cada um e o menu de remover,
 * liberar de novo e zerar o PIN. Aparece em Organizar > Entrar pelo celular e na Turma.
 * Só para quem organiza (RN-233, CT-SEC-209): quem chama confere o papel antes, e os
 * números saem de `listarNumeros`, que só é chamada depois de `exigirOrganizador`.
 */
export async function SecaoListaDeNumeros({ grupoId, status, titulo = 'Lista', aviso }: Props) {
  const numeros = await listarNumeros(grupoId);
  const encerrado = status === 'encerrado';
  const sorteado = status === 'sorteado';
  const entraram = numeros.filter((n) => n.entrouComo).length;
  return (
    <section aria-labelledby="t-lista-celulares" className="secao-celulares">
      <h2 className="slab h3" id="t-lista-celulares">{titulo}</h2>
      {aviso}
      {numeros.length === 0 ? (
        <p>Nenhum número ainda.</p>
      ) : (
        <>
          <p className="cap">{numeros.length === 1 ? '1 número' : `${numeros.length} números`}, {entraram === 0 ? 'ninguém entrou ainda' : entraram === 1 ? '1 já entrou' : `${entraram} já entraram`}.</p>
          <ul className="rows lista-celulares">
            {numeros.map((n) => {
              const formatado = formatarCelular(n.numero);
              const campos = { grupoId, numero: n.numero };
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
  );
}
