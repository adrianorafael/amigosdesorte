/**
 * Os emojis do menu (chat e, depois, mural). Só emojis simples, do Unicode 11 ou anterior,
 * sem tom de pele nem combinação com ZWJ: aparecem iguais no Android 9+, iOS 12+, Windows 10+
 * e macOS 10.14+. O nome é o rótulo acessível do botão.
 */
export const EMOJIS: readonly (readonly [string, string])[] = [
  ['😀', 'sorrindo'], ['😂', 'chorando de rir'], ['😅', 'rindo de nervoso'], ['😊', 'sorriso tímido'],
  ['😉', 'piscando'], ['😍', 'apaixonado'], ['🥰', 'cheio de amor'], ['😘', 'mandando beijo'],
  ['🤩', 'maravilhado'], ['😎', 'de óculos escuros'], ['🥳', 'festejando'], ['🤔', 'pensando'],
  ['🤫', 'segredo'], ['🤭', 'mão na boca'], ['🤐', 'boca fechada'], ['👀', 'olhos'],
  ['😮', 'surpreso'], ['😢', 'chorando'], ['😴', 'dormindo'], ['🙏', 'por favor'],
  ['👏', 'palmas'], ['👍', 'joinha'], ['👋', 'tchau'], ['🤝', 'aperto de mão'],
  ['💪', 'força'], ['🙌', 'viva'], ['❤️', 'coração vermelho'], ['💚', 'coração verde'],
  ['💛', 'coração amarelo'], ['💜', 'coração roxo'], ['🎁', 'presente'], ['🎄', 'árvore de Natal'],
  ['🎅', 'Papai Noel'], ['🤶', 'Mamãe Noel'], ['⛄', 'boneco de neve'], ['❄️', 'floco de neve'],
  ['🌟', 'estrela brilhante'], ['✨', 'brilhos'], ['🔔', 'sino'], ['🎉', 'festa'],
  ['🎊', 'confete'], ['🥂', 'brinde'], ['🍾', 'champanhe'], ['🍰', 'bolo'],
  ['🍫', 'chocolate'], ['🍪', 'biscoito'], ['🧦', 'meias'], ['🎶', 'música'],
];
