/** Texto de cada aviso (spec 2.8). Nunca traz par de sorteio nem quem escreveu mensagem. */
import type { AvisoLido } from '@/lib/dados/avisos';
import { rota } from '@/lib/rotas';
import { formatarData, hojeEmSaoPaulo } from '@/lib/servicos/datas';
import { USUARIO_DESCONHECIDO } from '@/lib/texto-do-mural';

/**
 * Quem fez a ação do aviso não é mais do grupo (spec 0001, RN-17a): o aviso mostra "Usuário
 * desconhecido" e perde o id, então o link da conversa vira o link do chat do grupo.
 */
export function semAutor(dados: AvisoLido['dados']): AvisoLido['dados'] {
  const resto = Object.fromEntries(Object.entries(dados).filter(([chave]) => chave !== 'de'));
  return { ...resto, apelido: USUARIO_DESCONHECIDO };
}

/**
 * Monta a frase e o link de um aviso.
 *
 * @returns `link` nulo quando o grupo não existe mais ou a pessoa saiu dele.
 */
export function textoDoAviso(a: AvisoLido): { texto: string; link: string | null } {
  const g = String(a.dados.grupo ?? 'seu grupo');
  const link = a.grupoId ? rota.grupo(a.grupoId) : null;
  const mural = a.grupoId ? rota.mural(a.grupoId) : null;
  switch (a.tipo) {
    case 'membro_entrou':
      return { texto: `${a.dados.apelido ?? 'Alguém'} entrou em ${g}.`, link };
    case 'grupo_cheio':
      return { texto: `${g} encheu. Se quiser chamar mais gente, aumente o limite do grupo.`, link };
    case 'sorteio_feito':
      return { texto: `O sorteio de ${g} saiu. Veja quem você tirou.`, link: a.grupoId ? rota.quemTirei(a.grupoId) : null };
    case 'sorteio_refeito':
      return { texto: `O sorteio de ${g} foi feito de novo (sorteio ${a.dados.numero}). O nome que você tirou antes não vale mais: veja quem você tirou agora.`, link: a.grupoId ? rota.quemTirei(a.grupoId) : null };
    case 'sorteio_desfeito':
      return { texto: `O sorteio número ${a.dados.numero} de ${g} foi desfeito. O nome que você tirou não vale mais. Espere o próximo sorteio.`, link };
    case 'mensagem_anonima':
      return a.dados.lado === 'de-quem-me-tirou'
        ? { texto: `Seu amigo secreto te escreveu em ${g}.`, link: a.grupoId ? rota.deQuemMeTirou(a.grupoId) : null }
        : { texto: `${a.dados.apelido ?? 'Quem você tirou'} respondeu em ${g}.`, link: a.grupoId ? rota.paraQuemTirei(a.grupoId) : null };
    case 'mensagem_privada':
      return {
        texto: `${a.dados.apelido ?? 'Alguém do grupo'} te mandou mensagem em ${g}.`,
        link: a.grupoId && typeof a.dados.de === 'string' ? rota.conversaPrivada(a.grupoId, a.dados.de) : a.grupoId ? rota.mensagens(a.grupoId) : null,
      };
    case 'removido':
      return { texto: `Quem organiza ${g} tirou você do grupo.`, link: null };
    case 'organizacao_transferida':
      return { texto: `Agora você organiza ${g}.`, link };
    case 'grupo_excluido':
      return { texto: `${g} foi excluído por quem organizava.`, link: null };
    case 'grupo_reaberto':
      return { texto: `${g} começou. Quem organizou o do ano passado está chamando a turma de novo.`, link: a.dados.codigo ? rota.convite(String(a.dados.codigo)) : null };
    case 'lembrete_lista':
      return { texto: `Sua lista de desejos em ${g} está vazia. Quem te tirar vai agradecer uma dica.`, link: a.grupoId ? rota.listaDeDesejos(a.grupoId) : null };
    case 'lembrete_sortear':
      return { texto: `A troca de ${g} está chegando. Que tal fazer o sorteio?`, link };
    case 'lembrete_porta':
      return { texto: `Você ainda não viu quem tirou em ${g}.`, link: a.grupoId ? rota.quemTirei(a.grupoId) : null };
    case 'lembrete_troca':
      return { texto: `Faltam 3 dias para a troca de ${g}. Já comprou o presente?`, link };
    case 'conta_restrita': {
      const ate = typeof a.dados.ate === 'string' ? formatarData(hojeEmSaoPaulo(new Date(a.dados.ate))) : null;
      return {
        texto: ate
          ? `Sua conta foi suspensa até ${ate}. Você vê seus grupos e seus avisos, mas não muda nada. Se acha que foi engano, use o Fale conosco.`
          : 'Sua conta foi suspensa. Você vê seus grupos e seus avisos, mas não muda nada. Se acha que foi engano, use o Fale conosco.',
        link: rota.faleConosco(),
      };
    }
    case 'conta_bloqueada': {
      const ate = typeof a.dados.ate === 'string' ? formatarData(hojeEmSaoPaulo(new Date(a.dados.ate))) : null;
      return {
        texto: ate
          ? `Sua conta foi bloqueada até ${ate}. Se acha que foi engano, use o Fale conosco.`
          : 'Sua conta foi bloqueada. Se acha que foi engano, use o Fale conosco.',
        link: rota.faleConosco(),
      };
    }
    case 'conta_desbloqueada':
      return { texto: 'Sua conta foi desbloqueada. Você já pode usar o site de novo.', link: rota.grupos() };
    case 'conta_reativada':
      return { texto: 'Sua conta foi reativada. Você já pode mudar e escrever no site de novo.', link: rota.grupos() };
    case 'alerta_administracao':
      return { texto: 'Uma conta da equipe chegou ao limite de ações da administração. Confira a auditoria.', link: rota.adminAuditoria() };
    case 'atendimento_respondido':
      return { texto: `Respondemos o seu atendimento nº ${a.dados.numero ?? ''}.`, link: rota.faleConosco() };
    case 'kids_ligado':
      return { texto: `${g} agora tem Amigos Kids. Cadastre as crianças da sua casa.`, link: a.grupoId ? rota.amigosKids(a.grupoId) : null };
    case 'kids_desligado':
      return { texto: `O Amigos Kids de ${g} foi desligado. As crianças cadastradas e os dados delas foram apagados.`, link };
    case 'kids_convite_responsavel':
      return {
        texto: a.convitePendente
          ? `${a.dados.apelido ?? 'Alguém do grupo'} quer dividir com você o cuidado de ${a.crianca ?? 'uma criança'} no Amigos Kids de ${g}.`
          : `${a.dados.apelido ?? 'Alguém do grupo'} convidou você para dividir o cuidado de ${a.crianca ?? 'uma criança'} em ${g}. Esse convite já foi respondido ou cancelado.`,
        link: a.grupoId ? rota.amigosKids(a.grupoId) : null,
      };
    case 'kids_convite_aceito':
      return {
        texto: `${a.dados.apelido ?? 'A pessoa convidada'} aceitou dividir com você o cuidado de ${a.crianca ?? 'uma criança sua'} em ${g}.`,
        link: linkDaCrianca(a),
      };
    case 'kids_convite_recusado':
      return {
        texto: `${a.dados.apelido ?? 'A pessoa convidada'} recusou o convite para cuidar de ${a.crianca ?? 'uma criança sua'} em ${g}.`,
        link: linkDaCrianca(a),
      };
    case 'kids_sorteio_feito':
      return { texto: `O sorteio do Amigos Kids de ${g} saiu. Veja quem cada criança sua tirou.`, link: a.grupoId ? rota.amigosKids(a.grupoId) : null };
    case 'kids_sorteio_refeito':
      return { texto: `O sorteio do Amigos Kids de ${g} foi feito de novo (sorteio ${a.dados.numero}). O nome que cada criança tirou antes não vale mais: veja quem ela tirou agora.`, link: a.grupoId ? rota.amigosKids(a.grupoId) : null };
    case 'kids_sorteio_desfeito':
      return { texto: `O sorteio número ${a.dados.numero} do Amigos Kids de ${g} foi desfeito. O nome que cada criança tirou não vale mais. Espere o próximo sorteio.`, link: a.grupoId ? rota.amigosKids(a.grupoId) : null };
    case 'kids_crianca_removida':
      return { texto: `Quem organiza ${g} tirou uma criança sua do Amigos Kids.`, link: a.grupoId ? rota.amigosKids(a.grupoId) : null };
    case 'todos_entraram':
      return { texto: `Todo mundo da sua lista de celulares já entrou em ${g}. Está na hora de fazer o sorteio.`, link };
    // Spec 0006, RN-261: no sino pode ir o apelido de quem fez; o texto do post nunca vai.
    case 'mural_post':
      return { texto: `${a.dados.apelido ?? 'Alguém'} postou no mural de ${g}.`, link: mural };
    case 'mural_mencao':
      return { texto: `${a.dados.apelido ?? 'Alguém'} marcou você no mural de ${g}.`, link: mural };
    case 'mural_comentario':
      return { texto: `${a.dados.apelido ?? 'Alguém'} comentou o seu post no mural de ${g}.`, link: mural };
    case 'mural_curtida':
      return { texto: `${a.dados.apelido ?? 'Alguém'} curtiu o seu post no mural de ${g}.`, link: mural };
    case 'mural_fixado':
      return { texto: `Quem organiza ${g} fixou um post no topo do mural.`, link: mural };
    // Spec 0003, seção 16: o motivo fica só na administração.
    case 'grupo_bloqueado':
      return { texto: `A administração bloqueou ${g}. Por enquanto ninguém entra no grupo.`, link: a.grupoId ? rota.avisoDoGrupo(a.grupoId) : null };
    case 'grupo_desbloqueado':
      return { texto: `${g} foi desbloqueado e voltou ao normal.`, link };
    case 'grupo_suspenso':
      return { texto: `A administração suspendeu ${g}. O grupo fica só para leitura por enquanto.`, link: a.grupoId ? rota.avisoDoGrupo(a.grupoId) : null };
    case 'grupo_reativado':
      return { texto: `${g} foi reativado. Dá para postar, mandar mensagem e organizar de novo.`, link };
    default:
      // Tipo gravado por uma versão mais nova do site (por exemplo, depois de voltar uma
      // publicação): a tela de avisos não quebra.
      return { texto: `Tem novidade em ${g}.`, link };
  }
}

/** A ficha da criança do aviso, se ela ainda existe; senão, o início do Amigos Kids. */
function linkDaCrianca(a: AvisoLido): string | null {
  if (!a.grupoId) return null;
  return a.crianca && typeof a.dados.crianca_id === 'string' ? rota.crianca(a.grupoId, a.dados.crianca_id) : rota.amigosKids(a.grupoId);
}
