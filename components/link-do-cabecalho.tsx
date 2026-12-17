'use client';
import Link from '@/components/link';
import { usePathname } from 'next/navigation';

/** Link da barra que se marca como atual (classe on e aria-current) pela rota. */
export function LinkDoCabecalho({
  href,
  prefixos = [href],
  className = '',
  children,
  ...resto
}: {
  href: string;
  prefixos?: string[];
  className?: string;
  children: React.ReactNode;
  'aria-label'?: string;
}) {
  const caminho = usePathname();
  const on = prefixos.some((p) => caminho === p || caminho.startsWith(p + '/'));
  return (
    <Link href={href} transitionTypes={['nav-fade']} className={[className, on ? 'on' : ''].filter(Boolean).join(' ') || undefined} aria-current={on ? 'page' : undefined} {...resto}>
      {children}
    </Link>
  );
}
