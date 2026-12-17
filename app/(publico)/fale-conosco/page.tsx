import type { Metadata } from 'next';
import { PaginaInstitucional } from '@/components/pagina-institucional';
import { FormFaleConosco } from '@/components/form-fale-conosco';
import { lerSessao } from '@/lib/acesso';
import { meusAtendimentos } from '@/lib/dados/atendimentos';
import { ASSUNTOS } from '@/lib/servicos/atendimentos';

export const metadata: Metadata = {
  title: 'Fale conosco',
  description: 'Problema na conta, pedidos sobre os seus dados, denúncias e sugestões.',
  alternates: { canonical: '/fale-conosco' },
};

const SITUACAO = { aberto: 'Aguardando resposta', respondido: 'Respondido', arquivado: 'Encerrado' } as const;

function dia(d: Date) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(d);
}

/**
 * Spec 0003, fatia 1b. Aberta a todos: quem está suspenso também chega aqui para pedir
 * revisão. Logado, a pessoa vê os próprios atendimentos e as respostas.
 */
export default async function FaleConosco() {
  const sessao = await lerSessao();
  const meus = sessao ? await meusAtendimentos(sessao.usuarioId) : [];
  return (
    <PaginaInstitucional titulo="Fale conosco" chamada="Problema na conta, pedidos sobre os seus dados, denúncias e sugestões. Tudo grátis, como o resto do site.">
      <FormFaleConosco logado={Boolean(sessao)} />
      {meus.length > 0 && (
        <div>
          <h2>Seus atendimentos</h2>
          <ul className="rows">
            {meus.map((a) => (
              <li key={a.id} style={{ display: 'block' }}>
                <p><strong>Atendimento nº {a.id}</strong> · {ASSUNTOS[a.assunto]} · {dia(a.criadoEm)} · {SITUACAO[a.status]}</p>
                {a.resposta && <p className="cartao" style={{ marginTop: 8 }}><strong>Resposta:</strong> {a.resposta}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </PaginaInstitucional>
  );
}
