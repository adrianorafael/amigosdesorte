'use client';
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { adicionarCelulares } from '@/actions/celulares';
import { mascararCelular } from '@/lib/celular';
import { BotaoEnviar } from '../botao-enviar';

type Linha = { id: number; valor: string };

// Chave de cada linha. A primeira é 0 no servidor e no navegador; as outras só nascem no navegador.
let seq = 1;

/** Uma lista de textos vira linhas, com pelo menos uma vazia. */
function linhasDe(textos: string[]): Linha[] {
  const v = textos.map((t) => t.trim()).filter(Boolean);
  return (v.length ? v : ['']).map((t) => ({ id: seq++, valor: mascararCelular(t) }));
}

/**
 * RF-233: um celular por linha, cada um com a máscara `(00) 00000-0000`, e o botão "+"
 * abre mais uma linha. Colar vários números de uma vez num campo ainda funciona: eles se
 * espalham em linhas. Os números com problema voltam, cada um na sua linha.
 */
export function FormAdicionarCelulares({ grupoId }: { grupoId: string }) {
  const [estado, acao] = useActionState(adicionarCelulares, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const [linhas, setLinhas] = useState<Linha[]>([{ id: 0, valor: '' }]);
  const focar = useRef<number | null>(null);
  const base = useId();
  const idDaDica = `${base}-dica`;
  const lista = useRef<HTMLUListElement>(null);

  // A cada resposta, ficam só os números com problema (ou uma linha vazia).
  const [respostaVista, setRespostaVista] = useState(estado);
  if (estado !== respostaVista) {
    setRespostaVista(estado);
    const resto = estado && 'campos' in estado ? (estado.campos?.resto ?? '') : '';
    setLinhas(linhasDe(resto.split('\n')));
  }

  useEffect(() => {
    if (focar.current === null) return;
    lista.current?.querySelector<HTMLInputElement>(`input[data-linha="${focar.current}"]`)?.focus();
    focar.current = null;
  }, [linhas]);

  function mudar(id: number, valor: string) {
    setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, valor: mascararCelular(valor) } : l)));
  }

  function maisUma() {
    const id = seq++;
    focar.current = id;
    setLinhas((ls) => [...ls, { id, valor: '' }]);
  }

  function tirar(id: number) {
    setLinhas((ls) => {
      const i = ls.findIndex((l) => l.id === id);
      const resto = ls.filter((l) => l.id !== id);
      const alvo = resto[Math.max(0, i - 1)];
      focar.current = alvo ? alvo.id : null;
      return resto.length ? resto : linhasDe([]);
    });
  }

  function colar(id: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const partes = e.clipboardData.getData('text').split(/[\n,;]+/).map((t) => t.trim()).filter(Boolean);
    if (partes.length < 2) return;
    e.preventDefault();
    setLinhas((ls) => {
      const i = ls.findIndex((l) => l.id === id);
      const novas = linhasDe(partes);
      focar.current = novas[novas.length - 1]!.id;
      const antes = ls.slice(0, i).concat(ls[i]!.valor ? [ls[i]!] : []);
      return [...antes, ...novas, ...ls.slice(i + 1)];
    });
  }

  return (
    <form action={acao} noValidate className="pilha">
      <input type="hidden" name="grupoId" value={grupoId} />
      <fieldset className="field celulares-linhas">
        <legend className="label">Celulares</legend>
        <ul ref={lista} className="celulares-linhas-lista">
          {linhas.map((l, i) => (
            <li key={l.id} className="celulares-linha">
              <input data-linha={l.id} name="celular" className="input" type="tel" inputMode="numeric" autoComplete="off"
                placeholder="(00) 00000-0000" maxLength={15} value={l.valor}
                aria-label={`Celular ${i + 1}`} aria-describedby={idDaDica} aria-invalid={erros.celulares && l.valor ? true : undefined}
                onChange={(e) => mudar(l.id, e.target.value)} onPaste={(e) => colar(l.id, e)}
                onKeyDown={(e) => { if (e.key === 'Enter' && i === linhas.length - 1 && l.valor) { e.preventDefault(); maisUma(); } }} />
              {linhas.length > 1 ? (
                <button type="button" className="celulares-linha-tirar" aria-label={`Tirar o celular ${i + 1}`} onClick={() => tirar(l.id)}>
                  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-outline celulares-mais" onClick={maisUma}>
          <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
          Mais um celular
        </button>
        <span id={idDaDica} className="hint">Com DDD. Pode colar vários de uma vez, que cada um vai para a sua linha.</span>
        {erros.celulares ? <span className="erro">{erros.celulares}</span> : null}
      </fieldset>
      <div aria-live="polite" role="status">
        {estado && 'erro' in estado && estado.erro ? <p className="alerta">{estado.erro}</p> : null}
        {estado?.ok ? <p className="sucesso">{estado.dados}</p> : null}
      </div>
      <div className="acoes-form">
        <BotaoEnviar enviando="Adicionando">Adicionar à lista</BotaoEnviar>
      </div>
    </form>
  );
}
