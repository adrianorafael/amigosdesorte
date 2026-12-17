/**
 * Fale conosco (spec 0003, fatia 1b): assuntos, pedidos da LGPD e a validação do
 * formulário. Puro, para o teste unitário.
 */
import { z } from 'zod';

export const ASSUNTOS = {
  conta: 'Problema na minha conta',
  lgpd: 'Meus dados (LGPD)',
  denuncia: 'Denunciar um grupo, post do mural ou mensagem',
  outro: 'Sugestão ou outro assunto',
} as const;
export type Assunto = keyof typeof ASSUNTOS;

export const PEDIDOS_LGPD = {
  acesso: 'Saber quais dados vocês têm sobre mim',
  correcao: 'Corrigir um dado',
  exclusao: 'Apagar meus dados',
  portabilidade: 'Levar meus dados para outro lugar',
  revogar_consentimento: 'Retirar um consentimento',
} as const;
export type PedidoLgpd = keyof typeof PEDIDOS_LGPD;

/** Sem login só dá para falar da conta e dos dados: o resto precisa de quem escreve. */
export const ASSUNTOS_SEM_LOGIN: readonly Assunto[] = ['conta', 'lgpd'];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function esquemaAtendimento(logado: boolean) {
  return z
    .object({
      assunto: z.enum(Object.keys(ASSUNTOS) as [Assunto], { error: 'Escolha o assunto.' }),
      pedidoLgpd: z.string(),
      texto: z.string().trim().min(10, 'Conte um pouco mais, com pelo menos 10 letras.').max(2000, 'Use até 2.000 caracteres.'),
      codigo: z.string().trim().max(20, 'O código do convite tem até 20 caracteres.'),
      email: z.string().trim().max(254, 'Use até 254 caracteres.'),
    })
    .superRefine((v, ctx) => {
      if (!logado && !ASSUNTOS_SEM_LOGIN.includes(v.assunto)) {
        ctx.addIssue({ code: 'custom', path: ['assunto'], message: 'Para esse assunto, entre na sua conta antes.' });
      }
      if (v.assunto === 'lgpd' && !(v.pedidoLgpd in PEDIDOS_LGPD)) {
        ctx.addIssue({ code: 'custom', path: ['pedidoLgpd'], message: 'Escolha o que você quer fazer com os seus dados.' });
      }
      if (!logado && !EMAIL.test(v.email)) {
        ctx.addIssue({ code: 'custom', path: ['email'], message: 'Escreva um e-mail para a gente responder.' });
      }
    });
}
