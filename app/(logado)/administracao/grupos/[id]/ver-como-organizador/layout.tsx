import Link from '@/components/link';
import { exigirLeituraDoGrupo } from '@/lib/admin/ver-como';
import { registrarVerComoOrganizador } from '@/lib/dados/admin/ver-como-organizador';
import { CabecalhoDoGrupo } from '@/components/abas-do-grupo';
import { SomenteLeitura } from '@/components/somente-leitura';
import { rota } from '@/lib/rotas';

/**
 * "Ver como organizador" (spec 0003, seção 17): o grupo como quem organiza vê, só para leitura
 * do administrador, sem entrar na conta de ninguém. A faixa fica presa no topo; o cabeçalho e
 * as abas são os do grupo (Início, Mural, Turma e a engrenagem de Organizar). Fora daqui: chat,
 * Quem tirei, mensagens anônimas, listas de desejos e qualquer par.
 */
export default async function LayoutVerComoOrganizador({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { visao, grupo } = await exigirLeituraDoGrupo(id);
  await registrarVerComoOrganizador(visao.eu, id);
  const situacao = grupo.situacao === 'bloqueado' ? ' O grupo está bloqueado pela administração.' : grupo.situacao === 'suspenso' ? ' O grupo está suspenso pela administração.' : '';
  return (
    <SomenteLeitura grupoId={id}>
      <div className="faixa-restricao faixa-leitura-admin" role="status">
        <p>
          Você está vendo este grupo como o organizador vê, só para leitura.{situacao}{' '}
          <Link className="link" href={rota.adminGrupo(id)}>Voltar para a administração</Link>
        </p>
      </div>
      <CabecalhoDoGrupo grupoId={id} nome={grupo.nome} organizo status={grupo.status} participo={false} recadosNovos={0} portaFechada={false} />
      {children}
    </SomenteLeitura>
  );
}
