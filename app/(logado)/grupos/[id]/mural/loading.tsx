/** Esqueleto do mural (spec 0006, seção 4): três posts enquanto o feed chega. */
export default function CarregandoMural() {
  return (
    <div className="tela-grupo" aria-busy="true">
      <div className="wrap topo-da-aba">
        <h1 className="slab h2">Mural</h1>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          <p className="sr-only" role="status">Carregando o mural</p>
          <div className="esqueleto-mural" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="esqueleto-post">
                <span className="esq-avatar" />
                <span className="esq-linhas"><span /><span /><span /></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
