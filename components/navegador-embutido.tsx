'use client';
import { useState } from 'react';

/** RN-06: dentro do Instagram ou do Facebook, o login social é bloqueado. */
export function AvisoNavegadorEmbutido() {
  const [copiado, setCopiado] = useState(false);
  async function copiar() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }
  return (
    <div className="pilha">
      <p className="alerta">Este aplicativo não deixa fazer login aqui dentro.</p>
      <p>Toque nos três pontinhos no canto da tela e escolha <b>Abrir no navegador</b> (Chrome ou Safari). Ou copie o link e cole no navegador.</p>
      <button type="button" className="btn btn-green" onClick={copiar}>
        Copiar o link
      </button>
      <p aria-live="polite">{copiado ? 'Link copiado. Agora cole no navegador.' : ''}</p>
    </div>
  );
}
