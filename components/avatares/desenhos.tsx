import type { ChaveAvatar } from '@/lib/avatares';

/**
 * Os 32 desenhos (spec 0005, seção 4), em viewBox 64 por 64, de um traço só: a linha verde
 * do tema e o preenchimento em dourado, vermelho, papel e verde (classes em globals.css,
 * `.av-desenho`). Só objetos, sem rosto, bicho, marca nem texto.
 */
const DESENHOS: Record<ChaveAvatar, React.ReactNode> = {
  'gorro': <><path className="av-vermelho" d="M15 44 C17 30 25 18 39 17 C46 16 51 21 49 28 L45 44 Z"/><rect className="av-papel" x="11" y="42" width="40" height="9" rx="4.5"/><circle className="av-papel" cx="49" cy="30" r="5"/></>,
  'presente': <><rect className="av-vermelho" x="14" y="29" width="36" height="22" rx="2"/><rect className="av-vermelho" x="11" y="21" width="42" height="9" rx="2"/><rect className="av-ouro" x="29" y="21" width="6" height="30"/><path className="av-ouro" d="M32 21 C27 11 17 13 22 21 Z M32 21 C37 11 47 13 42 21 Z"/></>,
  'bola-futebol': <><circle className="av-papel" cx="32" cy="32" r="19"/><path className="av-verde" d="M32 25 L39 30 L36.5 38 L27.5 38 L25 30 Z"/><path d="M32 25 V14 M39 30 L49.5 26.5 M36.5 38 L43 47 M27.5 38 L21 47 M25 30 L14.5 26.5"/></>,
  'bola-basquete': <><circle className="av-ouro" cx="32" cy="32" r="19"/><path d="M13 32 H51 M32 13 V51 M18.5 18.5 C25 25 25 39 18.5 45.5 M45.5 18.5 C39 25 39 39 45.5 45.5"/></>,
  'raquete': <><g transform="rotate(-40 27 25)"><ellipse className="av-papel" cx="27" cy="25" rx="11" ry="14"/><path className="av-fino" d="M22 12.5 V37.5 M27 11 V39 M32 12.5 V37.5 M16.5 20 H37.5 M16 25 H38 M16.5 30 H37.5"/><rect className="av-vermelho" x="24.5" y="39" width="5" height="16" rx="2.5"/></g><circle className="av-ouro" cx="48" cy="18" r="5"/></>,
  'carro-corrida': <><path className="av-vermelho" d="M9 40 L13 33 L26 30 L32 24 L43 24 L47 30 L55 32 V40 Z"/><path className="av-papel" d="M33 27 H41 L43.5 30 H30 Z"/><path d="M9 33 V27 H17"/><circle className="av-verde" cx="20" cy="41" r="6"/><circle className="av-verde" cx="46" cy="41" r="6"/><circle className="av-papel" cx="20" cy="41" r="2"/><circle className="av-papel" cx="46" cy="41" r="2"/></>,
  'violao': <><g transform="rotate(35 32 32) translate(32 33) scale(.84) translate(-32 -30)"><rect className="av-verde" x="30" y="6" width="4" height="16"/><rect className="av-verde" x="28.5" y="3" width="7" height="6" rx="1.5"/><path className="av-ouro" d="M32 20 C38.5 20 40.5 25 38 30 C46 33 45 53 32 53 C19 53 18 33 26 30 C23.5 25 25.5 20 32 20 Z"/><circle className="av-verde" cx="32" cy="38" r="4"/><path d="M28 46 H36"/></g></>,
  'fone': <><path d="M16 38 V32 C16 22 23 15 32 15 C41 15 48 22 48 32 V38"/><rect className="av-vermelho" x="11" y="33" width="10" height="16" rx="4"/><rect className="av-vermelho" x="43" y="33" width="10" height="16" rx="4"/></>,
  'controle': <><path className="av-papel" d="M20 23 H44 C51 23 55 32 55 40 C55 46 50 48 46 44 L42 40 H22 L18 44 C14 48 9 46 9 40 C9 32 13 23 20 23 Z"/><path d="M20 29 V37 M16 33 H24"/><circle className="av-vermelho" cx="42" cy="30" r="2.5"/><circle className="av-ouro" cx="47" cy="35" r="2.5"/></>,
  'skate': <><path className="av-vermelho" d="M8 29 C9 33 11 35 15 35 H49 C53 35 55 33 56 29 C55 33 54 39 49 39 H15 C10 39 9 33 8 29 Z"/><path d="M20 39 V41 M44 39 V41"/><circle className="av-ouro" cx="20" cy="45" r="4.5"/><circle className="av-ouro" cx="44" cy="45" r="4.5"/></>,
  'bicicleta': <><circle cx="18" cy="40" r="9"/><circle cx="46" cy="40" r="9"/><path className="av-linha-vermelha" d="M18 40 L26 27 L32 40 Z M26 27 H41 L32 40 M41 27 L46 40 M39 21 H45 M41 27 L40 21 M22 23 H29 M26 27 L25 23"/></>,
  'prancha': <><path className="av-ouro" d="M47 9 C57 19 43 45 17 55 C8 45 32 13 47 9 Z"/><path className="av-linha-vermelha" d="M44 15 C38 28 29 40 20 49"/><path className="av-verde" d="M24 44 L19 41 L22 47 Z"/></>,
  'pipa': <><path className="av-vermelho" d="M33 7 L50 24 L33 44 L16 24 Z"/><path className="av-fino" d="M33 7 V44 M16 24 H50"/><path d="M33 44 C28 49 38 52 31 58"/><path className="av-ouro" d="M30 49 L26 47 L27 52 Z M34 54 L38 52 L37 57 Z"/></>,
  'camera': <><path className="av-papel" d="M23 22 L26 16 H36 L39 22"/><rect className="av-papel" x="10" y="22" width="44" height="28" rx="5"/><circle className="av-verde" cx="32" cy="36" r="9"/><circle className="av-papel" cx="32" cy="36" r="4"/><rect className="av-ouro" x="44" y="26" width="6" height="4" rx="1"/></>,
  'livro': <><path className="av-papel" d="M32 20 C26 15 16 15 10 18 V46 C16 43 26 43 32 48 Z"/><path className="av-papel" d="M32 20 C38 15 48 15 54 18 V46 C48 43 38 43 32 48 Z"/><path className="av-fino" d="M15 26 C20 24 24 24 28 26 M15 32 C20 30 24 30 28 32 M15 38 C20 36 24 36 28 38 M36 32 C40 30 44 30 49 32 M36 38 C40 36 44 36 49 38"/><path className="av-vermelho" d="M38 17 V29 L41 26 L44 29 V16.5"/></>,
  'xicara': <><path d="M22 19 C20 15 24 13 22 9 M30 19 C28 15 32 13 30 9 M38 19 C36 15 40 13 38 9"/><path d="M44 29 C52 29 52 41 44 41"/><path className="av-vermelho" d="M13 24 H45 V36 C45 44 39 48 29 48 C19 48 13 44 13 36 Z"/><path d="M9 53 H49"/></>,
  'sino': <><circle className="av-vermelho" cx="32" cy="50" r="4.5"/><path className="av-ouro" d="M32 13 C22 13 18 21 18 30 V39 L12 46 H52 L46 39 V30 C46 21 42 13 32 13 Z"/><path className="av-vermelho" d="M32 13 L23 8 V17 Z M32 13 L41 8 V17 Z"/></>,
  'estrela': <><path className="av-ouro" d="M32.0 12.0 L37.3 25.7 L52.0 26.5 L40.6 35.8 L44.3 50.0 L32.0 42.0 L19.7 50.0 L23.4 35.8 L12.0 26.5 L26.7 25.7 Z"/></>,
  'bengala': <><path className="av-contorno" d="M38 54 V24 C38 12 22 12 22 24 V27"/><path className="av-miolo" d="M38 54 V24 C38 12 22 12 22 24 V27"/><path className="av-listra" d="M38 54 V24 C38 12 22 12 22 24 V27"/></>,
  'meia': <><path className="av-vermelho" d="M23 14 H41 V33 C45 37 47 41 46 45 C45 51 39 54 33 52 L20 48 C13 46 13 37 20 35 L23 34 Z"/><rect className="av-papel" x="20" y="8" width="24" height="9" rx="3"/><path className="av-papel" d="M33 52 C36 50 37 46 35 43 C39 42 44 43 46 45 C45 51 39 54 33 52 Z"/></>,
  'pinheiro': <><rect className="av-ouro" x="28.5" y="49" width="7" height="7" rx="1"/><path className="av-verde2" d="M32 9 L43 23 H38 L47 36 H41 L50 49 H14 L23 36 H17 L26 23 H21 Z"/><circle className="av-vermelho av-sem-traco" cx="27" cy="31" r="3"/><circle className="av-ouro av-sem-traco" cx="37" cy="40" r="3"/><circle className="av-vermelho av-sem-traco" cx="25" cy="44" r="3"/><circle className="av-ouro av-sem-traco" cx="35" cy="24" r="2.6"/></>,
  'foguete': <><path className="av-ouro" d="M27 43 C27 50 32 56 32 56 C32 56 37 50 37 43 Z"/><path className="av-vermelho" d="M24 31 L16 45 L24 42 Z M40 31 L48 45 L40 42 Z"/><path className="av-papel" d="M32 7 C40 13 42 26 40 43 H24 C22 26 24 13 32 7 Z"/><circle className="av-verde" cx="32" cy="25" r="4.5"/></>,
  'pizza': <><path className="av-ouro" d="M12 18 C24 12 40 12 52 18 L32 55 Z"/><path d="M14.5 23 C25 18 39 18 49.5 23"/><circle className="av-vermelho" cx="26" cy="28" r="3.5"/><circle className="av-vermelho" cx="38" cy="29" r="3.5"/><circle className="av-vermelho" cx="31" cy="40" r="3"/></>,
  'oculos-sol': <><path d="M10 26 L5 23 M54 26 L59 23 M28 30 C30 28 34 28 36 30"/><path className="av-verde" d="M10 26 H28 V32 C28 38 24 41 19 41 C14 41 10 38 10 32 Z"/><path className="av-verde" d="M36 26 H54 V32 C54 38 50 41 45 41 C40 41 36 38 36 32 Z"/><path className="av-linha-papel" d="M14 31 L18 29 M40 31 L44 29"/></>,
  'batom': <><rect className="av-ouro" x="23" y="36" width="18" height="18" rx="2"/><rect className="av-papel" x="25" y="30" width="14" height="7"/><path className="av-vermelho" d="M26 30 V18 C26 14 30 11 38 8 V30 Z"/></>,
  'bolsa': <><path d="M23 26 C23 13 41 13 41 26"/><path className="av-rosa" d="M11 26 H53 L48 53 H16 Z"/><path className="av-fino" d="M13 33 H51"/><circle className="av-ouro" cx="32" cy="33" r="3.5"/></>,
  'salto': <><path className="av-verde" d="M47 37 L55 33 L54 56 L51 56 Z"/><path className="av-vermelho" d="M6 51 C2 51 2 42 10 40 L22 37 C30 41 40 36 49 22 C52 19 57 21 56 26 L55 34 C47 39 37 51 24 52 Z"/><path className="av-papel" d="M22 37 C30 41 40 36 49 22 C47 33 39 44 29 46 C25 46 23 42 22 37 Z"/></>,
  'laco': <><path className="av-rosa" d="M32 32 C24 18 9 17 9 32 C9 47 24 46 32 32 Z"/><path className="av-rosa" d="M32 32 C40 18 55 17 55 32 C55 47 40 46 32 32 Z"/><path className="av-rosa" d="M29 35 L22 54 L28 51 L32 56 L36 51 L42 54 L35 35 Z"/><circle className="av-vermelho" cx="32" cy="32" r="5.5"/></>,
  'coroa': <><path className="av-ouro" d="M12 46 L10 20 L23 32 L32 13 L41 32 L54 20 L52 46 Z"/><rect className="av-ouro" x="12" y="46" width="40" height="7" rx="2"/><circle className="av-vermelho" cx="32" cy="38" r="3.5"/><circle className="av-rosa" cx="21" cy="40" r="2.8"/><circle className="av-rosa" cx="43" cy="40" r="2.8"/></>,
  'flor': <><path className="av-verde" d="M32 38 V58 M32 50 C37 43 46 44 47 45 C44 52 37 53 32 50 Z"/><circle className="av-rosa" cx="32" cy="14" r="8"/><circle className="av-rosa" cx="43" cy="22" r="8"/><circle className="av-rosa" cx="39" cy="35" r="8"/><circle className="av-rosa" cx="25" cy="35" r="8"/><circle className="av-rosa" cx="21" cy="22" r="8"/><circle className="av-ouro" cx="32" cy="26" r="6.5"/></>,
  'esmalte': <><rect className="av-verde" x="26" y="7" width="12" height="18" rx="2"/><rect className="av-papel" x="24" y="24" width="16" height="6" rx="1"/><rect className="av-rosa" x="17" y="30" width="30" height="25" rx="7"/><path className="av-linha-papel" d="M23 37 V47"/></>,
  'espelho': <><rect className="av-rosa" x="28.5" y="39" width="7" height="19" rx="3.5"/><circle className="av-rosa" cx="32" cy="25" r="17"/><circle className="av-papel" cx="32" cy="25" r="11.5"/><path className="av-fino" d="M25 22 L30 17 M26 28 L35 19"/></>,
};

/** Um desenho da lista, sem rótulo: quem usa põe o nome ao lado ou no botão. */
export function DesenhoDoAvatar({ chave }: { chave: ChaveAvatar }) {
  return (
    <svg className="av-desenho" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {DESENHOS[chave]}
    </svg>
  );
}
