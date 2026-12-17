import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { contarRecadosNovos, jaAbriuAPorta, sorteioAtivo } from '@/lib/dados/membros';
import { CabecalhoDoGrupo } from '@/components/abas-do-grupo';
import { MenuDeOpcoes } from '@/components/menu-de-opcoes';
import { sairDoGrupo } from '@/actions/membros';

/**
 * Casco do grupo: o cabeçalho com o nome, a engrenagem de Organizar (só quem organiza) e as
 * cinco abas. Faz a mesma checagem das páginas antes de ler qualquer dado do grupo: quem não é
 * membro recebe 404 (exigirMembro chama notFound). Sem loading.tsx nem Suspense aqui, para o
 * 404 não virar 200 com a resposta já começada.
 */
export default async function LayoutDoGrupo({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ehUuid(id)) notFound();
  const { sessao, membro } = await exigirMembro(id);
  const grupo = await lerGrupo(id);
  if (!grupo) notFound();
  const organizo = membro.papel === 'organizador';
  const participo = membro.participaSorteio;
  const [recadosNovos, sorteio] = await Promise.all([contarRecadosNovos(id, sessao.usuarioId), sorteioAtivo(id)]);
  // Só a própria porta (regra 2): diz se a pessoa já abriu, nada sobre o par.
  const abri = sorteio && participo ? await jaAbriuAPorta(sorteio.sorteioId, sessao.usuarioId) : null;

  const acoes = !organizo && grupo.status !== 'sorteado' ? (
    <MenuDeOpcoes rotulo="Opções do grupo" itens={[{
      rotulo: 'Sair do grupo', perigo: true,
      confirmar: {
        acao: sairDoGrupo, campos: { grupoId: id }, titulo: 'Sair do grupo?', botao: 'Sair do grupo', enviando: 'Saindo',
        texto: <p>Sua lista de desejos neste grupo é apagada. Seus recados ficam no mural.</p>,
      },
    }]} />
  ) : null;

  return (
    <>
      <CabecalhoDoGrupo
        grupoId={id}
        nome={grupo.nome}
        organizo={organizo}
        status={grupo.status}
        participo={participo}
        recadosNovos={recadosNovos}
        portaFechada={grupo.status === 'sorteado' && abri === false}
        acoes={acoes}
      />
      {children}
    </>
  );
}
