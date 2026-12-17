import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { listarRecados, marcarMuralVisto } from '@/lib/dados/membros';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeLixeira } from '@/components/icones';
import { FormRecado } from '@/components/form-recado';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { apagarRecado } from '@/actions/conteudo';
import { BotaoDenunciar } from '@/components/botao-denunciar';
import { Avatar } from '@/components/avatar';

export const metadata: Metadata = { title: 'Mural' };

function quando(data: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(data);
}

export default async function Mural({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const souOrg = membro.papel === 'organizador';
  const encerrado = grupo.status === 'encerrado';
  const mural = await listarRecados(id);
  await marcarMuralVisto(id, sessao.usuarioId);
  return (
    <div className="tela-grupo">
      <TopoDoGrupo naAba grupoId={id} nome={grupo.nome} titulo="Mural" quemVe="Recado para todo mundo do grupo, com o seu nome." />
      <div className="sheet">
        <div className="wrap miolo">
          <div className="mural" style={{ marginTop: 0 }}>
            {!encerrado && <FormRecado grupoId={id} />}
            <span className="hint">Para falar sem se identificar, use as mensagens anônimas depois do sorteio.</span>
            {mural.recados.length ? (
              <div className="rows">
                {mural.recados.map((r) => (
                  <div key={r.id} className="recado">
                    {r.autorId
                      ? <Avatar id={r.autorId} nome={r.nomeCompleto} apelido={r.apelido} avatar={r.avatar} />
                      : <span className="avatar-pessoa av-m av-cor-0" aria-hidden="true">?</span>}
                    <p><b>{r.apelido}</b>{r.texto} <small>{quando(r.criadoEm)}</small></p>
                    <span className="acoes-da-linha">
                      {(souOrg || r.autorId === sessao.usuarioId) && !encerrado && (
                        <BotaoDeIcone acao={apagarRecado} campos={{ grupoId: id, id: String(r.id) }} rotulo={`Apagar o recado de ${r.apelido}`} icone={<IconeLixeira />} perigo
                          confirmar={{ titulo: 'Apagar este recado?', texto: <p>O recado some para todo mundo.</p>, botao: 'Apagar recado', enviando: 'Apagando' }} />
                      )}
                      {r.autorId !== sessao.usuarioId && (
                        <BotaoDenunciar tipo="recado" oQue="este recado" campos={{ grupoId: id, id: String(r.id) }} />
                      )}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ marginTop: 12 }}>Ninguém escreveu ainda. Combine o lugar e a hora por aqui.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
