import type { Metadata } from 'next';
import Link from '@/components/link';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = {
  title: 'Ajuda do amigo secreto',
  description: 'Respostas para as dúvidas mais comuns sobre o amigo secreto e o amigo oculto no Amigos de Sorte.',
  robots: { index: true, follow: true },
  alternates: { canonical: '/ajuda' },
};

const perguntas: [string, string][] = [
  ['Quanto custa?', 'Nada. Todas as funções são gratuitas e o site não tem anúncio.'],
  ['Quem organiza vê quem tirou quem?', 'Não. Cada pessoa vê só o nome que ela tirou. Nem quem organiza nem quem cuida do site enxerga os pares.'],
  ['O link do login abriu dentro do Instagram ou do Facebook e não funcionou.', 'Alguns aplicativos abrem o link num navegador próprio que bloqueia o login. Toque nos três pontinhos e escolha abrir no navegador do celular (Chrome ou Safari).'],
  ['Entrei e não apareci no grupo.', 'O convite fica guardado por duas horas enquanto você faz o login. Se passou disso, abra o link do convite de novo e toque em "Entrar no grupo".'],
  ['O grupo está cheio. E agora?', 'Quem organiza pode aumentar o limite do grupo, até 200 pessoas.'],
  ['O sorteio já foi feito e alguém ficou de fora.', 'Quem organiza desfaz o sorteio, a pessoa entra pelo convite e o sorteio é feito de novo. Todo mundo é avisado de que o nome anterior não vale mais.'],
  ['Como funciona o sorteio do Amigos Kids?', 'Quem organiza sorteia as crianças à parte dos adultos, com pelo menos 3 crianças. Criança só tira criança, e irmãos não se tiram, a não ser que quem organiza o grupo ligue "Irmãos podem se tirar". Só os responsáveis de cada criança veem quem ela tirou, nem quem organiza vê. Com poucas crianças, sobra pouco mistério. Quanto mais famílias, melhor o segredo.'],
  ['Posso trocar de nome?', 'Pode, em Minha conta. O nome novo aparece em todos os seus grupos.'],
  ['A mensagem anônima é mesmo anônima?', 'É. O texto é guardado cifrado e ninguém, nem quem organiza nem quem cuida do site, vê quem mandou. Se alguém abusar, silencie a conversa ou denuncie a mensagem.'],
  ['Dá para mandar mensagem com o meu nome?', 'Dá. Toque no balão ao lado do nome da pessoa, na aba Turma do grupo, ou no balão de conversas no topo. Só vocês dois leem. Para quem você tirou, a conversa abre anônima, e "Mandar com meu nome" abre a conversa assinada. Se alguém te incomodar, bloqueie a pessoa ou denuncie a mensagem.'],
  ['Como saio de um grupo?', 'Na página do grupo, toque em ⋮ ao lado do nome do grupo e escolha "Sair do grupo". Depois do sorteio, só quem organiza pode tirar alguém.'],
  ['Como apago a minha conta?', 'Em Minha conta, "Excluir minha conta". Antes, você pode baixar os seus dados.'],
];

export default function Ajuda() {
  return (
    <PaginaInstitucional titulo="Ajuda" chamada="As dúvidas que mais aparecem em dezembro.">
      <div className="ajuda">
        {perguntas.map(([p, r]) => (
          <div className="pergunta" key={p}>
            <h2>{p}</h2>
            <p>{r}</p>
          </div>
        ))}
      </div>
      <div className="ajuda-mais">
        <h2>Não achou a sua dúvida?</h2>
        <p>Escreva pelo <Link className="link" href={rota.faleConosco()}>Fale conosco</Link>: problema na conta, pedidos sobre os seus dados (LGPD), denúncias e sugestões. Para denunciar um post, um comentário ou uma mensagem, use também a bandeirinha ao lado dele; para denunciar um grupo, o ⋮ ao lado do nome do grupo.</p>
      </div>
    </PaginaInstitucional>
  );
}
