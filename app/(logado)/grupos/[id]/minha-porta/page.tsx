import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { sorteioAtivo } from '@/lib/dados/membros';
import { lerConversa } from '@/lib/dados/mensagens-anonimas';
import { PortaDaRevelacao } from '@/components/porta-da-revelacao';
import { diasEntre, formatarData, hojeEmSaoPaulo, textoDias } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Minha porta' };
export const dynamic = 'force-dynamic';

export default async function MinhaPorta({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  if (!membro.participaSorteio) notFound();
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const sorteio = await sorteioAtivo(id);
  const hoje = hojeEmSaoPaulo();
  const dias = grupo.dataTroca ? diasEntre(hoje, grupo.dataTroca) : null;
  const recebidas = sorteio ? (await lerConversa(id, sessao.usuarioId, 'de-quem-me-tirou')) ?? [] : [];
  const numero = grupo.dataTroca ? Number(grupo.dataTroca.slice(8, 10)) : Number(hoje.slice(8, 10));
  return (
    <div className="tela-porta wrap">
      <div className="bar"><span>{grupo.nome}</span><span>{formatarData(hoje)}</span></div>
      {sorteio ? (
        <div className="split">
          <h1 className="sr-only">Minha porta</h1>
          <PortaDaRevelacao grupoId={id} numero={numero} mensagensNovas={recebidas.filter((m) => !m.minha).length}
            topo={dias !== null && dias >= 0 ? (
              <p className="count"><b>{dias === 0 ? 'Hoje' : textoDias(dias)}</b>{dias === 0 ? 'é o dia da troca' : `até a troca${grupo.localTroca ? `, em ${grupo.localTroca}` : ''}`}</p>
            ) : null} />
        </div>
      ) : (
        <div style={{ padding: '40px 0' }}>
          <h1 className="slab h2">O sorteio ainda não foi feito.</h1>
          <p className="lead" style={{ margin: '12px 0 24px' }}>Quando quem organiza sortear, você recebe um aviso e a sua porta abre aqui.</p>
          <Link className="btn btn-gold auto" href={rota.grupo(id)}>Voltar para o grupo</Link>
        </div>
      )}
    </div>
  );
}
