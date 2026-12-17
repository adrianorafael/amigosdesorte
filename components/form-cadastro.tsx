'use client';
import { useActionState } from 'react';
import Link from '@/components/link';
import { concluirCadastro } from '@/actions/conta';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';
import { rota } from '@/lib/rotas';

export function FormCadastro({ nome, apelido, comGrupo }: { nome: string; apelido: string; comGrupo: boolean }) {
  const [estado, acao] = useActionState(concluirCadastro, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  return (
    <form action={acao} noValidate>
      <MensagemDoFormulario estado={estado} />
      <Campo id="nomeCompleto" rotulo="Nome completo" dica="Só a turma do grupo vê. Ajuda quem vai te tirar a saber quem é você." erro={erros.nomeCompleto}>
        {(p) => <input {...p} name="nomeCompleto" className="input" defaultValue={nome} autoComplete="name" maxLength={80} required />}
      </Campo>
      <Campo id="apelido" rotulo="Como te chamam" dica="É o nome que aparece na portinha e na lista do grupo." erro={erros.apelido}>
        {(p) => <input {...p} name="apelido" className="input" defaultValue={apelido} autoComplete="nickname" maxLength={24} required />}
      </Campo>
      <label className="caixa check-row">
        <input type="checkbox" name="aceite" value="sim" aria-describedby={erros.aceite ? 'aceite-erro' : undefined} />
        <span>
          Li e aceito os <Link className="link" href={rota.termos()} target="_blank">Termos</Link> e a{' '}
          <Link className="link" href={rota.privacidade()} target="_blank">Política de privacidade</Link>.
        </span>
      </label>
      {erros.aceite && <p className="erro" id="aceite-erro">{erros.aceite}</p>}
      <BotaoEnviar enviando="Salvando">{comGrupo ? 'Concluir e entrar no grupo' : 'Concluir cadastro'}</BotaoEnviar>
      <p className="next">Depois você escreve a sua lista de desejos.</p>
    </form>
  );
}
