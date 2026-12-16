/** Validação do formulário de criar e editar grupo (spec 2.7, limites exatos). */
import { z } from 'zod';
import { ARTES } from '@/components/porta';
import { hojeEmSaoPaulo, somarDias } from '@/lib/servicos/datas';

/** "100", "100,00", "R$ 89,90" viram centavos; vazio vira null. */
export function reaisParaCentavos(texto: string): number | null | 'invalido' {
  const limpo = texto.replace(/r\$|\s/gi, '').replace(/\./g, '').replace(',', '.');
  if (!limpo) return null;
  if (!/^\d{1,5}(\.\d{1,2})?$/.test(limpo)) return 'invalido';
  return Math.round(Number(limpo) * 100);
}

const vazioParaNulo = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

export function esquemaGrupo(minimoLimite: number) {
  const hoje = hojeEmSaoPaulo();
  const maxData = somarDias(hoje, 548);
  return z.object({
    nome: z.string().trim().min(3, 'Dê um nome com pelo menos 3 letras.').max(60, 'Use até 60 caracteres.'),
    descricao: z.string().trim().max(300, 'Use até 300 caracteres.'),
    capaArte: z.enum(ARTES, { error: 'Escolha uma das capas.' }),
    limite: z.coerce
      .number({ error: 'Diga quantas pessoas cabem.' })
      .int('Use um número inteiro.')
      .min(minimoLimite, minimoLimite > 3 ? `Já tem ${minimoLimite} pessoas no grupo. O limite não pode ficar abaixo disso.` : 'O grupo precisa de pelo menos 3 pessoas.')
      .max(200, 'O limite é de 200 pessoas.'),
    dataTroca: z.preprocess(
      vazioParaNulo,
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')
        .refine((d) => d >= hoje, 'A troca não pode ser numa data que já passou.')
        .refine((d) => d <= maxData, 'Escolha uma data nos próximos 18 meses.')
        .nullable(),
    ),
    valor: z
      .string()
      .transform((v, ctx) => {
        const c = reaisParaCentavos(v);
        if (c === 'invalido' || (c !== null && (c < 100 || c > 1000000))) {
          ctx.addIssue({ code: 'custom', message: 'Use um valor entre R$ 1 e R$ 10.000.' });
          return z.NEVER;
        }
        return c;
      }),
    local: z.preprocess(vazioParaNulo, z.string().trim().max(120, 'Use até 120 caracteres.').nullable()),
    organizadorParticipa: z.boolean(),
    evitarParAnterior: z.boolean(),
  });
}

export type DadosGrupo = z.infer<ReturnType<typeof esquemaGrupo>>;

export function lerFormularioGrupo(dados: FormData) {
  return {
    nome: String(dados.get('nome') ?? ''),
    descricao: String(dados.get('descricao') ?? ''),
    capaArte: String(dados.get('capaArte') ?? 'laco'),
    limite: String(dados.get('limite') ?? ''),
    dataTroca: String(dados.get('dataTroca') ?? ''),
    valor: String(dados.get('valor') ?? ''),
    local: String(dados.get('local') ?? ''),
    organizadorParticipa: dados.get('organizadorParticipa') === 'sim',
    evitarParAnterior: dados.get('evitarParAnterior') === 'sim',
  };
}
