import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirAdmin } from '@/lib/acesso';
import { lerPainel } from '@/lib/dados/admin/painel';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Painel da administração' };

function quando(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(d);
}

/** RF-200: o que pede atenção. Números exatos da fila de trabalho, nenhuma métrica de uso. */
export default async function Painel() {
  await exigirAdmin();
  const p = await lerPainel();
  const cartoes: { titulo: string; valor: string; detalhe?: string; href?: string }[] = [
    { titulo: 'Denúncias abertas', valor: String(p.denunciasAbertas), href: rota.atendimentosFiltro('denuncias', 'abertos') },
    {
      titulo: 'Atendimentos abertos',
      valor: String(p.atendimentosAbertos),
      detalhe: p.lgpdPertoDoPrazo ? `${p.lgpdPertoDoPrazo} da LGPD perto do prazo de 15 dias` : undefined,
      href: rota.atendimentos(),
    },
    { titulo: 'Medidas valendo', valor: String(p.medidasAtivas) },
    { titulo: 'Pedidos de revisão', valor: String(p.revisoesPendentes) },
    {
      titulo: 'Tarefa diária',
      valor: p.tarefaDiaria ? (p.tarefaDiaria.ok ? 'Rodou' : 'Falhou') : 'Ainda não rodou',
      detalhe: p.tarefaDiaria ? quando(p.tarefaDiaria.em) : undefined,
    },
  ];
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Painel</h1>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem participantes, pares do sorteio nem conversas.</p>
      </div>
      <div className="sheet">
        <div className="wrap">
          <ul className="cartoes-admin">
            {cartoes.map((c) => (
              <li key={c.titulo} className="cartao">
                <p className="sub">{c.titulo}</p>
                <p className="valor">{c.href ? <Link className="link" href={c.href}>{c.valor}</Link> : c.valor}</p>
                {c.detalhe && <p className="sub">{c.detalhe}</p>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
