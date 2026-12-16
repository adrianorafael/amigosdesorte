/** Abre o WhatsApp com um texto pronto (spec 2.8). Nunca leva nome sorteado. */
export function BotaoWhatsApp({ texto, rotulo }: { texto: string; rotulo: string }) {
  return (
    <a className="btn btn-gold" href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer" style={{ marginTop: 12 }}>
      {rotulo}
    </a>
  );
}
