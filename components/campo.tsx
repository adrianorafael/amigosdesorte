/** Campo com rótulo acima, dica e erro ligados por aria-describedby (R21). */
export function Campo({
  id,
  rotulo,
  dica,
  erro,
  children,
}: {
  id: string;
  rotulo: string;
  dica?: React.ReactNode;
  erro?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => React.ReactNode;
}) {
  const ids = [dica ? `${id}-dica` : null, erro ? `${id}-erro` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label className="label" htmlFor={id}>
        {rotulo}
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
