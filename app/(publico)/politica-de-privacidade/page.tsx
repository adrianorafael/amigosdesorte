import { PRAZO_DO_BACKUP } from '@/lib/textos-legais';
import type { Metadata } from 'next';
import { PaginaInstitucional } from '@/components/pagina-institucional';

export const metadata: Metadata = {
  title: 'Política de privacidade',
  description: 'Quais dados o Amigos de Sorte guarda, para quê, quem vê e por quanto tempo.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/politica-de-privacidade' },
};

const campos: [string, string, string][] = [
  ['E-mail da conta', 'Identificar a sua conta no login e juntar Google, Facebook e Microsoft da mesma pessoa. Nunca aparece para outra pessoa e não mandamos e-mail.', 'Até você excluir a conta'],
  ['Identificador do Google, Facebook ou Microsoft', 'Fazer o login', 'Até você excluir a conta'],
  ['Nome completo', 'Quem te tirou saber quem você é; lista de participantes do grupo', 'Até você excluir a conta'],
  ['Como te chamam (apelido)', 'Nome mostrado no grupo, no sorteio e no mural', 'Até você excluir a conta'],
  ['Aceite dos termos (versão e data)', 'Provar o seu consentimento', 'Até você excluir a conta'],
  ['Celular (só o DDD e o número, sem o código do país)', 'Reconhecer a mesma pessoa entre convites: quem entra pelo celular num grupo e quem entra pelo Google são a mesma conta quando o número é o mesmo. Pedido de toda conta. Nunca aparece para outra pessoa do grupo, e não mandamos mensagem para ele', 'Até você excluir a conta'],
  ['PIN de quem entra pelo celular (guardado só como um resumo cifrado, que não dá para reverter)', 'Conferir que é você ao entrar pelo celular', 'Até completar a conta com o Google ou excluir a conta'],
  ['Celulares cadastrados por quem organiza um grupo, e quem entrou com cada um', 'Saber quem pode entrar pelo celular naquele grupo. Só quem organiza vê', 'Até quem organiza tirar o número da lista, a pessoa excluir a conta, o grupo ser excluído ou 90 dias depois do fim do grupo'],
  ['Participação em grupos', 'Funcionamento do grupo', 'Até você sair, ser removido, o grupo ser excluído ou a conta ser excluída'],
  ['Lista de desejos', 'Orientar o presente', 'Apagada quando você sai do grupo ou exclui a conta'],
  ['Posts, comentários e curtidas do mural', 'Combinar a troca', 'Ficam no grupo; sem o seu nome depois da exclusão da conta'],
  ['Quem você tirou no sorteio', 'Você saber quem tirou; evitar repetir o par no ano seguinte', '24 meses depois do fim do grupo, ou quando o sorteio é desfeito'],
  ['Mensagens anônimas (guardadas cifradas)', 'Tirar dúvidas sobre o presente', '90 dias depois do fim do grupo, ou quando o sorteio é desfeito'],
  ['Mensagens com nome entre pessoas do grupo (guardadas cifradas)', 'Conversar com alguém da turma', '90 dias depois do fim do grupo, ou quando você ou a outra pessoa exclui a conta'],
  ['Quem você bloqueou nas mensagens com nome', 'Impedir que a pessoa te escreva no grupo', 'Até você desbloquear, ou 90 dias depois do fim do grupo'],
  ['Amigos Kids: primeiro nome e idade da criança, e quem é responsável por ela', 'Saber para quem é o presente no amigo secreto das crianças. Não pedimos sobrenome, data de nascimento nem foto da criança', 'Até o responsável tirar a criança ou apagar os dados, o Amigos Kids ser desligado, o último responsável sair do grupo, ou 24 meses depois do fim do grupo'],
  ['Amigos Kids: aceite do responsável (versão e data)', 'Provar a autorização de quem cuida da criança', 'O mesmo prazo dos dados da criança'],
  ['Amigos Kids: quem cada criança tirou no sorteio das crianças', 'O responsável saber quem a criança tirou. Só os responsáveis da criança que tirou veem; nem quem organiza vê', '24 meses depois do fim do grupo, quando o sorteio das crianças é desfeito ou quando a criança sai'],
  ['Amigos Kids: pares de crianças que não se tiram, marcados por quem organiza', 'Regra do sorteio das crianças, vista por todo o grupo', 'Até quem organiza tirar o par, a criança sair ou o Amigos Kids ser desligado'],
  ['Amigos Kids: lista de desejos da criança', 'Orientar o presente. Só os responsáveis pela criança veem e, depois do sorteio das crianças, os responsáveis de quem a tirou. Nem quem organiza vê', 'Até o responsável apagar o item ou a criança sair, ou 90 dias depois do fim do grupo'],
  ['Foto de capa do grupo', 'Identificar o grupo no convite. Removemos a localização e os outros dados da foto no envio', 'Até a capa ser trocada ou o grupo excluído'],
  ['Avisos', 'Informar você do que acontece no grupo', '90 dias'],
  ['Avisos no navegador, só se você ligar: o endereço que o navegador do aparelho cria para receber avisos, duas chaves públicas dele e o tipo do navegador (por exemplo, "Chrome no Android")', 'Mandar o aviso para o seu celular ou computador. O texto do aviso diz só o grupo e que tem novidade, nunca a mensagem nem quem você tirou', 'Até você desligar, sair da conta naquele aparelho, excluir a conta ou o navegador cancelar a inscrição'],
  ['Denúncias', 'Tratar abuso. Não guardamos quem denunciou um desejo', '12 meses'],
  ['Atendimentos do Fale conosco (assunto, texto e resposta)', 'Responder ao seu pedido', 'Pedidos da LGPD: 5 anos, para provar que você foi atendido. Os outros: 24 meses'],
  ['E-mail de contato, só quando você escreve sem login', 'Responder ao seu pedido sobre conta ou LGPD. Fica visível para a administração só quando ela vai responder, e esse acesso fica registrado', 'Até 24 meses depois do atendimento resolvido'],
  ['Medidas da administração (suspensão, bloqueio, banimento), com o motivo', 'Proteger as pessoas do site e permitir o pedido de revisão', '24 meses depois do fim da medida'],
  ['Resumo cifrado do e-mail, da conta de login e do celular de quem foi banido', 'Impedir que a mesma pessoa volte com uma conta nova. Não dá para recuperar o e-mail nem o número a partir dele', 'Sem prazo, enquanto valer o banimento (banimentos anteriores a 18/12/2026: 24 meses)'],
  ['Registro de ações sensíveis', 'Segurança', '12 meses; o das ações da administração, 24 meses'],
  ['Resumo cifrado do endereço de internet (IP)', 'Conter abuso, como quem tenta adivinhar códigos', '2 dias'],
];

export default function Privacidade() {
  return (
    <PaginaInstitucional titulo="Política de privacidade" chamada="O que guardamos, para quê, quem vê e por quanto tempo. Rascunho pendente de revisão jurídica.">
      <h2>O que guardamos</h2>
      <table>
        <thead>
          <tr><th scope="col">Dado</th><th scope="col">Para quê</th><th scope="col">Por quanto tempo</th></tr>
        </thead>
        <tbody>
          {campos.map(([d, f, r]) => (
            <tr key={d}><td>{d}</td><td>{f}</td><td>{r}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>O que não pedimos</h2>
      <p>CPF, telefone fixo, endereço, data de nascimento, sexo, foto de perfil, contatos e localização. Também não guardamos a sua senha nem publicamos nada nas suas redes. O celular é o único contato que pedimos, para reconhecer você entre convites; você troca o número em Minha conta.</p>
      <h2>Quem vê o quê</h2>
      <p>Fora do grupo, só aparecem o nome do grupo, a capa, a descrição e o número de participantes, e apenas para quem tem o link ou o código. Dentro do grupo, quem participa vê os nomes da turma, o mural e se cada lista de desejos está pronta. A sua lista é vista só por você e por quem te tirou. Ninguém, nem quem organiza nem quem cuida do site, vê quem tirou quem ou lê as mensagens anônimas. A mensagem com nome é lida só por você e pela pessoa com quem você conversa.</p>
      <h2>O que a administração vê</h2>
      <p>Uma equipe pequena, de até quatro pessoas, cuida das denúncias e dos atendimentos. Ela vê a lista de contas, com nome, apelido, e-mail, celular, data do cadastro, último login, se a conta está ativa, suspensa, bloqueada ou banida, e os grupos de cada pessoa (nome do grupo e se organiza ou participa). Ela busca uma conta pelo nome, apelido, e-mail ou celular da pessoa, nunca pelo nome de um grupo, e cada página da lista e cada ficha aberta ficam registradas. Ela não vê quem tirou quem, não lê as suas listas nem as suas conversas, e não sabe quem escreveu uma mensagem anônima, a não ser que a mensagem seja denunciada por quem recebeu: nesse caso, para tratar o abuso, ela pode abrir a ficha de quem escreveu, com motivo registrado. Quem denunciou nunca aparece para a pessoa denunciada.</p>
      <h2>Crianças no Amigos Kids</h2>
      <p>Crianças não usam o site e não têm conta. No Amigos Kids, quem usa é o responsável: mãe, pai ou outro adulto do grupo que declara ser responsável pela criança e autoriza o uso do primeiro nome e da idade dela, só para o amigo secreto. Esses dados aparecem só para as pessoas do grupo, nunca na página do convite nem fora do grupo. O responsável corrige ou apaga os dados da criança quando quiser, e eles saem junto quando ele deixa o grupo e ninguém mais cuida da criança. Este texto é um rascunho, pendente de revisão jurídica.</p>
      <h2>Avisos no navegador</h2>
      <p>São opcionais e ligados por aparelho, só quando você aceita no navegador. Como o aviso aparece na tela do celular, mesmo bloqueada, ele nunca traz o texto da mensagem, quem escreveu uma mensagem anônima nem quem você tirou: diz só o grupo e que tem novidade, ou o apelido de quem te mandou uma mensagem com nome. Para entregar o aviso, o seu navegador usa o serviço de avisos da empresa dele (Google, Apple, Mozilla ou Microsoft), que recebe o aviso cifrado. Você desliga em Minha conta ou nos ajustes do navegador.</p>
      <h2>Cookies</h2>
      <p>Só os essenciais: o da sua sessão, o que guarda o convite por duas horas enquanto você faz o login, um de 15 minutos que leva o número do celular de uma tela para a seguinte quando você entra pelo celular, um de dez minutos enquanto você liga o Google a uma conta que entra pelo celular, um de dez minutos depois de entrar num grupo, que só decide quando mostrar o convite dos avisos no navegador, e, se você ligar esses avisos, um que lembra qual aparelho é este, para desligá-los quando você sair da conta. Não usamos cookie de publicidade nem de rastreio.</p>
      <h2>Seus direitos</h2>
      <p>Em Minha conta você corrige o nome, baixa todos os seus dados num arquivo e exclui a conta. Na conta criada pelo celular, o nome muda depois de completar a conta com o Google. O celular você troca em Minha conta, e ele sai junto quando a conta é excluída. Para os outros pedidos da LGPD, use o Fale conosco: respondemos em até 15 dias. A exclusão apaga o seu cadastro, as suas participações, listas, pares, conversas em que você foi presenteado e os avisos no navegador de todos os aparelhos. Cópias de segurança do banco são guardadas por até {PRAZO_DO_BACKUP} e depois descartadas.</p>
      <h2>Onde ficam os dados</h2>
      <p>Num banco de dados do Supabase e em servidores da Vercel, que hospedam o site.</p>
    </PaginaInstitucional>
  );
}
