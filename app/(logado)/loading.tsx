/** Esqueleto mostrado no instante do toque, enquanto a página chega do servidor. */
export default function Carregando() {
  return (
    <div className="wrap carregando" aria-busy="true">
      <p className="sr-only" role="status">Carregando</p>
      <div className="esq esq-volta" />
      <div className="esq esq-titulo" />
      <div className="esq esq-linha" />
      <div className="esq esq-folha" />
    </div>
  );
}
