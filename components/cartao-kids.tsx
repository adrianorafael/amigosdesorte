import Link from '@/components/link';

/**
 * Destaque do Amigos Kids no Resumo do grupo (aprovado pelo dono em 18/12/2026): cartão menta
 * com confete e um balão. Sem crianças, chama para cadastrar; com crianças, diz quantas e
 * quais (primeiro nome, que o grupo já vê pela RF-085). Desligado, quem organiza vê o mesmo
 * cartão com "Ativar Amigos Kids".
 */
export function CartaoKids({ nomes, hrefVer, hrefCadastrar, ativar }: {
  nomes: string[]; hrefVer: string; hrefCadastrar: string | null;
  /** Amigos Kids desligado: o botão de ativar, só para quem organiza. */
  ativar?: React.ReactNode;
}) {
  const vazio = nomes.length === 0;
  return (
    <section className="cartao-kids" aria-labelledby="t-kids">
      <div className="cartao-kids-topo">
        <svg className="cartao-kids-balao" width="58" height="76" viewBox="0 0 58 76" aria-hidden="true">
          <ellipse cx="29" cy="27" rx="22" ry="25" fill="var(--red)" />
          <ellipse cx="21" cy="18" rx="6" ry="9" fill="#fff" opacity=".35" />
          <path d="M26 51h6l-3 5z" fill="var(--red)" />
          <path d="M29 56c-6 6 6 10 0 18" stroke="var(--g)" strokeWidth="2" fill="none" />
        </svg>
        <div>
          <h3 className="slab" id="t-kids">Amigos <em>Kids</em></h3>
          <p>{vazio ? 'Um amigo secreto só da criançada, com sorteio separado.' : frase(nomes)}</p>
        </div>
      </div>
      {ativar ? ativar : vazio && hrefCadastrar
        ? <Link className="btn cartao-kids-botao" href={hrefCadastrar}>Cadastrar as crianças da casa</Link>
        : <Link className="btn cartao-kids-botao" href={hrefVer}>Ver o Amigos Kids</Link>}
    </section>
  );
}

/** "1 criança: Alice." · "3 crianças: Alice, Lucas e Teo." · "5 crianças: Alice, Lucas, Teo e mais 2." */
export function frase(nomes: string[]): string {
  const n = nomes.length;
  const cabeca = `${n} ${n === 1 ? 'criança' : 'crianças'}: `;
  if (n <= 3) return `${cabeca}${n === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[n - 1]}`}.`;
  return `${cabeca}${nomes.slice(0, 3).join(', ')} e mais ${n - 3}.`;
}
