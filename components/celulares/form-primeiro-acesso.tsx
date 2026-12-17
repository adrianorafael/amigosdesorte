'use client';
import { useActionState, useState } from 'react';
import Link from '@/components/link';
import { criarAcessoPeloCelular } from '@/actions/entrar-pelo-celular';
import { Campo } from '../campo';
import { BotaoEnviar } from '../botao-enviar';
import { MensagemDoFormulario } from '../mensagem-do-formulario';
import { CampoPin } from './campo-pin';
import { rota } from '@/lib/rotas';

/**
 * Passo 2, primeiro acesso (RF-237): nome, PIN e a repetição, e o aceite. Com `soPin`, a
 * conta já existe e teve o PIN zerado (RF-235): só o PIN novo.
 */
export function FormPrimeiroAcesso({ codigo, soPin }: { codigo: string; soPin: boolean }) {
  const [estado, acao] = useActionState(criarAcessoPeloCelular, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  // Controlados: o React limpa o formulário depois da ação, e o nome e o aceite ficam. Os PINs não.
  const [nome, setNome] = useState('');
  const [aceite, setAceite] = useState(false);
  return (
    <form action={acao} noValidate>
      <input type="hidden" name="codigo" value={codigo} />
      <MensagemDoFormulario estado={estado} />
      {!soPin && (
        <Campo id="nome" rotulo="Como você quer ser chamado?" dica="É o nome que aparece na portinha e na lista do grupo." erro={erros.nome}>
          {(p) => <input {...p} name="nome" className="input" autoComplete="nickname" maxLength={24} required value={nome} onChange={(e) => setNome(e.target.value)} />}
        </Campo>
      )}
      <Campo id="pin" rotulo="Crie um PIN de 6 números" erro={erros.pin}
        dica="Você usa o PIN para entrar de novo, de qualquer aparelho. Evite números repetidos, sequências e o final do seu celular.">
        {(p) => <CampoPin {...p} name="pin" novo />}
      </Campo>
      <Campo id="pinDeNovo" rotulo="Repita o PIN" erro={erros.pinDeNovo}>
        {(p) => <CampoPin {...p} name="pinDeNovo" novo />}
      </Campo>
      {!soPin && (
        <>
          <label className="caixa check-row">
            <input type="checkbox" name="aceite" value="sim" checked={aceite} onChange={(e) => setAceite(e.target.checked)} aria-describedby={erros.aceite ? 'aceite-erro' : undefined} />
            <span>
              Li e aceito os <Link className="link" href={rota.termos()} target="_blank">Termos</Link> e a{' '}
              <Link className="link" href={rota.privacidade()} target="_blank">Política de privacidade</Link>.
            </span>
          </label>
          {erros.aceite && <p className="erro" id="aceite-erro">{erros.aceite}</p>}
        </>
      )}
      <BotaoEnviar enviando="Entrando">{soPin ? 'Salvar o PIN e entrar' : 'Entrar no grupo'}</BotaoEnviar>
    </form>
  );
}
