/** Todas as URLs do site saem daqui (R15): em português, kebab-case, sem query string. */
export const rota = {
  inicio: () => '/',
  comoFunciona: () => '/como-funciona',
  ajuda: () => '/ajuda',
  amigoOculto: () => '/amigo-oculto',
  termos: () => '/termos-de-uso',
  privacidade: () => '/politica-de-privacidade',
  entrar: () => '/entrar',
  entrarFalhou: () => '/entrar/nao-deu-certo',
  retornoDoLogin: () => '/autenticacao/retorno',
  concluirCadastro: () => '/concluir-cadastro',
  convite: (codigo: string) => `/convite/${codigo}`,
  capaDoConvite: (codigo: string) => `/convite/${codigo}/capa`,
  // Entrar pelo celular (spec 0004): só a partir do convite de um grupo com a opção ligada.
  entrarPeloCelular: (codigo: string) => `/convite/${codigo}/celular`,
  primeiroAcessoPeloCelular: (codigo: string) => `/convite/${codigo}/celular/primeiro-acesso`,
  pinDoCelular: (codigo: string) => `/convite/${codigo}/celular/pin`,
  entrarNoGrupo: () => '/entrar-no-grupo',
  grupos: () => '/grupos',
  /** O campo de código fica em Meus grupos; a âncora leva direto a ele (sem query string). */
  entrarComCodigo: () => '/grupos#campo-codigo',
  criarGrupo: () => '/criar-grupo',
  copiarGrupo: (id: string) => `/grupos/${id}/copiar`,
  grupo: (id: string) => `/grupos/${id}`,
  editarGrupo: (id: string) => `/grupos/${id}/editar`,
  participantes: (id: string) => `/grupos/${id}/participantes`,
  /** Spec 0005, RF-247: o perfil de uma pessoa na turma do grupo. */
  perfilNoGrupo: (id: string, pessoa: string) => `/grupos/${id}/participantes/${pessoa}`,
  casais: (id: string) => `/grupos/${id}/casais`,
  listaDeDesejos: (id: string) => `/grupos/${id}/lista-de-desejos`,
  quemTirei: (id: string) => `/grupos/${id}/quem-tirei`,
  // O chat não tem tela própria (vive na janela do balão). Estes endereços só redirecionam
  // para o início do grupo e abrem a janela na conversa certa (lib/abrir-chat.ts); um link
  // para eles, com JS, abre a janela sem navegar (components/link.tsx).
  mensagens: (id: string) => `/grupos/${id}/mensagens`,
  paraQuemTirei: (id: string) => `/grupos/${id}/mensagens/para-quem-tirei`,
  deQuemMeTirou: (id: string) => `/grupos/${id}/mensagens/de-quem-me-tirou`,
  conversaPrivada: (id: string, membroId: string) => `/grupos/${id}/mensagens/com/${membroId}`,
  capaDoGrupo: (id: string) => `/grupos/${id}/capa`,
  /** Grupo bloqueado ou suspenso pela administração: a página que explica (spec 0003, seção 16). */
  avisoDoGrupo: (id: string) => `/aviso-do-grupo/${id}`,
  mural: (id: string) => `/grupos/${id}/mural`,
  chamarATurma: (id: string) => `/grupos/${id}/chamar-a-turma`,
  organizacao: (id: string) => `/grupos/${id}/organizacao`,
  /** Spec 0004: a lista de celulares fica dentro de Organizar, como o resto do que só quem organiza faz. */
  celularesDoGrupo: (id: string) => `/grupos/${id}/organizacao/celulares`,
  amigosKids: (id: string) => `/grupos/${id}/amigos-kids`,
  cadastrarCrianca: (id: string) => `/grupos/${id}/amigos-kids/cadastrar-crianca`,
  crianca: (id: string, criancaId: string) => `/grupos/${id}/amigos-kids/${criancaId}`,
  editarCrianca: (id: string, criancaId: string) => `/grupos/${id}/amigos-kids/${criancaId}/editar`,
  listaDaCrianca: (id: string, criancaId: string) => `/grupos/${id}/amigos-kids/${criancaId}/lista-de-desejos`,
  /** Spec 0002, RF-090: quem a criança tirou, só para os responsáveis dela. */
  quemACriancaTirou: (id: string, criancaId: string) => `/grupos/${id}/amigos-kids/${criancaId}/quem-tirou`,
  kidsQuemNaoSeTira: (id: string) => `/grupos/${id}/amigos-kids/quem-nao-se-tira`,
  organizacaoKids: (id: string) => `/grupos/${id}/amigos-kids/organizacao`,
  avisos: () => '/avisos',
  // Também só redirecionam (para Meus grupos) e abrem a janela do chat na lista ou na nova mensagem.
  caixaDeMensagens: () => '/mensagens',
  novaMensagem: () => '/mensagens/nova',
  minhaConta: () => '/minha-conta',
  /** Spec 0006, RF-272: "O que avisar", as caixas de cada tipo de aviso. */
  avisosDaConta: () => '/minha-conta/avisos',
  /** Spec 0005, RF-254: a âncora leva direto à grade de avatares (sem query string). */
  avatarDaConta: () => '/minha-conta#avatar',
  /** Spec 0004, RN-243: celular obrigatório na conta completa, e a troca de número. */
  meuCelular: () => '/meu-celular',
  exportarDados: () => '/minha-conta/exportar-dados',
  /** Spec 0004, RF-241: o Google não ligou na conta de convidado. */
  completarContaFalhou: () => '/minha-conta/nao-deu-certo',
  contaExcluida: () => '/conta-excluida',
  denuncias: () => '/administracao/denuncias',
  // Administração (spec 0003). E-mail e código de convite nunca entram na URL.
  painelAdmin: () => '/administracao',
  adminUsuarios: () => '/administracao/usuarios',
  adminUsuario: (id: string) => `/administracao/usuarios/${id}`,
  /** Spec 0003, seção 16: lista de grupos (sem busca por nome), ficha e auditoria do grupo. */
  adminGrupos: () => '/administracao/grupos',
  adminGrupo: (id: string) => `/administracao/grupos/${id}`,
  adminAuditoriaDoGrupo: (id: string) => `/administracao/grupos/${id}/auditoria`,
  /**
   * Ver como organizador: o grupo como quem organiza vê, só para leitura do administrador.
   * Espelha Início, Turma, Mural, Organizar (casais, convite, celulares) e o Amigos Kids.
   */
  adminVerComo: (id: string) => `/administracao/grupos/${id}/ver-como-organizador`,
  adminVerComoTurma: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/turma`,
  adminVerComoMural: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/mural`,
  /** Os posts anteriores ao post `antesDe`, 20 por vez (sem query string). */
  adminVerComoMuralAntesDe: (id: string, antesDe: number) => `/administracao/grupos/${id}/ver-como-organizador/mural/antes-de/${antesDe}`,
  adminVerComoOrganizar: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/organizar`,
  adminVerComoCasais: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/organizar/casais`,
  adminVerComoConvite: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/organizar/convite`,
  adminVerComoCelulares: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/organizar/celulares`,
  adminVerComoKids: (id: string) => `/administracao/grupos/${id}/ver-como-organizador/amigos-kids`,
  adminAuditoria: () => '/administracao/auditoria',
  adminAuditoriaPagina: (n: number) => `/administracao/auditoria/pagina/${n}`,
  adminEquipe: () => '/administracao/equipe',
  atendimentos: () => '/administracao/atendimentos',
  atendimentosFiltro: (tipo: 'todos' | 'denuncias' | 'conta' | 'lgpd' | 'outros', situacao: 'abertos' | 'tratados') =>
    `/administracao/atendimentos/${tipo}/${situacao}`,
  atendimento: (id: number) => `/administracao/atendimentos/atendimento/${id}`,
  /** Endereço antigo; redireciona para /conta-bloqueada (spec 0003, seção 15). */
  contaSuspensa: () => '/conta-suspensa',
  contaBloqueada: () => '/conta-bloqueada',
  sessaoEncerrada: () => '/sessao-encerrada',
  faleConosco: () => '/fale-conosco',
  entrarDeTeste: () => '/entrar-de-teste',
} as const;

/** O caminho é de uma página de "Ver como organizador" (a janela do chat some nelas). */
export function ehCaminhoDeLeitura(caminho: string | null | undefined): boolean {
  if (!caminho) return false;
  return /^\/administracao\/grupos\/[^/]+\/ver-como-organizador(\/|$)/.test(caminho);
}

/**
 * Na leitura do administrador, cada link das telas do grupo vai para a página espelhada; o
 * que não tem espelho (lista de desejos, Quem tirei, chat, perfil, editar, copiar, criança)
 * volta null e vira texto sem link. Links da administração passam como estão; qualquer
 * outro endereço do site também vira texto, para a leitura nunca sair do grupo pela metade.
 */
export function rotaDeLeitura(href: string, grupoId: string): string | null {
  if (href.startsWith('/administracao/')) return href;
  const espelhos: [string, string][] = [
    [rota.grupo(grupoId), rota.adminVerComo(grupoId)],
    [rota.participantes(grupoId), rota.adminVerComoTurma(grupoId)],
    [rota.mural(grupoId), rota.adminVerComoMural(grupoId)],
    [rota.organizacao(grupoId), rota.adminVerComoOrganizar(grupoId)],
    [rota.casais(grupoId), rota.adminVerComoCasais(grupoId)],
    [rota.chamarATurma(grupoId), rota.adminVerComoConvite(grupoId)],
    [rota.celularesDoGrupo(grupoId), rota.adminVerComoCelulares(grupoId)],
    [rota.organizacaoKids(grupoId), rota.adminVerComoKids(grupoId)],
    [rota.amigosKids(grupoId), rota.adminVerComoKids(grupoId)],
  ];
  const [caminho = '', ancora] = href.split('#');
  const achado = espelhos.find(([de]) => de === caminho);
  if (!achado) return null;
  return ancora ? `${achado[1]}#${ancora}` : achado[1];
}
