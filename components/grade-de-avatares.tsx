'use client';
import { useActionState, useState } from 'react';
import { AVATARES } from '@/lib/avatares';
import { corDoAvatar, iniciais, type PessoaDoAvatar } from '@/lib/iniciais';
import type { Resultado } from '@/lib/resultado';
import { DesenhoDoAvatar } from './avatares/desenhos';

type Acao = (estado: Resultado | null, dados: FormData) => Promise<Resultado>;

/**
 * A grade de avatares (spec 0005, RF-254 e RF-255): as iniciais e os 32 desenhos do site, em
 * botões de 64 px. Um toque escolhe e salva; "Usar as iniciais" volta ao padrão. Cada botão
 * tem o nome do desenho e `aria-pressed` no escolhido. Sem JS, cada botão envia o formulário.
 *
 * @param pessoa de quem é o avatar, para mostrar as iniciais certas no primeiro botão
 * @param campos o que a ação precisa além da chave (o grupo e a criança, no Amigos Kids)
 * @param rotuloDasIniciais o nome do primeiro botão ("Usar a inicial", para a criança)
 */
export function GradeDeAvatares({ acao, pessoa, campos = {}, rotulo, rotuloDasIniciais = 'Usar as iniciais' }: {
  acao: Acao; pessoa: PessoaDoAvatar; campos?: Record<string, string>; rotulo: string; rotuloDasIniciais?: string;
}) {
  const [estado, executar, salvando] = useActionState(acao, null);
  const salvo = pessoa.avatar ?? '';
  // O toque marca na hora. Depois de salvar, a página volta com o avatar novo; se a resposta
  // que chegou depois do toque é um erro, a marca volta ao que está salvo.
  const [toque, setToque] = useState<{ valor: string; antes: Resultado | null } | null>(null);
  const falhou = Boolean(toque && estado && !estado.ok && estado !== toque.antes);
  const escolhido = toque && !falhou ? toque.valor : salvo;

  const botao = (valor: string, nome: string, conteudo: React.ReactNode, classe: string) => (
    <li key={valor || 'iniciais'}>
      <button type="submit" name="avatar" value={valor} className={`grade-avatar-botao ${classe}`} aria-pressed={escolhido === valor}
        aria-label={nome} title={nome} onClick={() => setToque({ valor, antes: estado })}>
        {conteudo}
      </button>
    </li>
  );

  return (
    <form action={executar} className="grade-avatares">
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <ul aria-label={rotulo}>
        {botao('', rotuloDasIniciais, iniciais(pessoa.nome, pessoa.apelido), `av-cor-${corDoAvatar(pessoa.id)} grade-iniciais`)}
        {AVATARES.map((a) => botao(a.chave, a.nome, <DesenhoDoAvatar chave={a.chave} />, 'av-com-desenho'))}
      </ul>
      <p className="grade-avatares-aviso" role="status" aria-live="polite">
        {salvando ? 'Salvando' : estado?.ok ? 'Avatar salvo.' : ''}
      </p>
      {estado && !estado.ok && <p className="alerta" role="alert">{estado.erro}</p>}
    </form>
  );
}
