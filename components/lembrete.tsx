import { IconeSino } from './icones';

/** A caixinha menta do protótipo, com um ícone e um texto curto. */
export function Lembrete({ children, icone }: { children: React.ReactNode; icone?: React.ReactNode }) {
  return (
    <div className="remind">
      {icone ?? <IconeSino />}
      <p>{children}</p>
    </div>
  );
}
