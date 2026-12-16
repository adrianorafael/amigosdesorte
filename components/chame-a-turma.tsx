'use client';
import { useState } from 'react';

/** RN-15: código em portinhas, link, WhatsApp e convite com o código. */
export function ChameATurma({ codigo, url, nomeDoGrupo }: { codigo: string; url: string; nomeDoGrupo: string }) {
  const [copiado, setCopiado] = useState<string | null>(null);
  const formatado = `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
  const convite = `Você foi chamado para o amigo secreto "${nomeDoGrupo}". Entre pelo link ${url} ou use o código ${formatado} em amigos de sorte.`;
  async function copiar(texto: string, aviso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(aviso);
    } catch {
      setCopiado('Não deu para copiar. Selecione o texto e copie à mão.');
    }
  }
  const zap = `https://wa.me/?text=${encodeURIComponent(`Bora pro amigo secreto "${nomeDoGrupo}"? Entra por aqui: ${url}`)}`;
  return (
    <>
      <div className="cod" aria-label={`Código do convite: ${formatado.split('').join(' ')}`} role="img">
        {codigo.slice(0, 4).split('').map((c, i) => <span key={`a${i}`}>{c}</span>)}
        <span className="dash">-</span>
        {codigo.slice(4).split('').map((c, i) => <span key={`b${i}`}>{c}</span>)}
      </div>
      <div className="url">
        <span>{url.replace(/^https?:\/\//, '')}</span>
        <button type="button" className="btn-link" onClick={() => copiar(url, 'Link copiado.')}>Copiar link</button>
      </div>
      <div className="share">
        <a className="btn btn-gold" href={zap} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
        <button type="button" className="btn btn-outline" onClick={() => copiar(convite, 'Convite copiado. Cole onde quiser.')}>Copiar convite com o código</button>
      </div>
      <p aria-live="polite" className="hint" style={{ marginTop: 8 }}>{copiado}</p>
    </>
  );
}
