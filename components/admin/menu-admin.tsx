'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { ehCaminhoDeLeitura, rota } from '@/lib/rotas';

/** Menu fixo da área de administração. Equipe só aparece para o dono. Some em "Ver como organizador", que tem a própria faixa. */
export function MenuAdmin({ ehDono }: { ehDono: boolean }) {
  const caminho = usePathname();
  if (ehCaminhoDeLeitura(caminho)) return null;
  const itens: [string, string][] = [
    [rota.painelAdmin(), 'Painel'],
    [rota.atendimentos(), 'Atendimentos'],
    [rota.adminUsuarios(), 'Usuários'],
    [rota.adminGrupos(), 'Grupos'],
    [rota.adminAuditoria(), 'Auditoria'],
  ];
  if (ehDono) itens.push([rota.adminEquipe(), 'Equipe']);
  return (
    <nav className="menu-admin" aria-label="Administração">
      <ul>
        {itens.map(([href, texto]) => {
          const on = href === rota.painelAdmin() ? caminho === href : caminho === href || caminho.startsWith(href + '/');
          return (
            <li key={href}>
              <Link href={href} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined}>{texto}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
