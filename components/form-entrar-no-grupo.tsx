'use client';
import { useActionState } from 'react';
import { guardarConvite } from '@/actions/convite';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

/** "Entrar no grupo" é um POST que guarda o convite antes do login (RN-11). */
export function FormEntrarNoGrupo({ codigo }: { codigo: string }) {
  const [estado, acao] = useActionState(guardarConvite, null);
  return (
    <form action={acao}>
      <input type="hidden" name="codigo" value={codigo} />
      <BotaoEnviar enviando="Entrando">Entrar no grupo</BotaoEnviar>
      <MensagemDoFormulario estado={estado} />
    </form>
  );
}
