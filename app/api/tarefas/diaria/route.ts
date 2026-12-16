/**
 * Tarefa diária, chamada pelo agendamento da Vercel (vercel.json, `schedules`).
 * Rota pública protegida pelo segredo CRON_SECRET, conferido em tempo constante.
 */
import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { rodarTarefaDiaria } from '@/lib/dados/tarefa-diaria';
import { hojeEmSaoPaulo } from '@/lib/servicos/datas';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

function autorizado(req: Request): boolean {
  const recebido = createHash('sha256').update(req.headers.get('authorization') ?? '').digest();
  const esperado = createHash('sha256').update(`Bearer ${env.CRON_SECRET}`).digest();
  return timingSafeEqual(recebido, esperado);
}

export async function GET(req: Request) {
  if (!autorizado(req)) return new NextResponse(null, { status: 401 });
  const inicio = Date.now();
  try {
    const relatorio = await rodarTarefaDiaria(hojeEmSaoPaulo());
    console.info('[tarefa-diaria]', JSON.stringify({ ...relatorio, ms: Date.now() - inicio }));
    return NextResponse.json({ ok: true, ...relatorio });
  } catch (e) {
    console.error('[tarefa-diaria] falhou', e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
