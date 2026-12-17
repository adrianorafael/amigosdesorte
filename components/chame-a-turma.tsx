'use client';
import { useState } from 'react';
import { IconeCopiar } from './icones';
import { BotaoInativo, useSomenteLeitura } from './somente-leitura';

/**
 * RN-15: código em portinhas, link, WhatsApp e convite com o código.
 * `acaoDoCodigo` fica ao lado do código (o botão de gerar código novo, para quem organiza).
 */
export function ChameATurma({ codigo, url, nomeDoGrupo, acaoDoCodigo }: { codigo: string; url: string; nomeDoGrupo: string; acaoDoCodigo?: React.ReactNode }) {
  const leitura = useSomenteLeitura();
  if (leitura) return <ConviteEscondido acaoDoCodigo={acaoDoCodigo} />;
  return <ConviteQueCompartilha codigo={codigo} url={url} nomeDoGrupo={nomeDoGrupo} acaoDoCodigo={acaoDoCodigo} />;
}

/**
 * Na leitura do administrador, o convite aparece como quem organiza vê, mas sem o código nem
 * o link (o código nunca sai do servidor) e sem copiar ou mandar.
 */
function ConviteEscondido({ acaoDoCodigo }: { acaoDoCodigo?: React.ReactNode }) {
  return (
    <>
      <div className="cod-linha">
        <div className="cod" aria-label="Código do convite escondido na leitura da administração" role="img">
          {[0, 1, 2, 3].map((i) => <span key={`a${i}`}>•</span>)}
          <span className="dash">-</span>
          {[0, 1, 2, 3].map((i) => <span key={`b${i}`}>•</span>)}
        </div>
        {acaoDoCodigo}
      </div>
      <div className="url">
        <span>Link do convite escondido</span>
        <BotaoInativo className="botao-icone" rotulo="Copiar link"><IconeCopiar /></BotaoInativo>
      </div>
      <div className="share">
        <BotaoInativo className="btn btn-gold">Enviar no WhatsApp</BotaoInativo>
        <BotaoInativo className="btn btn-outline">Copiar convite com o código</BotaoInativo>
      </div>
    </>
  );
}

function ConviteQueCompartilha({ codigo, url, nomeDoGrupo, acaoDoCodigo }: { codigo: string; url: string; nomeDoGrupo: string; acaoDoCodigo?: React.ReactNode }) {
  const [copiado, setCopiado] = useState<string | null>(null);
  const formatado = `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
  const convite = `Você foi chamado para o amigo secreto "${nomeDoGrupo}". Entre pelo link ${url} ou use o código ${formatado} em amigos de sorte.`;
  async function copiar(texto: string, aviso: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(aviso);
    } catch {
      setCopiado('Não deu para copiar. Selecione o texto e copie à mão.');
    }
  }
  const zap = `https://wa.me/?text=${encodeURIComponent(`Bora pro amigo secreto "${nomeDoGrupo}"? Entra por aqui: ${url}`)}`;
  return (
    <>
      <div className="cod-linha">
        <div className="cod" aria-label={`Código do convite: ${formatado.split('').join(' ')}`} role="img">
          {codigo.slice(0, 4).split('').map((c, i) => <span key={`a${i}`}>{c}</span>)}
          <span className="dash">-</span>
          {codigo.slice(4).split('').map((c, i) => <span key={`b${i}`}>{c}</span>)}
        </div>
        {acaoDoCodigo}
      </div>
      <div className="url">
        <span>{url.replace(/^https?:\/\//, '')}</span>
        <button type="button" className="botao-icone" aria-label="Copiar link" title="Copiar link" onClick={() => copiar(url, 'Link copiado.')}>
          <IconeCopiar />
        </button>
      </div>
      <div className="share">
        <a className="btn btn-gold" href={zap} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
        <button type="button" className="btn btn-outline" onClick={() => copiar(convite, 'Convite copiado. Cole onde quiser.')}>Copiar convite com o código</button>
      </div>
      <p aria-live="polite" className="hint" style={{ marginTop: 8 }}>{copiado}</p>
    </>
  );
}
