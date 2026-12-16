export const ARTES = ['laco', 'pinheiros', 'estrelas', 'bolas', 'neve'] as const;
export type Arte = (typeof ARTES)[number];

export const NOME_DA_ARTE: Record<Arte, string> = {
  laco: 'Laço de presente',
  pinheiros: 'Pinheiros',
  estrelas: 'Estrelas',
  bolas: 'Bolas de Natal',
  neve: 'Neve',
};

/**
 * A portinha que serve de capa. Com foto, mostra a imagem servida pelo
 * próprio site (bucket privado, nunca URL pública do Storage).
 */
export function CapaPorta({
  arte,
  fotoUrl,
  className = '',
  children,
  estilo,
}: {
  arte: Arte;
  fotoUrl?: string | null;
  className?: string;
  children?: React.ReactNode;
  estilo?: React.CSSProperties;
}) {
  const fundo = fotoUrl ? { backgroundImage: `url(${JSON.stringify(fotoUrl)})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {};
  return (
    <div className={`door ${fotoUrl ? '' : `art-${arte}`} ${className}`} style={{ ...fundo, ...estilo }} aria-hidden="true">
      {children}
    </div>
  );
}
