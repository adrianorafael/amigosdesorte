'use client';
import { useActionState, useMemo, useState, useTransition } from 'react';
import Link from '@/components/link';
import { Avatar } from '@/components/avatar';
import { BotaoEnviar } from '@/components/botao-enviar';
import { BotaoDenunciar } from '@/components/botao-denunciar';
import { useSomenteLeitura } from '@/components/somente-leitura';
import { MenuDeOpcoes, type ItemDoMenu, type Resultado as ResultadoDoMenu } from '@/components/menu-de-opcoes';
import { apagarPost, carregarPostsAnteriores, desafixar, fixarNoTopo, publicarPost } from '@/actions/mural';
import type { PessoaDoMural, PostDoMural } from '@/lib/dados/mural';
import { MAXIMO_DO_POST, USUARIO_DESCONHECIDO } from '@/lib/texto-do-mural';
import { haQuantoTempo } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';
import type { Resultado } from '@/lib/resultado';
import { EditorDoMural } from './editor';
import { TextoDoMural } from './texto-do-mural';
import { ComentariosDoPost, CurtirDoPost } from './interacoes';

export type ContextoDoMural = {
  grupoId: string;
  eu: string;
  souOrganizador: boolean;
  /** Só leitura: grupo encerrado ou suspenso pela administração. */
  encerrado: boolean;
  /** Suspenso pela administração (spec 0003, seção 16): muda só a frase. */
  suspenso?: boolean;
  /** Quem está no grupo agora: links do autor, o @ e "@Usuário desconhecido". */
  pessoas: PessoaDoMural[];
};

/**
 * O mural como feed (spec 0006, RF-257 a RF-267): o campo de escrever, o post fixado no
 * topo e os posts do mais novo para o mais antigo, 20 por vez, com "Ver posts anteriores"
 * pedindo a página seguinte a uma ação do servidor (sem query string).
 *
 * Na leitura do administrador ("Ver como organizador"), não há campo de escrever, e os posts
 * anteriores abrem numa página própria (as ações do mural recusam quem não é do grupo).
 */
export function FeedDoMural({ contexto, fixado, posts, proximo }: {
  contexto: ContextoDoMural; fixado: PostDoMural | null; posts: PostDoMural[]; proximo: number | null;
}) {
  const [guardados, setGuardados] = useState<PostDoMural[]>([]);
  const [proximoCarregado, setProximoCarregado] = useState<number | null | undefined>(undefined);
  const [apagados, setApagados] = useState<ReadonlySet<number>>(new Set());
  const [erro, setErro] = useState('');
  const [carregando, iniciar] = useTransition();
  const leitura = useSomenteLeitura();
  const apelidos = useMemo(() => new Map(contexto.pessoas.map((p) => [p.id, p.apelido])), [contexto.pessoas]);
  const paraMarcar = useMemo(() => contexto.pessoas.filter((p) => p.id !== contexto.eu), [contexto.pessoas, contexto.eu]);

  // A primeira página vem do servidor a cada mudança; as anteriores ficam guardadas aqui.
  const lista = useMemo(() => {
    const porId = new Map<number, PostDoMural>();
    for (const p of [...guardados, ...posts]) porId.set(p.id, p);
    return [...porId.values()]
      .filter((p) => !apagados.has(p.id) && p.id !== fixado?.id)
      .sort((a, b) => b.id - a.id);
  }, [guardados, posts, apagados, fixado]);
  const seguinte = proximoCarregado === undefined ? proximo : proximoCarregado;

  function verAnteriores() {
    const ultimo = lista[lista.length - 1]?.id;
    if (!ultimo) return;
    setErro('');
    iniciar(async () => {
      try {
        const r = await carregarPostsAnteriores(contexto.grupoId, ultimo);
        if (!r.ok) {
          setErro(r.erro);
          return;
        }
        setGuardados((g) => [...g, ...posts, ...r.dados.posts]);
        setProximoCarregado(r.dados.proximo);
      } catch {
        setErro('Não deu para carregar. Confira a internet e tente de novo.');
      }
    });
  }

  const aoApagar = (id: number) => setApagados((a) => new Set(a).add(id));
  const vazio = !fixado && lista.length === 0;

  return (
    <div className="feed-mural">
      {leitura
        ? <p className="sucesso" role="note">Mural só para leitura: daqui ninguém posta, curte nem comenta.</p>
        : contexto.encerrado
          ? <p className="sucesso" role="note">{contexto.suspenso ? 'Este grupo está suspenso. O mural fica só para leitura.' : 'Este grupo foi encerrado. O mural fica só para leitura.'}</p>
          : <FormDoPost grupoId={contexto.grupoId} pessoas={paraMarcar} />}
      {!leitura && <p className="hint">Para falar sem se identificar, use as mensagens anônimas depois do sorteio.</p>}
      {fixado && (
        <section aria-label="Post fixado" className="post-fixado">
          <CartaoDoPost key={versao(fixado)} post={fixado} contexto={contexto} apelidos={apelidos} aoApagar={aoApagar} />
        </section>
      )}
      {vazio ? (
        <p className="feed-vazio">Ninguém postou ainda. Combine o lugar e a hora por aqui.</p>
      ) : (
        <ol className="lista-posts" aria-label="Posts do mural">
          {lista.map((p) => (
            <li key={p.id}><CartaoDoPost key={versao(p)} post={p} contexto={contexto} apelidos={apelidos} aoApagar={aoApagar} /></li>
          ))}
        </ol>
      )}
      {leitura && seguinte !== null && lista.length > 0 && (
        <Link className="btn btn-outline ver-anteriores" href={rota.adminVerComoMuralAntesDe(contexto.grupoId, lista[lista.length - 1]!.id)}>Ver posts anteriores</Link>
      )}
      {!leitura && seguinte !== null && lista.length > 0 && (
        <button type="button" className="btn btn-outline ver-anteriores" onClick={verAnteriores} disabled={carregando} aria-busy={carregando}>
          {carregando ? 'Carregando' : 'Ver posts anteriores'}
        </button>
      )}
      <p className="erro" role="status" aria-live="polite">{erro}</p>
    </div>
  );
}

/** Muda quando o servidor manda o post com outros números: o cartão recomeça com eles. */
function versao(p: PostDoMural): string {
  return `${p.id}:${p.totalCurtidas}:${p.totalComentarios}:${p.euCurti}:${p.ultimosComentarios.map((c) => c.id).join(',')}`;
}

function FormDoPost({ grupoId, pessoas }: { grupoId: string; pessoas: readonly PessoaDoMural[] }) {
  const [envios, setEnvios] = useState(0);
  const [estado, acao] = useActionState(async (anterior: Resultado | null, dados: FormData) => {
    const r = await publicarPost(anterior, dados);
    // Depois de publicar, o campo volta vazio.
    if (r.ok) setEnvios((n) => n + 1);
    return r;
  }, null);
  const erro = estado && 'erro' in estado ? estado.erro : '';
  return (
    <form action={acao} className="form-post">
      <input type="hidden" name="grupoId" value={grupoId} />
      <label className="label" htmlFor="texto-do-post">Escrever no mural</label>
      <EditorDoMural key={envios} id="texto-do-post" maximo={MAXIMO_DO_POST}
        placeholder="Conte uma novidade, combine a troca..." pessoas={pessoas} invalido={Boolean(erro)} descricao="erro-do-post" />
      <p id="erro-do-post" className="erro" aria-live="polite">{erro}</p>
      <BotaoEnviar className="btn btn-green" enviando="Publicando">Publicar</BotaoEnviar>
    </form>
  );
}

/**
 * Um post: avatar e apelido (levam ao perfil, se a pessoa ainda é do grupo), há quanto tempo,
 * o texto formatado, e o ⋮ com fixar, desafixar e apagar para quem pode.
 */
function CartaoDoPost({ post, contexto, apelidos, aoApagar }: {
  post: PostDoMural; contexto: ContextoDoMural; apelidos: ReadonlyMap<string, string>; aoApagar: (id: number) => void;
}) {
  const { grupoId, eu, souOrganizador, encerrado } = contexto;
  const autor = post.autor;
  const nome = autor?.apelido ?? USUARIO_DESCONHECIDO;
  const autorNoGrupo = autor !== null && apelidos.has(autor.id);
  const campos = { grupoId, id: String(post.id) };
  const meu = autor?.id === eu;

  const itens: ItemDoMenu[] = [];
  if (!encerrado && souOrganizador) {
    itens.push(post.fixado
      ? { rotulo: 'Desafixar', confirmar: { acao: desafixar, campos, titulo: 'Desafixar este post?', texto: <p>O post volta para o meio do feed.</p>, botao: 'Desafixar', enviando: 'Desafixando', classeBotao: 'btn btn-green' } }
      : { rotulo: 'Fixar no topo', confirmar: { acao: fixarNoTopo, campos, titulo: 'Fixar este post no topo?', texto: <p>Ele fica acima do feed, com o selo &quot;Fixado por quem organiza&quot;. Se outro post estava fixado, ele sai do topo. Todo o grupo recebe um aviso.</p>, botao: 'Fixar no topo', enviando: 'Fixando', classeBotao: 'btn btn-green' } });
  }
  if (!encerrado && (souOrganizador || meu)) {
    const apagar = async (_: ResultadoDoMenu, dados: FormData): Promise<ResultadoDoMenu> => {
      const r = await apagarPost(null, dados);
      if (r.ok) aoApagar(post.id);
      return r;
    };
    itens.push({ rotulo: 'Apagar post', perigo: true, confirmar: { acao: apagar, campos, titulo: 'Apagar este post?', texto: <p>O post some para todo mundo, com os comentários e as curtidas.</p>, botao: 'Apagar post', enviando: 'Apagando' } });
  }

  return (
    <article className="post-mural" aria-label={`Post de ${nome}`}>
      <header className="post-topo">
        {autor
          ? <Avatar id={autor.id} nome={autor.nome} apelido={autor.apelido} avatar={autor.avatar} />
          : <span className="avatar-pessoa av-m av-cor-0" aria-hidden="true">?</span>}
        <div className="post-quem">
          {autorNoGrupo
            ? <Link className="post-autor" href={rota.perfilNoGrupo(grupoId, autor.id)}>{nome}</Link>
            : <span className="post-autor">{nome}</span>}
          <time dateTime={new Date(post.criadoEm).toISOString()} suppressHydrationWarning>{haQuantoTempo(new Date(post.criadoEm))}</time>
        </div>
        <span className="acoes-da-linha">
          {!meu && <BotaoDenunciar tipo="recado" oQue={`o post de ${nome}`} campos={campos} />}
          {itens.length > 0 && <MenuDeOpcoes rotulo={`Opções do post de ${nome}`} itens={itens} />}
        </span>
      </header>
      {post.fixado && <p className="selo-fixado">Fixado por quem organiza</p>}
      <p className="post-texto"><TextoDoMural texto={post.texto} pessoas={apelidos} grupoId={grupoId} /></p>
      <CurtirDoPost contexto={contexto} postId={post.id} autor={nome} curtidoNoInicio={post.euCurti} totalNoInicio={post.totalCurtidas} />
      <ComentariosDoPost contexto={contexto} postId={post.id} autor={nome} apelidos={apelidos}
        ultimos={post.ultimosComentarios} totalNoInicio={post.totalComentarios} />
    </article>
  );
}
