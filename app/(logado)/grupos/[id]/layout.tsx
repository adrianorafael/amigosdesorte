import { notFound } from 'next/navigation';
import { exigirMembro, ehUuid } from '@/lib/acesso';
import { lerGrupo } from '@/lib/dados/grupos';
import { contarRecadosNovos, jaAbriuAPorta, sorteioAtivo } from '@/lib/dados/membros';
import { CabecalhoDoGrupo } from '@/components/abas-do-grupo';
import { MenuDeOpcoes, type ItemDoMenu } from '@/components/menu-de-opcoes';
import { itemDeDenuncia } from '@/components/denuncia-no-menu';
import { sairDoGrupo } from '@/actions/membros';
import { FaixaDoGrupoSuspenso } from '@/components/faixa-do-grupo';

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

  // Ações do grupo no ⋮ do cabeçalho: denunciar (quem não organiza) e sair (antes do sorteio).
  const itens: ItemDoMenu[] = [];
  if (!organizo) {
    itens.push(itemDeDenuncia({ tipo: 'grupo', oQue: 'o grupo', campos: { grupoId: id } }));
    if (grupo.capaTipo === 'foto') itens.push(itemDeDenuncia({ tipo: 'capa', oQue: 'a capa', campos: { grupoId: id } }));
    if (grupo.status !== 'sorteado') {
      itens.push({
        rotulo: 'Sair do grupo', perigo: true,
        confirmar: {
          acao: sairDoGrupo, campos: { grupoId: id }, titulo: 'Sair do grupo?', botao: 'Sair do grupo', enviando: 'Saindo',
          texto: <p>Sua lista de desejos neste grupo é apagada. Seus posts ficam no mural.</p>,
        },
      });
    }
  }
  const acoes = itens.length ? <MenuDeOpcoes rotulo="Opções do grupo" itens={itens} /> : null;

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
      {grupo.situacao === 'suspenso' && <FaixaDoGrupoSuspenso />}
      {children}
    </>
  );
}
