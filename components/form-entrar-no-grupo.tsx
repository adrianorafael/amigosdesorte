'use client';
import { useActionState } from 'react';
import { guardarConvite } from '@/actions/convite';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';
import { IconeEnvelope } from './icones-de-navegacao';

/**
 * Entrada do convite: um POST que guarda o convite antes do login (RN-11).
 * `comEmail`: quem chega sem login vê "Entrar com email", com o envelope; logada, "Entrar no grupo".
 */
export function FormEntrarNoGrupo({ codigo, comEmail = false }: { codigo: string; comEmail?: boolean }) {
  const [estado, acao] = useActionState(guardarConvite, null);
  return (
    <form action={acao}>
      <input type="hidden" name="codigo" value={codigo} />
      <BotaoEnviar enviando="Entrando">
        {comEmail ? (
          <>
            <IconeEnvelope className="icone-branco" />
            Entrar com email
          </>
        ) : (
          'Entrar no grupo'
        )}
      </BotaoEnviar>
      <MensagemDoFormulario estado={estado} />
    </form>
  );
}
