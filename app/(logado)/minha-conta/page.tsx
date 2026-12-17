import type { Metadata } from 'next';
import Link from '@/components/link';
import { exigirSessao, lerPerfil } from '@/lib/acesso';
import { gruposQueOrganizo } from '@/lib/dados/conta';
import { criancasQueSaemComAConta } from '@/lib/dados/kids';
import { FormConta } from '@/components/form-conta';
import { FormExcluirConta } from '@/components/form-excluir-conta';
import { BotaoEnviar } from '@/components/botao-enviar';
import { sair } from '@/actions/conta';
import { rota } from '@/lib/rotas';
import { PRAZO_DO_BACKUP } from '@/lib/textos-legais';
import { chavePublicaDoPush } from '@/lib/push';
import { SecaoAvisosNoNavegador } from '@/components/avisos-no-navegador/secao-da-conta';
import { lerCelularDaConta } from '@/lib/dados/celulares';
import { formatarCelular } from '@/lib/celular';
import { ehEmailInterno } from '@/lib/sessao-pelo-celular';
import { BotaoCompletarComGoogle } from '@/components/botoes-de-login';
import { GradeDeAvatares } from '@/components/grade-de-avatares';
import { escolherAvatar } from '@/actions/conta';
import { IconeBaixar, IconeCadeado, IconeSair } from '@/components/icones';

export const metadata: Metadata = { title: 'Minha conta' };

export default async function MinhaConta() {
  const sessao = await exigirSessao();
  const [perfil, organizo, criancasQueSaem, celular] = await Promise.all([
    lerPerfil(sessao.usuarioId), gruposQueOrganizo(sessao.usuarioId), criancasQueSaemComAConta(sessao.usuarioId), lerCelularDaConta(sessao.usuarioId),
  ]);
  const convidado = perfil.contaDeConvidado;
  const chaveDoPush = chavePublicaDoPush();
  return (
    <>
      <div className="wrap" style={{ paddingBottom: 26 }}>
        <Link className="cap voltar" transitionTypes={['nav-back']} href={rota.grupos()} aria-label="Voltar para Meus grupos"><span aria-hidden="true">‹</span>&nbsp;Meus grupos</Link>
        <h1 className="slab h2">Minha conta</h1>
        {convidado && celular && <p className="cap" style={{ marginTop: 8 }}>Você entra pelo celular {formatarCelular(celular)}, com o seu PIN.</p>}
      </div>
      <div className="sheet tela-conta">
        <div className="wrap miolo secoes">
          {convidado && (
            <section aria-labelledby="t-completar">
              <h2 className="slab h3" id="t-completar">Completar a conta</h2>
              <p>Ligue o seu Google a esta conta para criar e organizar grupos e mudar o seu nome. Você continua nos mesmos grupos, com a mesma lista de desejos, o mesmo sorteio e as mesmas mensagens. Depois disso, você entra pelo Google, e o PIN deixa de valer.</p>
              <BotaoCompletarComGoogle />
            </section>
          )}

          <section aria-labelledby="t-dados">
            <h2 className="slab h3" id="t-dados">Seu perfil</h2>
            {convidado ? (
              <>
                <div className="rows">
                  <div><span>Como te chamam</span><span className="v">{perfil.apelido}</span></div>
                </div>
                <p style={{ marginTop: 12 }}>Na conta de convidado, o nome não muda, e você não cria nem organiza grupos. Para isso, complete a conta com o Google.</p>
              </>
            ) : (
              <>
                {sessao.email && !ehEmailInterno(sessao.email) && (
                  <div className="linha-leitura">
                    <span className="label">E-mail de acesso</span>
                    <span className="valor"><IconeCadeado />{sessao.email}</span>
                    <span className="hint">Não muda por aqui. Ninguém dos seus grupos vê esse e-mail.</span>
                  </div>
                )}
                <p>O apelido é como a turma vê você nos grupos.</p>
                <FormConta nome={perfil?.nomeCompleto ?? ''} apelido={perfil?.apelido ?? ''} />
              </>
            )}
          </section>

          <section aria-labelledby="t-avatar" id="avatar">
            <h2 className="slab h3" id="t-avatar">Avatar</h2>
            <p>Aparece ao lado do seu apelido nos grupos. Fique com as suas iniciais ou escolha um dos desenhos. Um toque escolhe e salva.</p>
            <GradeDeAvatares acao={escolherAvatar} rotulo="Escolha o seu avatar"
              pessoa={{ id: sessao.usuarioId, nome: perfil.nomeCompleto, apelido: perfil.apelido, avatar: perfil.avatar }} />
          </section>

          {!convidado && celular && (
            <section aria-labelledby="t-celular">
              <h2 className="slab h3" id="t-celular">Celular</h2>
              <div className="rows">
                <div><span>Seu celular</span><span className="v">{formatarCelular(celular)}</span></div>
              </div>
              <p style={{ marginTop: 12 }}>Ninguém dos seus grupos vê o seu número. Quem organiza um grupo só vê o número que ele mesmo pôs na lista do grupo.</p>
              <Link className="btn btn-outline" href={rota.meuCelular()}>Trocar o celular</Link>
            </section>
          )}

          <section aria-labelledby="t-o-que-avisar">
            <h2 className="slab h3" id="t-o-que-avisar">O que avisar</h2>
            <p>Escolha, para cada tipo de aviso, se ele aparece no sino do site e se chega como notificação no celular ou no computador.</p>
            <Link className="btn btn-outline" href={rota.avisosDaConta()}>Escolher o que avisar</Link>
          </section>

          {chaveDoPush && (
            <section aria-labelledby="t-avisos-navegador">
              <h2 className="slab h3" id="t-avisos-navegador">Avisos no navegador</h2>
              <p>Receba um aviso no celular ou no computador quando chegar mensagem ou novidade nos seus grupos, mesmo com o site fechado. Cada aparelho liga separado. O aviso mostra só o nome do grupo, nunca o texto da mensagem nem quem você tirou.</p>
              <SecaoAvisosNoNavegador chave={chaveDoPush} />
            </section>
          )}

          {sessao.papel === 'admin' && (
            <section aria-labelledby="t-admin">
              <h2 className="slab h3" id="t-admin">Administração</h2>
              <p><Link className="link" href={rota.painelAdmin()}>Abrir o painel da administração</Link></p>
            </section>
          )}

          <section aria-labelledby="t-sua-conta">
            <h2 className="slab h3" id="t-sua-conta">Sua conta</h2>
            <ul className="linhas-conta">
              <li>
                <a className="linha-conta" href={rota.exportarDados()} download aria-describedby="d-baixar">
                  <IconeBaixar /><span className="nm">Baixar meus dados</span>
                </a>
                <p className="hint" id="d-baixar">Um arquivo com o seu cadastro, os grupos, as listas de desejos, os posts do mural, as mensagens que você escreveu, quem você tirou e os aparelhos com avisos. Quem tirou você não aparece.</p>
              </li>
              <li>
                <form action={sair}>
                  <BotaoEnviar className="linha-conta" enviando="Saindo"><IconeSair /><span className="nm">Sair da conta</span></BotaoEnviar>
                </form>
              </li>
              <li>
                <FormExcluirConta grupos={organizo} comoLinha explicacao={(
                  <>
                    <p>
                      Apaga o seu cadastro, as suas participações, as listas de desejos e os avisos. Nos grupos já sorteados em que você participa, o sorteio é desfeito e a turma é avisada. Os posts e comentários que você deixou no mural ficam, sem o seu nome.
                      {organizo.length > 0 && ' Nos grupos que você organiza, escolha quem assume; se ninguém assumir, o grupo é excluído.'}
                    </p>
                    {criancasQueSaem.length > 0 && (
                      <p>
                        No Amigos Kids, estas crianças saem junto, porque só você cuida delas:{' '}
                        {criancasQueSaem.map((c) => `${c.nome} (${c.grupo})`).join(', ')}.
                      </p>
                    )}
                    <p>Cópias de segurança do site podem guardar esses dados por até {PRAZO_DO_BACKUP}, e depois são apagadas. Veja a <Link className="link" href={rota.privacidade()}>Política de privacidade</Link>.</p>
                  </>
                )} />
              </li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
