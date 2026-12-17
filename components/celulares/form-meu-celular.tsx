'use client';
import { useActionState, useState } from 'react';
import { informarMeuCelular, juntarComContaDoCelular } from '@/actions/meu-celular';
import { formatarCelular } from '@/lib/celular';
import { Campo } from '../campo';
import { BotaoEnviar } from '../botao-enviar';
import { MensagemDoFormulario } from '../mensagem-do-formulario';
import { CampoCelular } from './campo-celular';
import { CampoPin } from './campo-pin';

/**
 * O celular da conta completa (RN-243, RF-245) e, quando o número é de uma conta de
 * convidado, "Este número ainda é seu?" (RF-243). "Não" volta para o número (RN-247).
 */
export function FormMeuCelular({ trocando }: { trocando: boolean }) {
  const [vez, setVez] = useState(0);
  return <Passos key={vez} trocando={trocando} outroNumero={() => setVez((v) => v + 1)} />;
}

function Passos({ trocando, outroNumero }: { trocando: boolean; outroNumero: () => void }) {
  const [estado, acao] = useActionState(informarMeuCelular, null);
  if (estado?.ok) return <AindaESeu numero={estado.dados} outroNumero={outroNumero} />;
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate>
      <MensagemDoFormulario estado={estado} />
      <Campo id="celular" rotulo={trocando ? 'Seu celular novo' : 'Seu celular'} erro={erros.celular}
        dica="Com DDD. Só do Brasil, por enquanto.">
        {(p) => <CampoCelular {...p} name="celular" defaultValue="" />}
      </Campo>
      <BotaoEnviar enviando="Conferindo">{trocando ? 'Trocar o celular' : 'Continuar'}</BotaoEnviar>
    </form>
  );
}

function AindaESeu({ numero, outroNumero }: { numero: string; outroNumero: () => void }) {
  const [estado, acao] = useActionState(juntarComContaDoCelular, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate className="ainda-e-seu">
      <h2 className="slab h3">Este número ainda é seu?</h2>
      <p>
        O {formatarCelular(numero)} já entrou num grupo pelo celular, com PIN. Se essa conta é sua, digite o PIN dela: os grupos,
        as listas, o sorteio e as mensagens passam para esta conta, e a outra deixa de existir.
      </p>
      <input type="hidden" name="celular" value={numero} />
      <MensagemDoFormulario estado={estado} />
      <Campo id="pin" rotulo="PIN da conta do celular" erro={erros.pin}
        dica="Depois de 5 tentativas erradas, o número fica bloqueado por 15 minutos.">
        {(p) => <CampoPin {...p} name="pin" />}
      </Campo>
      <BotaoEnviar enviando="Juntando as contas">Sim, juntar as contas</BotaoEnviar>
      <button type="button" className="btn btn-outline" onClick={outroNumero}>Não, usar outro número</button>
    </form>
  );
}
