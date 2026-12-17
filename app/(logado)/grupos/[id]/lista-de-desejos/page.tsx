import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarMeusDesejos } from '@/lib/dados/membros';
import { IconeCadeado } from '@/components/icones';
import { ListaDeDesejos } from '@/components/lista-de-desejos';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';

export const metadata: Metadata = { title: 'Minha lista de desejos' };

export default async function PaginaListaDeDesejos({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  if (!membro.participaSorteio) notFound();
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const desejos = await listarMeusDesejos(id, sessao.usuarioId);
  return (
    <div className="tela-grupo">
      <TopoDoGrupo naAba grupoId={id} nome={grupo.nome} titulo="Minha lista de desejos" />
      <div className="sheet">
        <div className="wrap miolo">
          <ListaDeDesejos grupoId={id} desejos={desejos} edita={grupo.status !== 'encerrado'} />
          <p className="linha-privada"><IconeCadeado />Só você vê esta lista e, depois do sorteio, quem te tirar. Os outros veem apenas se a lista está pronta.</p>
        </div>
      </div>
    </div>
  );
}
