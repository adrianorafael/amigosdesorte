/** Ícones do chat, em SVG embutido e decorativos (aria-hidden). */
type P = { className?: string };
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const IconeBalao = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M11 3.5c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-1 0-2-.1-2.9-.4L4 18.5l1.1-3.4C3.8 13.9 2.5 12.3 2.5 10.5c0-3.9 3.8-7 8.5-7z" />
  </svg>
);
export const IconeEnviar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M19.5 2.5L9.5 12.5M19.5 2.5l-6 17-4-7-7-4z" />
  </svg>
);
export const IconePontos = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} aria-hidden="true" fill="currentColor">
    <circle cx="11" cy="4.5" r="1.9" />
    <circle cx="11" cy="11" r="1.9" />
    <circle cx="11" cy="17.5" r="1.9" />
  </svg>
);
export const IconeVoltar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M13.5 4.5L7 11l6.5 6.5" />
  </svg>
);
export const IconeNovaMensagem = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M10 3.5H5A1.5 1.5 0 003.5 5v12A1.5 1.5 0 005 18.5h12a1.5 1.5 0 001.5-1.5v-5" />
    <path d="M16.5 2.5l3 3-8 8H8.5v-3z" />
  </svg>
);
export const IconeRecolher = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M6 9l5 5 5-5" />
  </svg>
);
export const IconeFechar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M5.5 5.5l11 11M16.5 5.5l-11 11" />
  </svg>
);
