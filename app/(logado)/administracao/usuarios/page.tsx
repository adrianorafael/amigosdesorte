import type { Metadata } from 'next';
import { exigirAdmin } from '@/lib/acesso';
import { ListaDeUsuarios } from '@/components/admin/lista-de-usuarios';
import { carregarUsuarios } from '@/actions/admin-usuarios';

export const metadata: Metadata = { title: 'Usuários' };

/**
 * Spec 0003, seção 15: todas as contas, com contato, último login, estado e grupos. A busca
 * é pela pessoa (nome, apelido, e-mail ou celular), nunca por grupo, e não entra na URL.
 */
export default async function Usuarios() {
  await exigirAdmin();
  const inicial = await carregarUsuarios({ estado: null, busca: '', cursor: null });
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Usuários</h1>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem pares do sorteio nem conversas. Cada página aberta fica registrada na auditoria.</p>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          {inicial.ok
            ? <ListaDeUsuarios inicial={inicial.dados} />
            : <p className="alerta" role="alert">{inicial.erro}</p>}
        </div>
      </div>
    </>
  );
}
