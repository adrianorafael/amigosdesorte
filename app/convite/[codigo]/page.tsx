import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound, redirect } from 'next/navigation';
import { normalizarCodigo } from '@/lib/servicos/codigo-convite';
import { acessoAoConvite } from '@/lib/dados/convite-pagina';
import { estaBloqueado } from '@/lib/dados/convites';
import { lerSessao, lerMembro } from '@/lib/acesso';
import { Cabecalho } from '@/components/cabecalho';
import { dadosDoCabecalho } from '@/lib/dados-do-cabecalho';
import { Lembrete } from '@/components/lembrete';
import { IconeCadeado, IconeCelular } from '@/components/icones';
import { DenunciarGrupo } from '@/components/denunciar-grupo';
import { FormEntrarNoGrupo } from '@/components/form-entrar-no-grupo';
import { rota } from '@/lib/rotas';

type Props = { params: Promise<{ codigo: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const bruto = (await params).codigo;
  const codigo = normalizarCodigo(decodeURIComponent(bruto));
  const base: Metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };
  // Código fora do formato canônico: a página redireciona sem gastar o limite aqui.
  if (!codigo || codigo !== bruto) return { ...base, title: 'Convite' };
  const acesso = await acessoAoConvite(codigo);
  if (acesso.estado !== 'ok') return { ...base, title: 'Convite' };
  const { grupo } = acesso;
  const titulo = `Você foi chamado para ${grupo.nome}`;
  const descricao = 'Entre no amigo secreto pelo celular, escreva a sua lista de desejos e espere o sorteio.';
  return {
    ...base,
    title: { absolute: titulo },
    description: descricao,
    openGraph: { title: titulo, description: descricao, images: grupo.temFoto ? [rota.capaDoConvite(codigo)] : undefined },
  };
}

function MuitasTentativas() {
  return (
    <main id="conteudo" className="wrap" style={{ paddingTop: 60 }}>
      <h1 className="slab h2">Muitas tentativas</h1>
      <p className="lead" style={{ marginTop: 12 }}>Espere alguns minutos e tente de novo.</p>
    </main>
  );
}

export default async function Convite({ params }: Props) {
  const bruto = (await params).codigo;
  const codigo = normalizarCodigo(decodeURIComponent(bruto));
  if (!codigo) notFound();
  if (codigo !== bruto) redirect(rota.convite(codigo));
  const acesso = await acessoAoConvite(codigo);
  if (acesso.estado === 'limite') return <MuitasTentativas />;
  if (acesso.estado === 'nao_achou') notFound();
  const { grupo } = acesso;
  const sessao = await lerSessao();
  if (sessao && (await lerMembro(grupo.grupoId, sessao.usuarioId))) redirect(rota.grupo(grupo.grupoId));
  const bloqueado = sessao ? await estaBloqueado(grupo.grupoId, sessao.usuarioId) : false;
  const cheio = bloqueado || grupo.totalMembros >= grupo.limite;

  let aviso: string | null = null;
  if (grupo.status === 'encerrado') aviso = 'Este amigo secreto já aconteceu.';
  else if (grupo.status === 'sorteado') aviso = 'O sorteio deste grupo já foi feito. Não dá mais para entrar.';
  else if (cheio) aviso = 'Este grupo está cheio. Fale com quem organiza.';

  const quadrinhos = Math.min(grupo.limite, 60);
  const ocupados = Math.round((Math.min(grupo.totalMembros, grupo.limite) / grupo.limite) * quadrinhos);
  const fundoFoto = grupo.temFoto ? { backgroundImage: `url(${JSON.stringify(rota.capaDoConvite(codigo))})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined;

  const celular = !sessao && grupo.entrarPeloCelular;
  const botaoDoCelular = (
    <Link className="btn btn-whatsapp" href={rota.entrarPeloCelular(codigo)}>
      <IconeCelular />
      Entrar com número de telefone
    </Link>
  );

  return (
    <div className="tela-convite">
      <Cabecalho logado={await dadosDoCabecalho(sessao)} semEntrar />
      <main id="conteudo">
        <section className="wrap split">
          <div className={`capa ${grupo.temFoto ? '' : `art-${grupo.capaArte}`}`} style={fundoFoto} aria-hidden="true">
            <span className="knob" />
          </div>
          <div>
            <h1 className="slab h1">{grupo.nome}</h1>
            {grupo.descricao && <p className="lead">{grupo.descricao}</p>}
            <div className="vagas">
              <div className="grid" aria-hidden="true">
                {Array.from({ length: quadrinhos }, (_, i) => <i key={i} className={i < ocupados ? '' : 'free'} />)}
              </div>
              <p><b>{grupo.totalMembros}</b>de {grupo.limite} participantes</p>
            </div>
            <div className="cta">
              {/* Spec 0004, RF-236: o celular só aparece sem login e com a opção ligada. Também com o grupo sorteado ou cheio, para quem já está nele voltar com o PIN. */}
              {aviso ? (
                <>
                  <p className="alerta" role="status">{aviso}</p>
                  {celular && (
                    <p className="entrar-celular">
                      <span>Já está no grupo pelo celular?</span>
                      {botaoDoCelular}
                    </p>
                  )}
                </>
              ) : (
                <div className={`entradas${celular ? ' duas' : ''}`}>
                  <FormEntrarNoGrupo codigo={codigo} comEmail={!sessao} />
                  {celular && botaoDoCelular}
                </div>
              )}
            </div>
          </div>
        </section>
        <section className="sheet">
          <div className="wrap inner">
            <div>
              <h2 className="slab h3">Como funciona</h2>
              <ol className="passos">
                <li><span className="passo-n" aria-hidden="true">1</span><p>{grupo.entrarPeloCelular ? 'Entre com Google, Facebook ou Microsoft, ou com o celular que você passou para quem organiza, e confirme o seu nome.' : 'Entre com Google, Facebook ou Microsoft e confirme o seu nome.'}</p></li>
                <li><span className="passo-n" aria-hidden="true">2</span><p>Você cai direto no grupo e escreve a sua lista de desejos.</p></li>
                <li><span className="passo-n" aria-hidden="true">3</span><p>Quando quem organiza sortear, você descobre aqui quem tirou.</p></li>
              </ol>
            </div>
            <div>
              <h2 className="slab h3">O que fica à vista</h2>
              <p>Quem tem este link vê só o nome do grupo, a capa, a descrição e quantas pessoas entraram. <b>Os nomes da turma e as listas de desejos aparecem só para quem está dentro.</b></p>
              <Lembrete icone={<IconeCadeado />}>Este grupo não aparece em buscas. Só entra quem recebeu o link ou o código.</Lembrete>
              <div className="denunciar-convite"><DenunciarGrupo codigo={codigo} /></div>
            </div>
          </div>
          <div className="wrap">
            <footer className="rodape">
              <Link href={rota.inicio()}>Conhecer o Amigos de Sorte</Link>
              <Link href={rota.comoFunciona()}>Como funciona</Link>
              <Link href={rota.ajuda()}>Ajuda</Link>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
