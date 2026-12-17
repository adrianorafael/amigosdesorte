/**
 * Validação de um item da lista de desejos (RN-23), a mesma para a lista dos adultos e para
 * a lista da criança no Amigos Kids (RN-64): título até 80, detalhes até 200, preço em reais
 * e link só https (sem esquema, ganha https:// sozinho).
 */
import { z } from 'zod';
import { reaisParaCentavos } from '@/lib/esquemas/grupo';
import { completarLink } from '@/lib/mascaras';

export const esquemaDesejo = z.object({
  titulo: z.string().trim().min(1, 'Escreva o que você quer ganhar.').max(80, 'Use até 80 caracteres.'),
  observacao: z.string().trim().max(200, 'Use até 200 caracteres.').transform((v) => v || null),
  preco: z.string().transform((v, ctx) => {
    const c = reaisParaCentavos(v);
    if (c === 'invalido' || (c !== null && c > 10000000)) {
      ctx.addIssue({ code: 'custom', message: 'Use só números, como 59,90.' });
      return z.NEVER;
    }
    return c;
  }),
  link: z
    .string()
    .trim()
    .max(500, 'O link é longo demais.')
    .refine((v) => v === '' || /^https:\/\/[^\s]+$/i.test(v), 'Use um link seguro, que comece com https://')
    .transform((v) => v || null),
});

export type DadosDesejo = z.infer<typeof esquemaDesejo>;

/** Lê os quatro campos do formulário do desejo. */
export function lerDesejo(dados: FormData) {
  const t = (c: string) => String(dados.get(c) ?? '');
  return esquemaDesejo.safeParse({ titulo: t('titulo'), observacao: t('observacao'), preco: t('preco'), link: completarLink(t('link')) });
}
