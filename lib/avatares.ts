/**
 * Os avatares do site (spec 0005, seção 4): 32 desenhos de objetos, sem rosto, bicho, marca
 * nem texto. A pessoa escolhe um pela chave; nenhuma imagem é enviada por ninguém (RN-251).
 * A mesma lista está no `check` de `perfis.avatar` e `kids_criancas.avatar`
 * (a última migração que amplia o check: `supabase/migrations/20261218000055_mais_avatares.sql`), e `tests/unit/avatar.test.ts`
 * confere que as duas batem. Desenho novo é migração de expandir mais o desenho em
 * `components/avatares/desenhos.tsx`.
 */
export const AVATARES = [
  { chave: 'gorro', nome: 'Gorro de Natal' },
  { chave: 'presente', nome: 'Pacote de presente' },
  { chave: 'bola-futebol', nome: 'Bola de futebol' },
  { chave: 'bola-basquete', nome: 'Bola de basquete' },
  { chave: 'raquete', nome: 'Raquete de tênis' },
  { chave: 'carro-corrida', nome: 'Carro de corrida' },
  { chave: 'violao', nome: 'Violão' },
  { chave: 'fone', nome: 'Fone de ouvido' },
  { chave: 'controle', nome: 'Controle de videogame' },
  { chave: 'skate', nome: 'Skate' },
  { chave: 'bicicleta', nome: 'Bicicleta' },
  { chave: 'prancha', nome: 'Prancha de surfe' },
  { chave: 'pipa', nome: 'Pipa' },
  { chave: 'camera', nome: 'Câmera fotográfica' },
  { chave: 'livro', nome: 'Livro' },
  { chave: 'xicara', nome: 'Xícara de café' },
  { chave: 'sino', nome: 'Sino de Natal' },
  { chave: 'estrela', nome: 'Estrela' },
  { chave: 'bengala', nome: 'Bengala doce' },
  { chave: 'meia', nome: 'Meia de Natal' },
  { chave: 'pinheiro', nome: 'Pinheirinho' },
  { chave: 'foguete', nome: 'Foguete' },
  { chave: 'pizza', nome: 'Fatia de pizza' },
  { chave: 'oculos-sol', nome: 'Óculos de sol' },
  { chave: 'batom', nome: 'Batom' },
  { chave: 'bolsa', nome: 'Bolsa' },
  { chave: 'salto', nome: 'Sapato de salto' },
  { chave: 'laco', nome: 'Laço de fita' },
  { chave: 'coroa', nome: 'Coroa' },
  { chave: 'flor', nome: 'Flor' },
  { chave: 'esmalte', nome: 'Vidro de esmalte' },
  { chave: 'espelho', nome: 'Espelho de mão' },
] as const;

export type ChaveAvatar = (typeof AVATARES)[number]['chave'];

const CHAVES: ReadonlySet<string> = new Set(AVATARES.map((a) => a.chave));

/** Se o valor é uma chave da lista fechada. Tudo o que vem do formulário passa por aqui. */
export function ehAvatar(valor: unknown): valor is ChaveAvatar {
  return typeof valor === 'string' && CHAVES.has(valor);
}

/** O nome acessível do desenho ("Gorro de Natal"), para o botão da grade. */
export function nomeDoAvatar(chave: ChaveAvatar): string {
  return AVATARES.find((a) => a.chave === chave)!.nome;
}
