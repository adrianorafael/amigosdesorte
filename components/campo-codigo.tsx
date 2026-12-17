'use client';
import { useActionState, useState } from 'react';
import { mascararCodigo } from '@/lib/mascaras';
import { abrirCodigo } from '@/actions/convite';
import { BotaoEnviar } from './botao-enviar';
import { DicaDeAjuda } from './dica-de-ajuda';

/**
 * Campo "Código do convite" da página inicial e de Meus grupos. O hífen entra sozinho depois do
 * 4º caractere e a caixa alta também; colar com ou sem hífen dá no mesmo.
 */
export function CampoCodigo({ rotulo, sobreVerde = true, ajuda }: { rotulo: string; sobreVerde?: boolean; ajuda?: string }) {
  const [estado, acao] = useActionState(abrirCodigo, null);
  const erro = estado && 'erro' in estado ? estado.erro : undefined;
  const [valor, setValor] = useState('');
  return (
    <form action={acao} className={`codigo ${sobreVerde ? 'on-green' : ''}`} noValidate>
      <div className="rotulo-com-ajuda">
        <label className={sobreVerde ? 'cap' : 'label'} htmlFor="campo-codigo">
          {rotulo}
        </label>
        {ajuda && <DicaDeAjuda id="campo-codigo-ajuda" sobre={rotulo}>{ajuda}</DicaDeAjuda>}
      </div>
      <div className="row" style={{ display: 'flex', gap: 8 }}>
        <input
          id="campo-codigo"
          name="codigo"
          className="input"
          placeholder="K7QM-4XZP"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={12}
          value={valor}
          onChange={(e) => setValor(mascararCodigo(e.target.value))}
          required
          aria-invalid={erro ? true : undefined}
          aria-describedby={[ajuda ? 'campo-codigo-ajuda' : null, erro ? 'campo-codigo-erro' : null].filter(Boolean).join(' ') || undefined}
          style={{ flex: 1, letterSpacing: '.12em', textTransform: 'uppercase' }}
        />
        <BotaoEnviar className={`btn ${sobreVerde ? 'btn-ghost' : 'btn-outline'}`} enviando="Abrindo">
          Abrir convite
        </BotaoEnviar>
      </div>
      <p id="campo-codigo-erro" className="erro" aria-live="polite" style={{ marginTop: erro ? 8 : 0 }}>
        {erro}
      </p>
    </form>
  );
}
