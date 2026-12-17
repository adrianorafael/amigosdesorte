import type { Metadata } from 'next';
import { exigirAdmin } from '@/lib/acesso';
import { MenuAdmin } from '@/components/admin/menu-admin';

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Área de administração (spec 0003). Sem o papel confirmado no Supabase Auth, 404. */
export default async function LayoutAdministracao({ children }: { children: React.ReactNode }) {
  const { ehDono } = await exigirAdmin();
  return (
    <div className="area-admin">
      <div className="wrap">
        <MenuAdmin ehDono={ehDono} />
      </div>
      {children}
    </div>
  );
}
