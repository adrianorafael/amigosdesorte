import type { Grupo } from '@/lib/dados/grupos';
import type { VisaoDoGrupo } from '@/lib/visao-do-grupo';
import { codigoAtivoDoGrupo } from '@/lib/dados/convites';
import { BotaoDeIcone } from '@/components/botao-de-icone';
import { IconeAtualizar, IconeCadeado } from '@/components/icones';
import Link from '@/components/link';
import { ChameATurma } from '@/components/chame-a-turma';
import { TopoDoGrupo } from '@/components/voltar-ao-grupo';
import { SecaoAdicionarNumeros } from '@/components/celulares/secao-adicionar';
import { gerarCodigoNovo } from '@/actions/grupo';
import { env } from '@/lib/env';
import { rota } from '@/lib/rotas';

/**
 * Convidar: código, link e WhatsApp. Na leitura do administrador, o código e o link nunca
 * saem do servidor: a tela mostra o convite escondido, sem copiar nem mandar.
 */
export async function TelaConvite({ visao, grupo }: { visao: VisaoDoGrupo; grupo: Grupo }) {
  const id = visao.grupoId;
  const souOrg = visao.organizo;
  const ativo = grupo.status === 'aberto' && grupo.situacao === 'normal' ? await codigoAtivoDoGrupo(id) : null;
  const codigo = ativo && visao.leitura ? '' : ativo;
  // Spec 0004, RF-233: com "Entrar pelo celular" ligado, quem organiza cadastra os números aqui também.
  const adicionaNumeros = souOrg && grupo.entrarPeloCelular && !grupo.soLeitura && !visao.leitura;
  return (
    <div className="tela-grupo">
      <TopoDoGrupo grupoId={id} nome={grupo.nome} titulo="Convidar" quemVe="Quem abre o link e faz o cadastro já entra no grupo." />
      <div className="sheet">
        <div className={adicionaNumeros ? 'wrap miolo secoes' : 'wrap miolo'}>
          {codigo !== null ? (
            <section>
              <ChameATurma codigo={codigo} url={visao.leitura ? '' : `${env.NEXT_PUBLIC_SITE_URL}${rota.convite(codigo)}`} nomeDoGrupo={grupo.nome}
                acaoDoCodigo={souOrg ? (
                  <BotaoDeIcone acao={gerarCodigoNovo} campos={{ grupoId: id }} rotulo="Gerar código novo" icone={<IconeAtualizar />}
                    confirmar={{ titulo: 'Gerar um código novo?', texto: <p>O link e o código antigos param de funcionar. Quem já entrou continua no grupo.</p>, botao: 'Gerar código novo', enviando: 'Gerando', classeBotao: 'btn btn-green' }} />
                ) : null} />
            </section>
          ) : (
            <div className="ld-vazia vazio-com-icone">
              <span className="vazio-icone" aria-hidden="true"><IconeCadeado /></span>
              <p>{grupo.situacao === 'suspenso' ? 'O grupo está suspenso pela administração, então o convite está fechado.' : grupo.status === 'encerrado' ? 'Este amigo secreto já aconteceu, então o convite está fechado.' : 'O sorteio já foi feito, então o convite está fechado.'}</p>
              <Link className="btn btn-gold" href={rota.participantes(id)}>Ver a turma</Link>
            </div>
          )}
          {adicionaNumeros && <SecaoAdicionarNumeros grupoId={id} />}
        </div>
      </div>
    </div>
  );
}
