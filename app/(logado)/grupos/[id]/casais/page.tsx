import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarCasais, listarParticipantes } from '@/lib/dados/membros';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeLixeira } from '@/components/icones';
import { FormCasal } from '@/components/form-casal';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { apagarCasal } from '@/actions/conteudo';

export const metadata: Metadata = { title: 'Casais que não se tiram' };

export default async function Casais({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const edita = membro.papel === 'organizador' && grupo.status === 'aberto';
  const [casais, pessoas] = await Promise.all([listarCasais(id), listarParticipantes(id)]);
  const nome = (a: string | null) => a ?? 'esperando entrar';
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Casais que não se tiram"
        quemVe="Todo o grupo vê esta lista, para ninguém usar a regra escondido. No sorteio, as duas pessoas de cada par não se tiram." />
      <div className="sheet">
        <div className="wrap miolo">
          {casais.length === 0 ? <p>Nenhum casal marcado. Todo mundo pode tirar todo mundo.</p> : (
            <div className="rows">
              {casais.map((c) => (
                <div key={c.id}>
                  <span><b>{nome(c.a.apelido)}</b> e <b>{nome(c.b.apelido)}</b>{c.esperando ? <span className="sub" style={{ display: 'block' }}>Vale quando as duas pessoas entrarem.</span> : null}</span>
                  {edita && <BotaoDeIcone acao={apagarCasal} campos={{ grupoId: id, id: String(c.id) }} rotulo={c.a.apelido && c.b.apelido ? `Tirar ${c.a.apelido} e ${c.b.apelido} da lista` : 'Tirar este par da lista'} icone={<IconeLixeira />} perigo />}
                </div>
              ))}
            </div>
          )}
          {edita && pessoas.length >= 2 && (
            <section style={{ marginTop: 34 }}>
              <h2 className="slab h3" style={{ marginBottom: 12 }}>Marcar um casal</h2>
              <FormCasal grupoId={id} pessoas={pessoas.map((p) => ({ id: p.usuarioId, apelido: p.apelido }))} />
            </section>
          )}
          {membro.papel === 'organizador' && grupo.status === 'sorteado' && <p className="hint" style={{ marginTop: 20 }}>Depois do sorteio os casais ficam travados. Desfaça o sorteio para mudar.</p>}
        </div>
      </div>
    </div>
  );
}
