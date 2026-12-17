import { BotaoDeAcao } from '@/components/botao-de-acao';
import { BotaoWhatsApp } from '@/components/botao-whatsapp';
import { desfazerSorteioKids, fazerSorteioKids, sortearDeNovoKids } from '@/actions/kids';
import { criancas, MINIMO_CRIANCAS } from '@/lib/servicos/kids';

const pares = (n: number) => (n === 1 ? '1 par' : `${n} pares`);

/**
 * Os botões do sorteio das crianças (spec 0002, RF-087 e RF-089), para quem organiza o
 * Amigos Kids: na organização e no início do Amigos Kids. Nada aqui mostra par.
 */
export function SorteioKids({
  grupoId, nomeDoGrupo, link, aberto, prontas, naoSeTiram, rotulo, className,
}: {
  grupoId: string;
  nomeDoGrupo: string;
  link: string;
  /** A roda ainda não foi sorteada. */
  aberto: boolean;
  /** Crianças com pelo menos um responsável aceito. */
  prontas: number;
  naoSeTiram: number;
  rotulo: string;
  className?: string;
}) {
  if (aberto) {
    if (prontas < MINIMO_CRIANCAS) {
      return <p>{criancas(prontas)} até agora. Precisa de pelo menos 3 crianças para sortear. Chame mais uma família e tente de novo.</p>;
    }
    return (
      <>
        <BotaoDeAcao acao={fazerSorteioKids} campos={{ grupoId }} rotulo={rotulo} enviando="Sorteando" className={className}
          sucesso={<>Sorteio feito. Avise as famílias.</>}
          confirmar={{
            botao: `Sortear ${criancas(prontas)}`,
            className: 'btn btn-green',
            texto: <p>{criancas(prontas)} no sorteio e {pares(naoSeTiram)} que não se tiram. Depois do sorteio, ninguém cadastra criança nova até desfazer.</p>,
          }} />
        <span className="hint">Cada responsável recebe um aviso e vê quem a criança dele tirou. Se precisar, dá pra desfazer e sortear de novo, e todo mundo fica sabendo.</span>
      </>
    );
  }
  return (
    <>
      <p className="sucesso">Sorteio feito. Avise as famílias.</p>
      <BotaoWhatsApp texto={`O sorteio do Amigos Kids do ${nomeDoGrupo} saiu. Veja quem cada criança tirou: ${link}`} rotulo="Avisar as famílias no WhatsApp" />
      <BotaoDeAcao acao={sortearDeNovoKids} campos={{ grupoId }} rotulo="Sortear as crianças de novo" enviando="Sorteando" className="btn btn-outline"
        confirmar={{ botao: 'Sortear as crianças de novo', texto: <p>O sorteio atual das crianças deixa de valer e todos os responsáveis são avisados de que o nome anterior não vale mais.</p> }} />
      <BotaoDeAcao acao={desfazerSorteioKids} campos={{ grupoId }} rotulo="Desfazer o sorteio das crianças" enviando="Desfazendo" className="btn btn-outline"
        confirmar={{ botao: 'Desfazer o sorteio das crianças', texto: <p>Os nomes sorteados são apagados, o cadastro de crianças reabre e todos os responsáveis são avisados.</p> }} />
    </>
  );
}
