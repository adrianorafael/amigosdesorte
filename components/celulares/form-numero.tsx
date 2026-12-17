'use client';
import { useActionState } from 'react';
import { informarCelular } from '@/actions/entrar-pelo-celular';
import { Campo } from '../campo';
import { BotaoEnviar } from '../botao-enviar';
import { MensagemDoFormulario } from '../mensagem-do-formulario';
import { CampoCelular } from './campo-celular';

/** Passo 1 de entrar pelo celular: o número (RF-237 e RF-238). */
export function FormNumero({ codigo, numero }: { codigo: string; numero: string }) {
  const [estado, acao] = useActionState(informarCelular, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate>
      <input type="hidden" name="codigo" value={codigo} />
      <MensagemDoFormulario estado={estado} />
      <Campo id="celular" rotulo="Seu celular" dica="Com DDD. O mesmo número que você passou para quem organiza." erro={erros.celular}>
        {(p) => <CampoCelular {...p} name="celular" defaultValue={numero} />}
      </Campo>
      <BotaoEnviar enviando="Conferindo">Continuar</BotaoEnviar>
    </form>
  );
}
