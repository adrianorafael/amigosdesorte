/** Ícones em SVG embutido, decorativos (aria-hidden). */
type P = { className?: string };
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

export const IconeSino = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M6 9a5 5 0 0110 0c0 5 2 6 2 6H4s2-1 2-6M9 18a2 2 0 004 0" />
  </svg>
);
export const IconeCadeado = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <rect x="4" y="10" width="14" height="9" rx="2" />
    <path d="M7 10V7a4 4 0 018 0v3" />
  </svg>
);
export const IconeOlho = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M1 11s4-7 10-7 10 7 10 7-4 7-10 7S1 11 1 11z" />
    <circle cx="11" cy="11" r="3" />
  </svg>
);
export const IconeMenu = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M4 6h14M4 11h14M4 16h14" />
  </svg>
);
export const IconeSeta = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="18" height="18" className={className} {...base}>
    <path d="M6 9l5 5 5-5" />
  </svg>
);
export const IconeFechar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M5 5l12 12M17 5L5 17" />
  </svg>
);
export const IconeMais = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M11 4v14M4 11h14" />
  </svg>
);
export const IconeLapis = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M14.5 3.5l4 4L8 18l-5 1 1-5z" />
    <path d="M12.5 5.5l4 4" />
  </svg>
);
export const IconeLixeira = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M3.5 6h15M8.5 6V4h5v2M5.5 6l1 13h9l1-13M9.5 10v5.5M12.5 10v5.5" />
  </svg>
);
export const IconeMensagem = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M4 4.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 3.5V16H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5z" />
  </svg>
);
/** Três pontos em pé (⋮): mais opções. Preenchido, para ler bem em 22px. */
export const IconeMaisOpcoes = ({ className }: P) => (
  <svg viewBox="0 0 24 24" width="22" height="22" className={className} aria-hidden="true" focusable="false">
    <circle cx="12" cy="5" r="2" fill="currentColor" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <circle cx="12" cy="19" r="2" fill="currentColor" />
  </svg>
);
export const IconeCopiar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <rect x="7.5" y="7.5" width="11" height="11" rx="2" />
    <path d="M14.5 7.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v8A1.5 1.5 0 0 0 5 14.5h2.5" />
  </svg>
);
export const IconeAtualizar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M18 11a7 7 0 1 1-2.05-4.95M18 3.5V7h-3.5" />
  </svg>
);
export const IconeSubir = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M11 18V4M5 10l6-6 6 6" />
  </svg>
);
export const IconeDescer = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="20" height="20" className={className} {...base}>
    <path d="M11 4v14M5 12l6 6 6-6" />
  </svg>
);
export const IconeLinkExterno = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="16" height="16" className={className} {...base}>
    <path d="M12 3.5h6.5V10M18.5 3.5L10 12M16 13v4.5a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H9" />
  </svg>
);
/** Bandeira: denunciar. */
export const IconeBandeira = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="18" height="18" className={className} {...base}>
    <path d="M5 19.5V3.5M5 4h10.5l-2 4 2 4H5" />
  </svg>
);
export const IconeBaixar = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M11 3v11M6.5 9.5L11 14l4.5-4.5M4 18h14" />
  </svg>
);
export const IconeSair = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <path d="M9 4H5a1.5 1.5 0 00-1.5 1.5v11A1.5 1.5 0 005 18h4M14 7l4 4-4 4M18 11H8.5" />
  </svg>
);
/** Celular em pé: entrar pelo número de telefone. */
export const IconeCelular = ({ className }: P) => (
  <svg viewBox="0 0 22 22" width="22" height="22" className={className} {...base}>
    <rect x="6" y="2.5" width="10" height="17" rx="2" />
    <path d="M10 16.5h2" />
  </svg>
);
