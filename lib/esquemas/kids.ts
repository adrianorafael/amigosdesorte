/** Validação da ficha da criança no Amigos Kids (spec 0002, RN-51). */
import { z } from 'zod';
import { IDADE_MAXIMA_ANOS, MESES_MAXIMO } from '@/lib/servicos/kids';

/** Nome em texto puro: letras, espaço, hífen e apóstrofo; sem número nem símbolo. */
const NOME = /^[\p{L}][\p{L}\p{M}' -]*$/u;

export const esquemaCrianca = z
  .object({
    nome: z
      .string()
      .transform((v) => v.replace(/\s+/g, ' ').trim())
      .pipe(
        z
          .string()
          .min(2, 'Escreva como a criança é chamada, com pelo menos 2 letras.')
          .max(24, 'Use até 24 caracteres. Só o primeiro nome ou o apelido.')
          .regex(NOME, 'Use só letras. Sem número nem símbolo.'),
      ),
    idadeUnidade: z.enum(['meses', 'anos'], { error: 'Escolha anos ou meses.' }),
    idadeValor: z.coerce.number({ error: 'Diga a idade.' }).int('Use um número inteiro.'),
  })
  .superRefine((d, ctx) => {
    if (d.idadeUnidade === 'anos' && (d.idadeValor < 1 || d.idadeValor > IDADE_MAXIMA_ANOS)) {
      ctx.addIssue({
        code: 'custom',
        path: ['idadeValor'],
        message:
          d.idadeValor > IDADE_MAXIMA_ANOS
            ? 'O Amigos Kids é para crianças de até 12 anos. A partir dos 13, a pessoa entra no grupo com a própria conta.'
            : 'Para bebê com menos de 1 ano, use meses.',
      });
    }
    if (d.idadeUnidade === 'meses' && (d.idadeValor < 0 || d.idadeValor > MESES_MAXIMO)) {
      ctx.addIssue({ code: 'custom', path: ['idadeValor'], message: 'Use de 0 a 23 meses. A partir de 2 anos, use anos.' });
    }
  });

export type DadosCrianca = z.infer<typeof esquemaCrianca>;
