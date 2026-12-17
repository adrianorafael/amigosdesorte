'use client';
import { useActionState, useState } from 'react';
import { entrarComPin } from '@/actions/entrar-pelo-celular';
import { Campo } from '../campo';
import { BotaoEnviar } from '../botao-enviar';
import { MensagemDoFormulario } from '../mensagem-do-formulario';
import { CampoPin } from './campo-pin';

/** Passo 2, acessos seguintes (RF-238): o PIN, e "Esqueci meu PIN" (RN-241). */
export function FormPin({ codigo }: { codigo: string }) {
  const [estado, acao] = useActionState(entrarComPin, null);
  const [esqueci, setEsqueci] = useState(false);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate>
      <input type="hidden" name="codigo" value={codigo} />
      <MensagemDoFormulario estado={estado} />
      <Campo id="pin" rotulo="Digite o seu PIN" erro={erros.pin}
        dica="Depois de 5 tentativas erradas, o número fica bloqueado por 15 minutos.">
        {(p) => <CampoPin {...p} name="pin" />}
      </Campo>
      <BotaoEnviar enviando="Entrando">Entrar</BotaoEnviar>
      <p className="next">
        <button type="button" className="btn-link" aria-expanded={esqueci} aria-controls="esqueci-pin" onClick={() => setEsqueci((e) => !e)}>Esqueci meu PIN</button>
      </p>
      <p id="esqueci-pin" className="lembrete-pin" hidden={!esqueci}>Peça para quem organiza o grupo zerar o seu PIN.</p>
    </form>
  );
}
