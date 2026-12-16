/** RN-39: baixa um JSON com os dados da própria pessoa. Limite de 5 por dia. */
import { NextResponse } from 'next/server';
import { lerSessao } from '@/lib/acesso';
import { exportarDados } from '@/lib/dados/conta';
import { consumir, DIA } from '@/lib/limite';

export async function GET() {
  const sessao = await lerSessao();
  if (!sessao) return new NextResponse('Entre na sua conta para baixar os seus dados.', { status: 401 });
  if (!(await consumir(`exportar:${sessao.usuarioId}`, 5, DIA))) {
    return new NextResponse('Você já baixou os seus dados 5 vezes hoje. Tente de novo amanhã.', { status: 429 });
  }
  const dados = await exportarDados(sessao.usuarioId, sessao.email);
  const dia = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(dados, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="amigos-de-sorte-meus-dados-${dia}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
