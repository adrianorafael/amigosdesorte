import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from '@/components/link';
import { exigirAdmin, ehUuid } from '@/lib/acesso';
import { fichaDoGrupo, registrarConsultaDoGrupo } from '@/lib/dados/admin/grupos';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { SeloDaSituacao } from '@/components/admin/lista-de-grupos';
import { mudarSituacaoDoGrupo } from '@/actions/admin-grupos';
import { ESTADOS, medidasPossiveis, type MedidaDeGrupo } from '@/lib/servicos/admin-grupos';
import { formatarData } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Ficha do grupo' };

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

const MEDIDA: Record<MedidaDeGrupo, { rotulo: string; titulo: string; botao: string; enviando: string; texto: string; perigo?: boolean }> = {
  bloquear: {
    rotulo: 'Bloquear', titulo: 'Bloquear o grupo?', botao: 'Bloquear', enviando: 'Bloqueando', perigo: true,
    texto: 'Ninguém entra mais no grupo, nem quem organiza, e o convite para de funcionar. O grupo continua em Meus grupos de cada pessoa, com o selo Bloqueado e uma página que explica. Todos recebem um aviso. Nada é apagado e dá para desbloquear depois.',
  },
  desbloquear: {
    rotulo: 'Desbloquear', titulo: 'Desbloquear o grupo?', botao: 'Desbloquear', enviando: 'Desbloqueando',
    texto: 'O grupo volta a abrir para todos, e todos recebem um aviso.',
  },
  suspender: {
    rotulo: 'Suspender', titulo: 'Suspender o grupo?', botao: 'Suspender', enviando: 'Suspendendo',
    texto: 'O grupo fica só para leitura: todos continuam vendo tudo, inclusive quem tiraram, mas ninguém posta, comenta, manda mensagem, muda a lista, sorteia, convida ou organiza. O Fale conosco continua. Todos recebem um aviso e veem uma faixa no topo do grupo.',
  },
  reativar: {
    rotulo: 'Reativar', titulo: 'Reativar o grupo?', botao: 'Reativar', enviando: 'Reativando',
    texto: 'O grupo volta ao normal, e todos recebem um aviso.',
  },
};

/** Spec 0003, seção 16: a ficha do grupo, com bloquear e suspender. Nunca pares, conversas ou listas. */
export default async function FichaDoGrupo({ params }: { params: Promise<{ id: string }> }) {
  const { sessao } = await exigirAdmin();
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const g = await fichaDoGrupo(id);
  if (!g) notFound();
  await registrarConsultaDoGrupo(sessao.usuarioId, id, 'ficha');
  const bloqueado = g.bloqueadoEm !== null;
  const suspenso = g.suspensoEm !== null;
  const itens: ItemDoMenu[] = medidasPossiveis(bloqueado, suspenso).map((m) => ({
    rotulo: MEDIDA[m].rotulo,
    perigo: MEDIDA[m].perigo,
    confirmar: {
      acao: mudarSituacaoDoGrupo, campos: { grupoId: id, medida: m }, titulo: MEDIDA[m].titulo, botao: MEDIDA[m].botao,
      enviando: MEDIDA[m].enviando, classeBotao: MEDIDA[m].perigo ? undefined : 'btn btn-green',
      texto: (
        <>
          <p>{MEDIDA[m].texto}</p>
          <div className="field">
            <label className="label" htmlFor={`motivo-${m}`}>Motivo (opcional)</label>
            <textarea id={`motivo-${m}`} name="motivo" className="input" maxLength={500} aria-describedby={`motivo-${m}-dica`} />
            <span className="hint" id={`motivo-${m}-dica`}>Até 500 caracteres. Fica na auditoria e nunca aparece para o grupo.</span>
          </div>
        </>
      ),
    },
  }));
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" href={rota.adminGrupos()}><span aria-hidden="true">‹</span>&nbsp;Grupos</Link>
        <div className="titulo-com-opcoes">
          <h1 className="slab h2">{g.nome}</h1>
          <MenuDeOpcoes rotulo={`Medidas para o grupo ${g.nome}`} itens={itens} />
        </div>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem pares do sorteio, conversas nem listas de desejos.</p>
        {bloqueado && <p className="alerta" role="status" style={{ marginTop: 8 }}>Bloqueado desde {quando(g.bloqueadoEm!)}. Ninguém entra no grupo.</p>}
        {suspenso && <p className="alerta" role="status" style={{ marginTop: 8 }}>Suspenso desde {quando(g.suspensoEm!)}. O grupo está só para leitura.</p>}
      </div>
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section aria-labelledby="t-grupo">
            <h2 className="slab h3" id="t-grupo">Grupo</h2>
            <ul className="rows">
              <li><span>Estado</span><span className="v">{ESTADOS[g.status]} <SeloDaSituacao situacao={g.situacao} /></span></li>
              <li><span>Pessoas</span><span className="v">{g.pessoas} de {g.limite}</span></li>
              <li><span>Crianças do Amigos Kids</span><span className="v">{g.kids ? g.criancas : 'Amigos Kids desligado'}</span></li>
              <li><span>Criado em</span><span className="v">{quando(g.criadoEm)}</span></li>
              <li><span>Dia da troca</span><span className="v">{g.dataTroca ? formatarData(g.dataTroca) : 'sem data'}</span></li>
              <li><span>Entrar pelo celular</span><span className="v">{g.entrarPeloCelular ? 'ligado' : 'desligado'}</span></li>
              <li><span>Denúncias</span><span className="v">{g.denunciasAbertas} abertas, {g.denunciasTratadas} tratadas</span></li>
              <li><span>Id</span><span className="v" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{g.id}</span></li>
            </ul>
          </section>
          <section aria-labelledby="t-organiza">
            <h2 className="slab h3" id="t-organiza">Quem organiza</h2>
            {g.organizadores.length === 0 ? <p>Ninguém.</p> : (
              <ul className="rows">
                {g.organizadores.map((o, i) => (
                  <li key={o.id}>
                    <span><Link className="link" href={rota.adminUsuario(o.id)}>{o.apelido ?? 'Sem apelido'}</Link>{o.nome ? ` · ${o.nome}` : ''}</span>
                    <span className="v">{i === 0 ? 'o grupo' : 'o Amigos Kids'}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="t-ver-como">
            <h2 className="slab h3" id="t-ver-como">Ver como organizador</h2>
            <p>O grupo como quem organiza vê, só para leitura: Início, Turma, Mural, Organizar e o Amigos Kids. Nada de chat, Quem tirei, mensagens anônimas, listas de desejos ou pares. Nenhum botão funciona, nem curtir. A abertura fica na auditoria.</p>
            <Link className="btn btn-outline" href={rota.adminVerComo(id)}>Ver como organizador</Link>
          </section>
          <section aria-labelledby="t-auditoria">
            <h2 className="slab h3" id="t-auditoria">Auditoria do grupo</h2>
            <p>Tudo o que aconteceu no grupo: entradas e saídas, sorteios, mural, Amigos Kids e as medidas da administração, com quem fez e quando.</p>
            <Link className="btn btn-gold" href={rota.adminAuditoriaDoGrupo(id)}>Ver a auditoria</Link>
          </section>
        </div>
      </div>
    </>
  );
}
