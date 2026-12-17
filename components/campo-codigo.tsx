'use client';
import { useActionState } from 'react';
import { abrirCodigo } from '@/actions/convite';
import { BotaoEnviar } from './botao-enviar';
import { DicaDeAjuda } from './dica-de-ajuda';

/** Campo "Recebeu um código de convite?" da página inicial e de Meus grupos. */
export function CampoCodigo({ rotulo, sobreVerde = true, ajuda }: { rotulo: string; sobreVerde?: boolean; ajuda?: string }) {
  const [estado, acao] = useActionState(abrirCodigo, null);
  const erro = estado && 'erro' in estado ? estado.erro : undefined;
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
          spellCheck={false}
          maxLength={12}
          required
          aria-invalid={erro ? true : undefined}
          aria-describedby={[ajuda ? 'campo-codigo-ajuda' : null, erro ? 'campo-codigo-erro' : null].filter(Boolean).join(' ') || undefined}
          style={{ flex: 1, letterSpacing: '.12em', textTransform: 'uppercase' }}
        />
        <BotaoEnviar className={`btn ${sobreVerde ? 'btn-ghost' : 'btn-green'}`} enviando="Abrindo">
          Abrir convite
        </BotaoEnviar>
      </div>
      <p id="campo-codigo-erro" className="erro" aria-live="polite" style={{ marginTop: erro ? 8 : 0 }}>
        {erro}
      </p>
    </form>
  );
}
