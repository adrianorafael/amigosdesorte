import type { Grupo } from '@/lib/dados/grupos';
import type { VisaoDoGrupo } from '@/lib/visao-do-grupo';
import { listarCasais, listarParticipantes } from '@/lib/dados/membros';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeCadeado, IconeLixeira } from '@/components/icones';
import { FormCasal } from '@/components/form-casal';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { apagarCasal } from '@/actions/conteudo';

/** Casais que não se tiram. Na leitura do administrador, só a lista: sem marcar nem tirar par. */
export async function TelaCasais({ visao, grupo }: { visao: VisaoDoGrupo; grupo: Grupo }) {
  const id = visao.grupoId;
  const edita = visao.organizo && grupo.status === 'aberto' && !grupo.soLeitura && !visao.leitura;
  const [casais, pessoas] = await Promise.all([listarCasais(id), listarParticipantes(id)]);
  const nome = (a: string | null) => a ?? 'esperando entrar';
  const souOrg = visao.organizo;
  const travado = grupo.status !== 'aberto';
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Casais que não se tiram"
        quemVe="Todo o grupo vê esta lista, para ninguém usar a regra escondido. No sorteio, as duas pessoas de cada par não se tiram." />
      <div className="sheet">
        <div className="wrap miolo">
          {casais.length === 0 ? (
            <div className="ld-vazia vazio-com-icone">
              {travado && <span className="vazio-icone" aria-hidden="true"><IconeCadeado /></span>}
              <p>
                Nenhum casal marcado. Todo mundo pode tirar todo mundo.
                {edita && pessoas.length < 2 ? ' Dá para marcar quando tiver mais gente no grupo.' : ''}
                {souOrg && travado ? ' Travado depois do sorteio.' : ''}
              </p>
            </div>
          ) : (
            <div className="rows">
              {casais.map((c) => (
                <div key={c.id}>
                  <span><b>{nome(c.a.apelido)}</b> e <b>{nome(c.b.apelido)}</b>{c.esperando ? <span className="sub" style={{ display: 'block' }}>Vale quando as duas pessoas entrarem.</span> : null}</span>
                  {travado && <span className="travado"><IconeCadeado /><span>Travado depois do sorteio</span></span>}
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
          {souOrg && grupo.status === 'sorteado' && <p className="hint" style={{ marginTop: 20 }}>Para mudar os casais, desfaça o sorteio em Organizar.</p>}
        </div>
      </div>
    </div>
  );
}
