import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormCadastro } from '@/components/form-cadastro';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { criarClienteServidor } from '@/lib/supabase/server';
import { lerCodigoPendente } from '@/lib/convite-pendente';
import { buscarGrupoPorCodigo } from '@/lib/dados/convites';
import { rota } from '@/lib/rotas';

export const metadata: Metadata = { title: 'Complete seu cadastro' };

const NOMES_DO_PROVEDOR: Record<string, string> = { google: 'Google', facebook: 'Facebook', azure: 'Microsoft', email: 'e-mail de teste' };

export default async function ConcluirCadastro() {
  const sessao = await exigirSessao({ cadastro: false });
  const perfil = await lerPerfil(sessao.usuarioId);
  if (perfil.cadastroCompleto) redirect(rota.grupos());
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getUser();
  const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  const nome = String(meta.full_name ?? meta.name ?? '').slice(0, 80);
  const provedor = NOMES_DO_PROVEDOR[String(data.user?.app_metadata?.provider ?? '')] ?? null;
  const codigo = await lerCodigoPendente();
  const grupo = codigo ? await buscarGrupoPorCodigo(codigo) : null;
  return (
    <div className="tela-cadastro">
      <header className="wrap topbar"><span className="logo">Amigos de Sorte</span><Progresso /></header>
      <main id="conteudo" className="wrap split">
        <section className="intro">
          <h1 className="slab h2">Falta pouco para entrar no amigo secreto</h1>
          <p className="lead">
            {provedor ? `Você entrou pelo ${provedor}. ` : ''}Confira como a turma vai ver o seu nome.
            {grupo ? <> Ao concluir, você entra direto em <b style={{ color: 'var(--paper)' }}>{grupo.nome}</b>.</> : null}
          </p>
        </section>
        <section className="sheet">
          <FormCadastro nome={perfil.nomeCompleto ?? nome} apelido={perfil.apelido ?? nome.split(' ')[0] ?? ''} comGrupo={Boolean(grupo)} />
        </section>
      </main>
    </div>
  );
}

/** Passo 2 de 2 em barra de dois segmentos, com o texto para leitor de tela. */
function Progresso() {
  return (
    <span className="progresso-passos" role="img" aria-label="Passo 2 de 2">
      <span className="feito" /><span className="feito atual" />
    </span>
  );
}
