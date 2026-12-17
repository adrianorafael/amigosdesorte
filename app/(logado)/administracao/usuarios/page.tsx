import type { Metadata } from 'next';
import { exigirAdmin } from '@/lib/acesso';
import { FormAdmin } from '@/components/admin/form-admin';
import { CamposDaConsulta } from '@/components/admin/campos';
import { consultarPessoa } from '@/actions/admin-usuarios';

export const metadata: Metadata = { title: 'Usuários' };

/** RF-202: consulta por e-mail exato ou id, com motivo. Nunca por nome. */
export default async function Usuarios() {
  await exigirAdmin();
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Usuários</h1>
        <p className="cap" style={{ marginTop: 8 }}>Aqui não aparecem participantes, pares do sorteio nem conversas.</p>
      </div>
      <div className="sheet">
        <div className="wrap miolo">
          <p>Digite o e-mail exato ou o id da conta. Não buscamos por nome nem por pedaço do e-mail. Toda consulta fica registrada com o motivo.</p>
          <FormAdmin acao={consultarPessoa} botao="Abrir a ficha" enviando="Consultando">
            <CamposDaConsulta />
          </FormAdmin>
        </div>
      </div>
    </>
  );
}
