'use client';
import { useEffect, useState } from 'react';
import { desligar, lerEstado, ligar, type EstadoNoAparelho } from './aparelho';

type Situacao = EstadoNoAparelho | 'conferindo' | 'mudando' | 'erro';

const FRASE: Record<'ligado' | 'desligado', string> = {
  ligado: 'Ligado neste aparelho.',
  desligado: 'Desligado neste aparelho.',
};

/**
 * Minha conta, "Avisos no navegador": interruptor por aparelho e o estado dele (ligado,
 * desligado, bloqueado no navegador, não suportado, ou iPhone fora da tela de início).
 */
export function SecaoAvisosNoNavegador({ chave }: { chave: string }) {
  const [situacao, setSituacao] = useState<Situacao>('conferindo');
  const [ligadoAntes, setLigadoAntes] = useState(false);

  useEffect(() => {
    let vivo = true;
    void lerEstado().then((e) => {
      if (vivo) setSituacao(e);
    });
    return () => {
      vivo = false;
    };
  }, []);

  async function alternar() {
    const estavaLigado = situacao === 'ligado';
    setLigadoAntes(estavaLigado);
    setSituacao('mudando');
    if (estavaLigado) {
      try {
        await desligar();
        setSituacao('desligado');
      } catch {
        setSituacao('erro');
      }
      return;
    }
    const r = await ligar(chave);
    setSituacao(r === 'ligado' ? 'ligado' : r === 'bloqueado' ? 'bloqueado' : r === 'cancelado' ? 'desligado' : 'erro');
  }

  const comInterruptor = situacao === 'ligado' || situacao === 'desligado' || situacao === 'mudando' || situacao === 'erro';
  const marcado = situacao === 'ligado' || (situacao === 'mudando' && !ligadoAntes);

  return (
    <div className="avisos-navegador" data-situacao={situacao}>
      {comInterruptor && (
        <div className="avisos-navegador-linha">
          <span className="avisos-navegador-rotulo" id="avisos-navegador-rotulo">Avisos neste aparelho</span>
          <button
            type="button"
            role="switch"
            className="interruptor"
            aria-checked={marcado}
            aria-labelledby="avisos-navegador-rotulo"
            aria-describedby="avisos-navegador-estado"
            disabled={situacao === 'mudando'}
            onClick={alternar}
          >
            <span className="interruptor-bolinha" aria-hidden="true" />
          </button>
        </div>
      )}
      <p className="cap avisos-navegador-estado" id="avisos-navegador-estado" role="status">
        {situacao === 'conferindo' && 'Conferindo este aparelho.'}
        {situacao === 'mudando' && (ligadoAntes ? 'Desligando.' : 'Ligando. Se o navegador perguntar, escolha Permitir.')}
        {(situacao === 'ligado' || situacao === 'desligado') && FRASE[situacao]}
        {situacao === 'erro' && 'Não deu certo agora. Tente de novo em instantes.'}
        {situacao === 'bloqueado' && 'Bloqueado no navegador. Para liberar, toque no cadeado (ou no ícone de ajustes) ao lado do endereço do site, procure Notificações e escolha Permitir. Depois, recarregue esta página e ligue aqui.'}
        {situacao === 'nao-suportado' && 'Este navegador não recebe avisos de sites. Tente o Chrome, o Edge, o Firefox ou o Safari atualizados.'}
        {situacao === 'instalar-no-iphone' && 'No iPhone e no iPad, os avisos chegam só com o Amigos de Sorte na tela de início. No Safari, toque em Compartilhar, depois em Adicionar à Tela de Início, abra o site pelo ícone novo e volte aqui para ligar.'}
      </p>
    </div>
  );
}
