/**
 * A grade de emojis do editor do mural (spec 0006, RF-260): 64 emojis do Natal, da festa e de
 * reação, com o nome em português para o leitor de tela. São os emojis do sistema, sem
 * imagem nem biblioteca. Módulo puro.
 */
export const EMOJIS_DO_MURAL: readonly (readonly [emoji: string, nome: string])[] = [
  // Natal
  ['🎄', 'Árvore de Natal'], ['🎅', 'Papai Noel'], ['🤶', 'Mamãe Noel'], ['🎁', 'Presente'],
  ['⭐', 'Estrela'], ['🌟', 'Estrela brilhante'], ['🔔', 'Sino'], ['🕯️', 'Vela'],
  ['❄️', 'Floco de neve'], ['☃️', 'Boneco de neve'], ['🦌', 'Rena'], ['🧦', 'Meia'],
  ['🍪', 'Biscoito'], ['🥛', 'Copo de leite'], ['🎀', 'Laço'], ['🧑‍🎄', 'Noel'],
  // Festa e mesa
  ['🎉', 'Festa'], ['🎊', 'Confete'], ['🥳', 'Rosto de festa'], ['🎈', 'Balão'],
  ['🥂', 'Brinde'], ['🍾', 'Espumante'], ['🍷', 'Vinho'], ['🍻', 'Cerveja'],
  ['🍰', 'Bolo'], ['🎂', 'Bolo de aniversário'], ['🍫', 'Chocolate'], ['🍬', 'Bala'],
  ['🍗', 'Coxa de frango'], ['🍖', 'Carne'], ['🥘', 'Panela'], ['🍝', 'Macarrão'],
  ['🥗', 'Salada'], ['🍕', 'Pizza'], ['🍇', 'Uva'], ['🍍', 'Abacaxi'],
  ['🎶', 'Música'], ['💃', 'Dança'], ['🕺', 'Dançarino'], ['📸', 'Foto'],
  // Reação
  ['😀', 'Sorriso'], ['😂', 'Chorando de rir'], ['🤣', 'Rolando de rir'], ['😊', 'Feliz'],
  ['😍', 'Apaixonado'], ['🥰', 'Carinho'], ['😘', 'Beijo'], ['😉', 'Piscadinha'],
  ['😎', 'Óculos escuros'], ['🤩', 'Maravilhado'], ['🤔', 'Pensando'], ['🤫', 'Segredo'],
  ['😮', 'Surpreso'], ['😅', 'Ufa'], ['😢', 'Triste'], ['🙏', 'Por favor'],
  ['👏', 'Palmas'], ['🙌', 'Comemorando'], ['👍', 'Joinha'], ['👋', 'Tchau'],
  ['🤗', 'Abraço'], ['❤️', 'Coração'], ['💚', 'Coração verde'], ['🔥', 'Fogo'],
];
