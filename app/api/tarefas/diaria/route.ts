/**
 * Tarefa diária, chamada pelo agendamento da Vercel (vercel.json, `schedules`).
 * Rota pública protegida pelo segredo CRON_SECRET, conferido em tempo constante.
 * Sem CRON_SECRET configurado, a tarefa fica desligada: a rota responde 503 a todos.
 */
import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { sql } from '@/lib/db';
import { rodarTarefaDiaria } from '@/lib/dados/tarefa-diaria';
import { hojeEmSaoPaulo } from '@/lib/servicos/datas';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

function autorizado(req: Request, segredo: string): boolean {
  const recebido = createHash('sha256').update(req.headers.get('authorization') ?? '').digest();
  const esperado = createHash('sha256').update(`Bearer ${segredo}`).digest();
  return timingSafeEqual(recebido, esperado);
}

export async function GET(req: Request) {
  if (!env.CRON_SECRET) return new NextResponse(null, { status: 503 });
  if (!autorizado(req, env.CRON_SECRET)) return new NextResponse(null, { status: 401 });
  const inicio = Date.now();
  try {
    const relatorio = await rodarTarefaDiaria(hojeEmSaoPaulo());
    console.info('[tarefa-diaria]', JSON.stringify({ ...relatorio, ms: Date.now() - inicio }));
    return NextResponse.json({ ok: true, ...relatorio });
  } catch (e) {
    console.error('[tarefa-diaria] falhou', e instanceof Error ? e.message : e);
    await sql`insert into public.auditoria (usuario_id, acao, alvo) values (null, 'tarefa.diaria.falhou', null)`.catch(() => undefined);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
