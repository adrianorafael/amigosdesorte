import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Link from '@/components/link';
import { ehUuid, exigirSessao, lerMembro, lerSituacaoDoGrupo } from '@/lib/acesso';
import { nomeDoGrupo } from '@/lib/dados/grupos';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Aviso sobre o grupo' };

/**
 * Spec 0003, seção 16. Fora do casco do grupo de propósito: o casco manda para cá quando o
 * grupo está bloqueado (ninguém lê nada dele) ou quando alguém tenta mudar algo num grupo
 * suspenso. Só membros veem; daqui só sai o nome do grupo, que já aparece em Meus grupos.
 */
export default async function AvisoDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const sessao = await exigirSessao();
  if (!(await lerMembro(id, sessao.usuarioId))) notFound();
  const situacao = await lerSituacaoDoGrupo(id);
  if (situacao === 'normal') redirect(rota.grupo(id));
  const nome = (await nomeDoGrupo(id)) ?? 'este grupo';
  const bloqueado = situacao === 'bloqueado';
  return (
    <div className="wrap aviso-do-grupo" style={{ paddingTop: 40, paddingBottom: 60 }}>
      <p className="cap">{nome}</p>
      <h1 className="slab h2">{bloqueado ? 'Este grupo está bloqueado' : 'Este grupo está suspenso'}</h1>
      {bloqueado ? (
        <>
          <p className="lead" style={{ marginTop: 14 }}>
            A administração do Amigos de Sorte bloqueou este grupo. Enquanto o bloqueio durar, ninguém entra nele, nem quem organiza, e o convite não funciona.
          </p>
          <p style={{ marginTop: 12 }}>Nada foi apagado: a turma, as listas e quem você tirou continuam guardados.</p>
        </>
      ) : (
        <>
          <p className="lead" style={{ marginTop: 14 }}>
            A administração do Amigos de Sorte suspendeu este grupo. Por enquanto ele fica só para leitura: dá para ver tudo, mas ninguém posta, comenta, manda mensagem, muda a lista, sorteia ou organiza.
          </p>
          <p style={{ marginTop: 12 }}>Quem você tirou continua guardado, e você continua vendo a sua porta.</p>
        </>
      )}
      <p style={{ marginTop: 12 }}>Se acha que é um engano ou quer entender o motivo, escreva para a gente pelo Fale conosco.</p>
      <div className="acoes-do-aviso" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
        <Link className="btn btn-gold auto" href={rota.faleConosco()}>Fale conosco</Link>
        {bloqueado
          ? <Link className="btn btn-ghost auto" href={rota.grupos()}>Meus grupos</Link>
          : <Link className="btn btn-ghost auto" href={rota.grupo(id)}>Ver o grupo</Link>}
      </div>
    </div>
  );
}
