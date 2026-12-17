'use client';
import { useActionState } from 'react';
import { salvarConta } from '@/actions/conta';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';

/** Nome completo e apelido, editáveis a qualquer momento. */
export function FormConta({ nome, apelido }: { nome: string; apelido: string }) {
  const [estado, acao] = useActionState(salvarConta, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate>
      <MensagemDoFormulario estado={estado} sucesso="Dados salvos." />
      <Campo id="nomeCompleto" rotulo="Nome completo" dica="Só a turma dos seus grupos vê." erro={erros.nomeCompleto}>
        {(p) => <input {...p} name="nomeCompleto" className="input" defaultValue={nome} autoComplete="name" maxLength={80} required />}
      </Campo>
      <Campo id="apelido" rotulo="Como te chamam" dica="Aparece na portinha e na lista do grupo." erro={erros.apelido}>
        {(p) => <input {...p} name="apelido" className="input" defaultValue={apelido} autoComplete="nickname" maxLength={24} required />}
      </Campo>
      <div className="acoes-form">
        <BotaoEnviar enviando="Salvando">Salvar</BotaoEnviar>
      </div>
    </form>
  );
}
