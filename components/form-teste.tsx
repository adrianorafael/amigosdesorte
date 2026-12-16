'use client';
import { useActionState } from 'react';
import { entrarDeTeste } from '@/actions/teste';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

export function FormTeste() {
  const [estado, acao] = useActionState(entrarDeTeste, null);
  return (
    <form action={acao} className="pilha">
      <MensagemDoFormulario estado={estado} />
      <Campo id="email" rotulo="E-mail do usuário de teste">
        {(p) => <input {...p} name="email" type="email" className="input" autoComplete="username" required />}
      </Campo>
      <Campo id="senha" rotulo="Senha">
        {(p) => <input {...p} name="senha" type="password" className="input" autoComplete="current-password" required />}
      </Campo>
      <BotaoEnviar enviando="Entrando">Entrar como usuário de teste</BotaoEnviar>
    </form>
  );
}
