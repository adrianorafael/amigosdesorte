'use client';
import { BotaoInativo, useSomenteLeitura } from './somente-leitura';

/** Abre o WhatsApp com um texto pronto (spec 2.8). Nunca leva nome sorteado. Na leitura do administrador, desabilitado. */
export function BotaoWhatsApp({ texto, rotulo }: { texto: string; rotulo: string }) {
  const leitura = useSomenteLeitura();
  if (leitura) return <BotaoInativo className="btn btn-gold">{rotulo}</BotaoInativo>;
  return (
    <a className="btn btn-gold" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" style={{ marginTop: 12 }}>
      {rotulo}
    </a>
  );
}
