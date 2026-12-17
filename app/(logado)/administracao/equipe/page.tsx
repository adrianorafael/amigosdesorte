import type { Metadata } from 'next';
import { exigirDono } from '@/lib/acesso';
import { listarEquipe } from '@/lib/dados/admin/usuarios';
import { FormAdmin } from '@/components/admin/form-admin';
import { MenuDeOpcoes } from '@/components/menu-de-opcoes';
import { CampoMotivo } from '@/components/admin/campos';
import { darPapelDeAdministrador, tirarPapelDeAdministrador } from '@/actions/admin-equipe';
import { TETO_DA_EQUIPE } from '@/lib/servicos/administracao';

export const metadata: Metadata = { title: 'Equipe' };

/** RN-224: só o dono vê. Dar e tirar o papel, com motivo e auditoria. */
export default async function Equipe() {
  await exigirDono();
  const equipe = await listarEquipe();
  const outros = equipe.filter((m) => !m.dono);
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <h1 className="slab h2">Equipe</h1>
        <p className="cap" style={{ marginTop: 8 }}>Até {TETO_DA_EQUIPE} pessoas além de você. Toda mudança fica na auditoria.</p>
      </div>
      <div className="sheet">
        <div className="wrap miolo secoes">
          <section aria-labelledby="t-quem">
            <h2 className="slab h3" id="t-quem">Quem administra</h2>
            <ul className="rows">
              {equipe.map((m) => (
                <li key={m.id} className="linha-com-opcoes">
                  <p><strong>{m.apelido ?? 'Sem apelido'}</strong>{m.dono ? ' · dono' : ''}</p>
                  {!m.dono && (
                    <MenuDeOpcoes rotulo={`Opções para ${m.apelido ?? 'esta pessoa'}`} itens={[
                      { rotulo: 'Tirar o papel', perigo: true, confirmar: {
                        acao: tirarPapelDeAdministrador, campos: { usuarioId: m.id },
                        titulo: `Tirar o papel de ${m.apelido ?? 'esta pessoa'}?`, botao: 'Tirar o papel', enviando: 'Tirando',
                        texto: (<><p>Vale na hora: a pessoa perde o acesso à administração e sai de todos os aparelhos.</p><CampoMotivo id={`tirar-${m.id}`} dica="De 10 a 500 caracteres. Fica na auditoria." /></>),
                      } },
                    ]} />
                  )}
                </li>
              ))}
            </ul>
          </section>
          {outros.length < TETO_DA_EQUIPE ? (
            <section aria-labelledby="t-dar" className="pilha">
              <h2 className="slab h3" id="t-dar">Chamar alguém para a equipe</h2>
              <p>A pessoa precisa ter entrado no site e concluído o cadastro. Quem é da equipe vê denúncias, atendimentos e fichas de pessoas, sempre com motivo e auditoria, e nunca vê pares do sorteio nem conversas.</p>
              <FormAdmin acao={darPapelDeAdministrador} botao="Dar o papel de administrador" enviando="Dando o papel" sucesso="Pronto. A pessoa vê a administração depois de sair e entrar de novo, ou em até 1 hora.">
                <div className="field">
                  <label className="label" htmlFor="equipe-email">E-mail exato da conta</label>
                  <input id="equipe-email" name="email" type="email" className="input" autoComplete="off" maxLength={254} required />
                </div>
                <CampoMotivo id="equipe-motivo" dica="De 10 a 500 caracteres. Fica na auditoria." />
              </FormAdmin>
            </section>
          ) : <p>A equipe está completa. Para chamar alguém, tire o papel de outra pessoa antes.</p>}
        </div>
      </div>
    </>
  );
}
