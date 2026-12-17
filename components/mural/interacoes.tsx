'use client';
import { useActionState, useId, useMemo, useState, useTransition } from 'react';
import Link from '@/components/link';
import { Avatar } from '@/components/avatar';
import { BotaoEnviar } from '@/components/botao-enviar';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { BotaoDenunciar } from '@/components/botao-denunciar';
import { useSomenteLeitura } from '@/components/somente-leitura';
import { IconeLixeira } from '@/components/icones';
import type { Resultado as ResultadoDoMenu } from '@/components/menu-de-opcoes';
import { apagarComentario, comentar, curtir, verComentarios, verQuemCurtiu } from '@/actions/mural';
import type { ComentarioDoMural, PessoaDoMural } from '@/lib/dados/mural';
import { MAXIMO_DO_COMENTARIO, USUARIO_DESCONHECIDO } from '@/lib/texto-do-mural';
import { haQuantoTempo } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';
import type { Resultado } from '@/lib/resultado';
import { EditorDoMural } from './editor';
import { TextoDoMural } from './texto-do-mural';
import type { ContextoDoMural } from './feed';

const FALHOU = 'Não deu para concluir. Confira a internet e tente de novo.';

function IconeCoracao({ cheio }: { cheio: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill={cheio ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
    </svg>
  );
}

/**
 * O coração do post (RF-262): botão com `aria-pressed`, que liga e desliga na hora e volta
 * como estava se o servidor recusa. Tocar no total abre quem curtiu.
 */
export function CurtirDoPost({ contexto, postId, autor, curtidoNoInicio, totalNoInicio }: {
  contexto: ContextoDoMural; postId: number; autor: string; curtidoNoInicio: boolean; totalNoInicio: number;
}) {
  const [curtido, setCurtido] = useState(curtidoNoInicio);
  const [total, setTotal] = useState(totalNoInicio);
  const [quem, setQuem] = useState<(PessoaDoMural | null)[] | null>(null);
  const [aberto, setAberto] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupado, iniciar] = useTransition();
  const idLista = useId();
  // Leitura do administrador: o coração aparece desabilitado e o total é só texto.
  const leitura = useSomenteLeitura();

  function alternar() {
    const antes = { curtido, total };
    setCurtido(!curtido);
    setTotal(total + (curtido ? -1 : 1));
    setErro('');
    iniciar(async () => {
      try {
        const r = await curtir(contexto.grupoId, postId);
        if (r.ok) {
          setCurtido(r.dados.curtido);
          setTotal(r.dados.total);
          setQuem(null);
        } else {
          setCurtido(antes.curtido);
          setTotal(antes.total);
          setErro(r.erro);
        }
      } catch {
        setCurtido(antes.curtido);
        setTotal(antes.total);
        setErro(FALHOU);
      }
    });
  }

  function verQuem() {
    const abrir = !aberto;
    setAberto(abrir);
    if (!abrir || quem) return;
    iniciar(async () => {
      try {
        const r = await verQuemCurtiu(contexto.grupoId, postId);
        if (r.ok) setQuem(r.dados);
        else setErro(r.erro);
      } catch {
        setErro(FALHOU);
      }
    });
  }

  return (
    <div className="curtidas">
      <button type="button" className={curtido ? 'botao-curtir curtido' : 'botao-curtir'} aria-pressed={curtido}
        aria-label={`Curtir o post de ${autor}`} title="Curtir" onClick={leitura ? undefined : alternar}
        disabled={contexto.encerrado || ocupado || !!leitura} aria-disabled={leitura ? 'true' : undefined}>
        <IconeCoracao cheio={curtido} />
      </button>
      {total > 0 && leitura ? (
        <span className="total-curtidas">{total === 1 ? '1 curtida' : `${total} curtidas`}</span>
      ) : total > 0 ? (
        <button type="button" className="total-curtidas" aria-expanded={aberto} aria-controls={aberto ? idLista : undefined} onClick={verQuem}>
          {total === 1 ? '1 curtida' : `${total} curtidas`}
        </button>
      ) : <span className="total-curtidas vazio">Curtir</span>}
      {aberto && (
        <div id={idLista} className="quem-curtiu" aria-live="polite" aria-busy={quem === null}>
          {quem === null ? <p>Carregando</p> : (
            <ul aria-label="Quem curtiu">
              {quem.map((p, i) => p
                ? <li key={p.id}><Avatar id={p.id} nome={p.nome} apelido={p.apelido} avatar={p.avatar} tamanho="p" /> {p.apelido}</li>
                : <li key={`desconhecido-${i}`}><span className="avatar-pessoa av-p av-cor-0" aria-hidden="true">?</span> {USUARIO_DESCONHECIDO}</li>)}
            </ul>
          )}
        </div>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </div>
  );
}

type Comentarios = { comentarios: ComentarioDoMural[]; total: number };

/**
 * Os comentários do post (RF-263, RF-264): os 2 mais recentes, "Ver os N comentários", o
 * campo de comentar (até 500, com B, I, emoji e @) e apagar ou denunciar cada um.
 */
export function ComentariosDoPost({ contexto, postId, autor, apelidos, ultimos, totalNoInicio }: {
  contexto: ContextoDoMural; postId: number; autor: string; apelidos: ReadonlyMap<string, string>;
  ultimos: ComentarioDoMural[]; totalNoInicio: number;
}) {
  const [lista, setLista] = useState<Comentarios>({ comentarios: ultimos, total: totalNoInicio });
  const [erro, setErro] = useState('');
  const [carregando, iniciar] = useTransition();
  const [envios, setEnvios] = useState(0);
  const leitura = useSomenteLeitura();
  const [estado, acao] = useActionState(async (anterior: Resultado<Comentarios> | null, dados: FormData) => {
    const r = await comentar(anterior, dados);
    if (r.ok) {
      setLista(r.dados);
      setEnvios((n) => n + 1);
    }
    return r;
  }, null);
  const paraMarcar = useMemo(() => contexto.pessoas.filter((p) => p.id !== contexto.eu), [contexto.pessoas, contexto.eu]);
  const idCampo = `comentario-${postId}`;
  const erroDoCampo = estado && 'erro' in estado ? estado.erro : '';
  const faltam = lista.total - lista.comentarios.length;

  function verTodos() {
    setErro('');
    iniciar(async () => {
      try {
        const r = await verComentarios(contexto.grupoId, postId);
        if (r.ok) setLista(r.dados);
        else setErro(r.erro);
      } catch {
        setErro(FALHOU);
      }
    });
  }

  const apagar = async (_: ResultadoDoMenu, dados: FormData): Promise<ResultadoDoMenu> => {
    const r = await apagarComentario(null, dados);
    if (r.ok) setLista(r.dados);
    return r;
  };

  return (
    <div className="comentarios">
      {faltam > 0 && !leitura && (
        <button type="button" className="btn-link ver-comentarios" onClick={verTodos} disabled={carregando}>
          {carregando ? 'Carregando' : `Ver os ${lista.total} comentários`}
        </button>
      )}
      {lista.comentarios.length > 0 && (
        <ul className="lista-comentarios" aria-label={`Comentários do post de ${autor}`}>
          {lista.comentarios.map((c) => {
            const nome = c.autor?.apelido ?? USUARIO_DESCONHECIDO;
            const meu = c.autor?.id === contexto.eu;
            const noGrupo = c.autor !== null && apelidos.has(c.autor.id);
            return (
              <li key={c.id} className="comentario">
                {c.autor
                  ? <Avatar id={c.autor.id} nome={c.autor.nome} apelido={c.autor.apelido} avatar={c.autor.avatar} tamanho="p" />
                  : <span className="avatar-pessoa av-p av-cor-0" aria-hidden="true">?</span>}
                <div className="comentario-corpo">
                  <p className="comentario-texto">
                    {noGrupo
                      ? <Link className="post-autor" href={rota.perfilNoGrupo(contexto.grupoId, c.autor!.id)}>{nome}</Link>
                      : <span className="post-autor">{nome}</span>}{' comentou: '}
                    <TextoDoMural texto={c.texto} pessoas={apelidos} grupoId={contexto.grupoId} />
                  </p>
                  <time dateTime={new Date(c.criadoEm).toISOString()} suppressHydrationWarning>{haQuantoTempo(new Date(c.criadoEm))}</time>
                </div>
                <span className="acoes-da-linha">
                  {!meu && <BotaoDenunciar tipo="comentario" oQue={`o comentário de ${nome}`} campos={{ grupoId: contexto.grupoId, id: String(c.id) }} />}
                  {!contexto.encerrado && (meu || contexto.souOrganizador) && (
                    <BotaoDeIcone acao={apagar} campos={{ grupoId: contexto.grupoId, id: String(c.id), recadoId: String(postId) }}
                      rotulo={`Apagar o comentário de ${nome}`} icone={<IconeLixeira />} perigo
                      confirmar={{ titulo: 'Apagar este comentário?', texto: <p>O comentário some para todo mundo.</p>, botao: 'Apagar comentário', enviando: 'Apagando' }} />
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
      {!contexto.encerrado && !leitura && (
        <form action={acao} className="form-comentario">
          <input type="hidden" name="grupoId" value={contexto.grupoId} />
          <input type="hidden" name="id" value={postId} />
          <label className="sr-only" htmlFor={idCampo}>Comentar o post de {autor}</label>
          <EditorDoMural key={envios} id={idCampo} maximo={MAXIMO_DO_COMENTARIO} linhas={1} placeholder="Escreva um comentário" pessoas={paraMarcar}
            invalido={Boolean(erroDoCampo)} descricao={`${idCampo}-erro`} />
          <p id={`${idCampo}-erro`} className="erro" aria-live="polite">{erroDoCampo}</p>
          <BotaoEnviar className="btn btn-outline btn-small" enviando="Comentando">Comentar</BotaoEnviar>
        </form>
      )}
    </div>
  );
}
