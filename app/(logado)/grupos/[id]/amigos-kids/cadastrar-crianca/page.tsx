import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { ehUuid } from '@/lib/acesso';
import { exigirKidsAtivo } from '@/lib/acesso-kids';
import { lerGrupo } from '@/lib/dados/grupos';
import { FormCrianca } from '@/components/form-crianca';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Cadastrar uma criança' };

/** RF-082: qualquer membro cadastra uma criança, com o aceite do responsável. */
export default async function CadastrarCrianca({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { roda } = await exigirKidsAtivo(id, { escrita: true });
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const fechado = grupo.status === 'encerrado' || roda.status !== 'aberto';

  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Cadastrar uma criança"
        quemVe="Só as pessoas deste grupo veem o nome e a idade. Fora do grupo, ninguém." />
      <div className="sheet">
        <div className="wrap miolo estreito">
          {fechado ? (
            <div className="pilha">
              <p className="alerta">
                {grupo.status === 'encerrado'
                  ? 'Este grupo já foi encerrado. O Amigos Kids fica só para leitura.'
                  : 'O sorteio das crianças já foi feito. Peça a quem organiza para desfazer e cadastre de novo.'}
              </p>
              <Link className="btn btn-outline" href={rota.amigosKids(id)}>Voltar ao Amigos Kids</Link>
            </div>
          ) : (
            <>
              <p style={{ marginBottom: 18 }}>Você fica como responsável pela criança: vê quem ela tirou e cuida da lista de desejos. A criança não tem conta e não entra no site.</p>
              <FormCrianca modo="cadastrar" grupoId={id} valores={{ nome: '', idadeValor: '', idadeUnidade: 'anos' }} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
