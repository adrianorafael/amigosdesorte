import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirOrganizador } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { FormGrupo } from '@/components/form-grupo';
import Link from '@/components/link';
import { hojeEmSaoPaulo, somarDias } from '@/lib/servicos/datas';
import { valoresDoGrupo } from '@/lib/valores-do-grupo';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Editar grupo' };

export default async function EditarGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await exigirOrganizador(id, { escrita: true });
  const g = await lerGrupo(id);
  if (!g || g.status === 'encerrado') notFound();
  const hoje = hojeEmSaoPaulo();
  return (
    <div className="tela-criar">
      <div className="wrap">
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupo(id)} aria-label={`Voltar para ${g.nome}`}><span aria-hidden="true">‹</span>&nbsp;{g.nome}</Link>
        <section className="head">
          <h1 className="slab h2">Editar o grupo</h1>
          <p className="lead">{g.totalMembros === 1 ? 'Só você entrou até agora.' : `${g.totalMembros} pessoas já entraram, então o limite não pode ficar abaixo disso.`}</p>
        </section>
        <FormGrupo
          modo="editar"
          grupoId={id}
          minimo={Math.max(3, g.totalMembros)}
          travadoPeloSorteio={g.status === 'sorteado'}
          hoje={hoje}
          maxData={somarDias(hoje, 548)}
          cancelar={rota.grupo(id)}
          valores={valoresDoGrupo(g, true)}
        />
      </div>
    </div>
  );
}
