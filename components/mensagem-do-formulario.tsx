
/** Mostra o erro geral (ou o sucesso) de um formulário, anunciado por leitor de tela. */
export function MensagemDoFormulario({ estado, sucesso }: { estado: { ok?: boolean; erro?: string } | null; sucesso?: string }) {
  return (
    <div aria-live="polite" role="status">
      {estado?.erro ? <p className="alerta">{estado.erro}</p> : null}
      {estado && estado.ok && sucesso ? <p className="sucesso">{sucesso}</p> : null}
    </div>
  );
}
