import type { KidsJunto } from '@/lib/servicos/kids';

/**
 * A caixa "Sortear as crianças do Amigos Kids junto", dentro da confirmação do sorteio dos
 * adultos. Marcada quando as crianças estão prontas; travada, com o motivo, quando não dá.
 */
export function CaixaKidsJunto({ kids }: { kids: KidsJunto }) {
  return (
    <div className="pilha" style={{ gap: 6 }}>
      <label className="caixa">
        <input type="checkbox" name="sortearKids" value="sim" defaultChecked={kids.pronto} disabled={!kids.pronto}
          aria-describedby={kids.pronto ? 'kids-junto-dica' : 'kids-junto-motivo'} />
        <span>Sortear as crianças do Amigos Kids junto</span>
      </label>
      {kids.pronto ? (
        <span className="hint" id="kids-junto-dica">Se as crianças não fecharem, o sorteio dos adultos vale do mesmo jeito e elas ficam para sortear no Amigos Kids.</span>
      ) : (
        <span className="hint" id="kids-junto-motivo">{kids.motivo}</span>
      )}
    </div>
  );
}
