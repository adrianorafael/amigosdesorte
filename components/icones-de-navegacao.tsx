/** Ícones da navegação (abas do grupo e menu), em SVG embutido e decorativos (aria-hidden). */
type P = { className?: string };
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const svg = (filhos: React.ReactNode, className?: string, tam = 22) => (
  <svg viewBox="0 0 22 22" width={tam} height={tam} className={className} {...base}>{filhos}</svg>
);

export const IconeCasa = ({ className }: P) => svg(<path d="M3 10l8-6.5 8 6.5M5.5 8.5V18h4v-5h3v5h4V8.5" />, className);
export const IconeLista = ({ className }: P) => svg(<path d="M8 6h10M8 11h10M8 16h10M4 6h.01M4 11h.01M4 16h.01" />, className);
export const IconePresente = ({ className }: P) =>
  svg(<><rect x="3" y="8" width="16" height="4" rx="1" /><path d="M4.5 12v6.5h13V12M11 8v10.5M11 8C9 4 5.5 4.5 6.5 7 7 8 11 8 11 8zm0 0c2-4 5.5-3.5 4.5-1-.5 1-4.5 1-4.5 1z" /></>, className);
export const IconeMural = ({ className }: P) =>
  svg(<><path d="M4 4.5h14a1 1 0 011 1v9a1 1 0 01-1 1H9l-4 3v-3H4a1 1 0 01-1-1v-9a1 1 0 011-1z" /><path d="M7 8.5h8M7 11.5h5" /></>, className);
export const IconePessoas = ({ className }: P) =>
  svg(<><circle cx="8" cy="8" r="3" /><path d="M2.5 18c.5-3 2.7-4.5 5.5-4.5s5 1.5 5.5 4.5M14.5 5.2a3 3 0 010 5.6M16.5 13.8c1.6.6 2.7 2 3 4.2" /></>, className);
export const IconeEngrenagem = ({ className }: P) => (
  <svg viewBox="0 0 24 24" width="22" height="22" className={className} {...base}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);
export const IconeCadeadoPequeno = ({ className }: P) =>
  svg(<><rect x="5" y="10" width="12" height="9" rx="2" /><path d="M7.5 10V7.5a3.5 3.5 0 017 0V10" /></>, className, 14);
export const IconeGrupos = ({ className }: P) =>
  svg(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="12" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="12" width="7" height="7" rx="1.5" /><rect x="12" y="12" width="7" height="7" rx="1.5" /></>, className);
export const IconeCriar = ({ className }: P) => svg(<><circle cx="11" cy="11" r="8" /><path d="M11 7.5v7M7.5 11h7" /></>, className);
export const IconeCodigo = ({ className }: P) =>
  svg(<><rect x="2.5" y="6" width="17" height="10" rx="2" /><path d="M6 11h.01M9.5 11h.01M13 11h.01M16.5 11h.01" /></>, className);
export const IconeAjuda = ({ className }: P) =>
  svg(<><circle cx="11" cy="11" r="8" /><path d="M8.8 8.6a2.3 2.3 0 014.4.9c0 1.6-2.2 2-2.2 3.3M11 15.5h.01" /></>, className);
export const IconeEnvelope = ({ className }: P) =>
  svg(<><rect x="3" y="5" width="16" height="12" rx="2" /><path d="M3.5 6l7.5 6 7.5-6" /></>, className);
