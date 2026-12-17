'use client';
import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { adicionarCelulares } from '@/actions/celulares';
import { formatarCelular, LIMITE_DO_ARQUIVO, lerArquivoDeCelulares, mascararCelular } from '@/lib/celular';
import { BotaoEnviar } from '../botao-enviar';

type Linha = { id: number; valor: string; erro?: string };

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
  const arquivo = useRef<HTMLInputElement>(null);
  const [lidoDoArquivo, setLidoDoArquivo] = useState<{ ok: boolean; texto: string } | null>(null);

  // A cada resposta, ficam só os números com problema (ou uma linha vazia).
  const [respostaVista, setRespostaVista] = useState(estado);
  if (estado !== respostaVista) {
    setRespostaVista(estado);
    setLidoDoArquivo(null);
    const resto = estado && 'campos' in estado ? (estado.campos?.resto ?? '') : '';
    setLinhas(linhasDe(resto.split('\n')));
  }

  useEffect(() => {
    if (focar.current === null) return;
    lista.current?.querySelector<HTMLInputElement>(`input[data-linha="${focar.current}"]`)?.focus();
    focar.current = null;
  }, [linhas]);

  function mudar(id: number, valor: string) {
    setLinhas((ls) => ls.map((l) => (l.id === id ? { id: l.id, valor: mascararCelular(valor) } : l)));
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

  async function abrirArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > LIMITE_DO_ARQUIVO.bytes) {
      setLidoDoArquivo({ ok: false, texto: 'O arquivo passa de 64 KB. Mande uma lista menor.' });
      return;
    }
    const r = lerArquivoDeCelulares(await f.text());
    if (!r.ok) {
      setLidoDoArquivo({ ok: false, texto: r.erro });
      return;
    }
    const novas: Linha[] = r.linhas.map((l) => (l.numero
      ? { id: seq++, valor: formatarCelular(l.numero) }
      : { id: seq++, valor: l.texto, erro: l.erro }));
    const comProblema = novas.filter((l) => l.erro).length;
    setLinhas((ls) => [...ls.filter((l) => l.valor.trim()), ...novas]);
    focar.current = novas[0]!.id;
    const lidos = novas.length === 1 ? '1 número lido do arquivo.' : `${novas.length} números lidos do arquivo.`;
    const conferir = comProblema === 0 ? ' Confira a lista e toque em "Salvar".'
      : ` ${comProblema === 1 ? '1 precisa' : `${comProblema} precisam`} de correção, marcados abaixo. Corrija ou tire antes de salvar.`;
    setLidoDoArquivo({ ok: comProblema === 0, texto: lidos + conferir });
  }

  return (
    <form action={acao} noValidate className="pilha form-celulares">
      <input type="hidden" name="grupoId" value={grupoId} />
      <fieldset className="field celulares-linhas">
        <legend className="label">Celulares</legend>
        <ul ref={lista} className="celulares-linhas-lista">
          {linhas.map((l, i) => (
            <li key={l.id} className="celulares-linha">
              <input data-linha={l.id} name="celular" className="input" type="tel" inputMode="numeric" autoComplete="off"
                placeholder="(00) 00000-0000" maxLength={15} value={l.valor}
                aria-label={`Celular ${i + 1}`} aria-describedby={l.erro ? `${base}-erro-${l.id}` : idDaDica} aria-invalid={l.erro || (erros.celulares && l.valor) ? true : undefined}
                onChange={(e) => mudar(l.id, e.target.value)} onPaste={(e) => colar(l.id, e)}
                onKeyDown={(e) => { if (e.key === 'Enter' && i === linhas.length - 1 && l.valor) { e.preventDefault(); maisUma(); } }} />
              {/* A última linha tem o + amarelo, que abre outra abaixo; as de cima trocam o + pelo X de tirar. */}
              {i === linhas.length - 1 ? (
                <button type="button" className="celulares-linha-mais" aria-label="Adicionar mais um celular" onClick={maisUma}>
                  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12" /></svg>
                </button>
              ) : (
                <button type="button" className="celulares-linha-tirar" aria-label={`Tirar o celular ${i + 1}`} onClick={() => tirar(l.id)}>
                  <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
                </button>
              )}
              {l.erro ? <span className="erro celulares-linha-erro" id={`${base}-erro-${l.id}`}>{l.erro}</span> : null}
            </li>
          ))}
        </ul>
        <span id={idDaDica} className="hint">Com DDD. O + abre mais uma linha. Pode colar vários de uma vez, que cada um vai para a sua linha. O arquivo (.txt ou .csv) traz um número por linha ou separados por vírgula ou ponto e vírgula.</span>
        {erros.celulares ? <span className="erro">{erros.celulares}</span> : null}
        <div className="celulares-acoes">
          <input ref={arquivo} id={`${base}-arquivo`} type="file" className="sr-only" tabIndex={-1} aria-hidden="true"
            accept=".txt,.csv,text/plain,text/csv" onChange={abrirArquivo} />
          <button type="button" className="btn btn-outline celulares-mais" onClick={() => arquivo.current?.click()}>
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13V3M6 7l4-4 4 4M4 13v3h12v-3" /></svg>
            Enviar arquivo
          </button>
          <BotaoEnviar enviando="Salvando" className="btn btn-gold celulares-salvar">Salvar</BotaoEnviar>
        </div>
      </fieldset>
      <div aria-live="polite" role="status">
        {lidoDoArquivo ? <p className={lidoDoArquivo.ok ? 'sucesso' : 'alerta'}>{lidoDoArquivo.texto}</p> : null}
        {estado && 'erro' in estado && estado.erro ? <p className="alerta">{estado.erro}</p> : null}
        {estado?.ok ? <p className="sucesso">{estado.dados}</p> : null}
      </div>
    </form>
  );
}
