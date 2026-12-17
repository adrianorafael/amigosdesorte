import { Fragment } from 'react';
import Link from '@/components/link';
import { analisarTexto, USUARIO_DESCONHECIDO, type NoDoTexto } from '@/lib/texto-do-mural';
import { rota } from '@/lib/rotas';

/**
 * Mostra o texto de um post ou comentário (spec 0006, RN-255 e RN-257). Monta elementos React
 * a partir da árvore do analisador: negrito, itálico, quebra de linha e o @ com o apelido
 * atual, que leva ao perfil. Quem não é mais do grupo aparece como "@Usuário desconhecido", sem link.
 * Nunca HTML, nunca link clicável no texto.
 *
 * @param pessoas apelido atual de quem está no grupo, pelo id
 */
export function TextoDoMural({ texto, pessoas, grupoId }: { texto: string; pessoas: ReadonlyMap<string, string>; grupoId: string }) {
  return <>{montar(analisarTexto(texto), pessoas, grupoId)}</>;
}

function montar(nos: NoDoTexto[], pessoas: ReadonlyMap<string, string>, grupoId: string): React.ReactNode[] {
  return nos.map((n, i) => {
    switch (n.tipo) {
      case 'texto':
        return <Fragment key={i}>{n.valor}</Fragment>;
      case 'negrito':
        return <strong key={i}>{montar(n.filhos, pessoas, grupoId)}</strong>;
      case 'italico':
        return <em key={i}>{montar(n.filhos, pessoas, grupoId)}</em>;
      case 'quebra':
        return <br key={i} />;
      case 'mencao': {
        const apelido = pessoas.get(n.id);
        return apelido
          ? <Link key={i} className="mencao" href={rota.perfilNoGrupo(grupoId, n.id)}>@{apelido}</Link>
          : <span key={i} className="mencao saiu">@{USUARIO_DESCONHECIDO}</span>;
      }
    }
  });
}
