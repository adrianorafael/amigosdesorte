/**
 * Campo com rótulo acima, dica e erro ligados por aria-describedby (R21).
 * Campo opcional diz isso no próprio rótulo, "(opcional)", e não na dica.
 */
export function Campo({
  id,
  rotulo,
  opcional,
  dica,
  erro,
  children,
}: {
  id: string;
  rotulo: string;
  opcional?: boolean;
  dica?: React.ReactNode;
  erro?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}) {
  const ids = [dica ? `${id}-dica` : null, erro ? `${id}-erro` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {rotulo}
        {opcional && <span className="opcional"> (opcional)</span>}
      </label>
      {children({ id, 'aria-describedby': ids, 'aria-invalid': erro ? true : undefined })}
      {dica && (
        <span className="hint" id={`${id}-dica`}>
          {dica}
        </span>
      )}
      {erro && (
        <span className="erro" id={`${id}-erro`}>
          {erro}
        </span>
      )}
    </div>
  );
}
