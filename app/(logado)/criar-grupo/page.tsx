import type { Metadata } from 'next';
import { FormGrupo } from '@/components/form-grupo';
import { hojeEmSaoPaulo, somarDias } from '@/lib/servicos/datas';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Criar grupo' };

export default function CriarGrupo() {
  const hoje = hojeEmSaoPaulo();
  return (
    <div className="tela-criar">
      <div className="wrap">
        <section className="head">
          <h1 className="slab h2">Montar o calendário do grupo</h1>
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
