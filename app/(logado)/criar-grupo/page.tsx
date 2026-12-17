import type { Metadata } from 'next';
import { FormGrupo } from '@/components/form-grupo';
import { hojeEmSaoPaulo, somarDias } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';
import Link from '@/components/link';
import { ehContaDeConvidado, exigirSessao } from '@/lib/acesso';

export const metadata: Metadata = { title: 'Criar grupo' };

export default async function CriarGrupo() {
  // Spec 0004, RF-239: a conta de convidado não cria grupo. A ação também recusa.
  if (await ehContaDeConvidado(await exigirSessao())) {
    return (
      <div className="tela-criar">
        <div className="wrap">
          <section className="head">
            <h1 className="slab h2">Criar grupo</h1>
            <p className="lead">Para criar um grupo, complete a sua conta com o Google. Você continua nos grupos em que já está, com tudo o que é seu.</p>
            <p style={{ marginTop: 20 }}><Link className="btn btn-gold" href={rota.minhaConta()}>Completar a conta</Link></p>
          </section>
        </div>
      </div>
    );
  }
  const hoje = hojeEmSaoPaulo();
  return (
    <div className="tela-criar">
      <div className="wrap">
        <section className="head">
          <h1 className="slab h2">Criar grupo</h1>
          <p className="lead">Dá pra mudar tudo depois, menos o tamanho máximo abaixo de quem já entrou.</p>
        </section>
        <FormGrupo
          modo="criar"
          minimo={3}
          hoje={hoje}
          maxData={somarDias(hoje, 548)}
          cancelar={rota.grupos()}
          valores={{ nome: '', descricao: '', capaArte: 'laco', temFoto: false, fotoUrl: null, limite: 30, dataTroca: '', valor: '', local: '', organizadorParticipa: true, evitarParAnterior: false }}
        />
      </div>
    </div>
  );
}
