import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirOrganizador } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { FormGrupo } from '@/components/form-grupo';
import Link from '@/components/link';
import { hojeEmSaoPaulo, somarDias } from '@/lib/servicos/datas';
import { valoresDoGrupo, nomeComAnoNovo, anoDaCopia } from '@/lib/valores-do-grupo';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Copiar grupo' };

/** RN-36: formulário de criação preenchido com o grupo encerrado, data vazia, ninguém colocado. */
export default async function CopiarGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await exigirOrganizador(id, { escrita: true });
  const g = await lerGrupo(id);
  if (!g || g.status !== 'encerrado') notFound();
  const hoje = hojeEmSaoPaulo();
  const valores = { ...valoresDoGrupo(g, false), nome: nomeComAnoNovo(g.nome, anoDaCopia(g.nome, g.dataTroca, hoje)), dataTroca: '' };
  return (
    <div className="tela-criar">
      <div className="wrap">
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupo(id)} aria-label={`Voltar para ${g.nome}`}><span aria-hidden="true">‹</span>&nbsp;{g.nome}</Link>
        <section className="head">
          <h1 className="slab h2">Mais um ano com a turma</h1>
          <p className="lead">
            O grupo novo começa só com você. Quem estava em {g.nome} recebe um aviso com o convite e entra de novo.
            Os casais que não se tiram vêm junto.{g.capaTipo === 'foto' ? ' A foto de capa não vem: escolha uma arte ou envie a foto de novo.' : ''}
          </p>
        </section>
        <FormGrupo
          modo="copiar"
          origemId={id}
          origemNome={g.nome}
          minimo={3}
          hoje={hoje}
          maxData={somarDias(hoje, 548)}
          cancelar={rota.grupo(id)}
          valores={valores}
        />
      </div>
    </div>
  );
}
