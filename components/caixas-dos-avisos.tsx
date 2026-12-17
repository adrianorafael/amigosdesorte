'use client';
import { useState, useTransition } from 'react';
import { salvarEscolhaDeAviso } from '@/actions/preferencias-avisos';
import type { Canal, CategoriaDeAviso } from '@/lib/preferencias-de-avisos';

type Linha = { chave: CategoriaDeAviso; rotulo: string; no_site: boolean; no_navegador: boolean };
type Situacao = { texto: string; erro: boolean } | null;

/**
 * "O que avisar" (spec 0006, RF-272): uma linha por tipo de aviso, com duas caixas
 * independentes. Cada toque salva na hora; se o servidor recusa, a caixa volta como estava
 * e a mensagem diz o motivo.
 */
export function CaixasDosAvisos({ linhas }: { linhas: Linha[] }) {
  const [valores, setValores] = useState(() => Object.fromEntries(linhas.map((l) => [l.chave, { no_site: l.no_site, no_navegador: l.no_navegador }])));
  const [situacao, setSituacao] = useState<Situacao>(null);
  const [, iniciar] = useTransition();

  function mudar(linha: Linha, canal: Canal, ligado: boolean) {
    const antes = valores[linha.chave]![canal];
    setValores((v) => ({ ...v, [linha.chave]: { ...v[linha.chave]!, [canal]: ligado } }));
    setSituacao({ texto: 'Salvando', erro: false });
    iniciar(async () => {
      let r;
      try {
        r = await salvarEscolhaDeAviso(linha.chave, canal, ligado);
      } catch {
        r = { erro: 'Não deu para salvar. Confira a internet e tente de novo.' };
      }
      if ('erro' in r && r.erro) {
        setValores((v) => ({ ...v, [linha.chave]: { ...v[linha.chave]!, [canal]: antes } }));
        setSituacao({ texto: r.erro, erro: true });
      } else {
        setSituacao({ texto: 'Salvo.', erro: false });
      }
    });
  }

  return (
    <>
      <table className="caixas-avisos">
        <caption className="sr-only">O que avisar</caption>
        <thead>
          <tr>
            <th scope="col">Aviso</th>
            <th scope="col">No site</th>
            <th scope="col">No navegador</th>
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.chave}>
              <th scope="row">{l.rotulo}</th>
              {(['no_site', 'no_navegador'] as const).map((canal) => (
                <td key={canal}>
                  <input type="checkbox" checked={valores[l.chave]![canal]} onChange={(e) => mudar(l, canal, e.target.checked)}
                    aria-label={`${l.rotulo}: ${canal === 'no_site' ? 'no site' : 'no navegador'}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={situacao?.erro ? 'erro caixas-avisos-estado' : 'caixas-avisos-estado'} role="status" aria-live="polite">{situacao?.texto ?? ''}</p>
    </>
  );
}
