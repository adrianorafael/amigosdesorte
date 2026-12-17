'use client';
import { useActionState, useState } from 'react';
import Link from '@/components/link';
import { criarGrupo, editarGrupo } from '@/actions/grupo';
import { ARTES, NOME_DA_ARTE, CapaPorta, type Arte } from './porta';
import { Campo } from './campo';
import { BotaoEnviar } from './botao-enviar';
import { MensagemDoFormulario } from './mensagem-do-formulario';
import { reduzirFoto } from './reduzir-foto';
import { IconeCadeado } from './icones';
import { formatarReaisDigitados } from '@/lib/mascaras';

export type ValoresGrupo = {
  nome: string;
  descricao: string;
  capaArte: Arte;
  temFoto: boolean;
  fotoUrl: string | null;
  limite: number;
  dataTroca: string;
  valor: string;
  local: string;
  organizadorParticipa: boolean;
  evitarParAnterior: boolean;
};

export function FormGrupo({
  modo,
  valores,
  grupoId,
  origemId,
  origemNome,
  minimo,
  travadoPeloSorteio,
  hoje,
  maxData,
  cancelar,
}: {
  modo: 'criar' | 'editar' | 'copiar';
  valores: ValoresGrupo;
  grupoId?: string;
  origemId?: string;
  origemNome?: string;
  minimo: number;
  travadoPeloSorteio?: boolean;
  hoje: string;
  maxData: string;
  cancelar: string;
}) {
  const [estado, acao] = useActionState(modo === 'editar' ? editarGrupo : criarGrupo, null);
  const erros = estado && 'campos' in estado ? (estado.campos ?? {}) : {};
  const [nome, setNome] = useState(valores.nome);
  const [descricao, setDescricao] = useState(valores.descricao);
  const [arte, setArte] = useState<Arte>(valores.capaArte);
  const [capaTipo, setCapaTipo] = useState<'arte' | 'foto'>(valores.temFoto ? 'foto' : 'arte');
  const [previa, setPrevia] = useState<string | null>(valores.fotoUrl);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const [limite, setLimite] = useState(valores.limite);

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    setErroFoto(null);
    const entrada = e.currentTarget;
    const arquivo = entrada.files?.[0];
    if (!arquivo) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      setErroFoto('Use uma foto em JPEG, PNG ou WebP.');
      entrada.value = '';
      return;
    }
    const reduzida = await reduzirFoto(arquivo);
    if (reduzida.size > 2 * 1024 * 1024) {
      setErroFoto('A foto passa de 2 MB mesmo reduzida. Escolha outra.');
      entrada.value = '';
      return;
    }
    const dt = new DataTransfer();
    dt.items.add(reduzida);
    entrada.files = dt.files;
    setPrevia(URL.createObjectURL(reduzida));
    setCapaTipo('foto');
  }

  const textoBotao = modo === 'editar' ? 'Salvar alterações' : 'Criar grupo e pegar o link';
  return (
    <div className="layout">
      <form action={acao} className="sheet" noValidate encType="multipart/form-data">
        {grupoId && <input type="hidden" name="grupoId" value={grupoId} />}
        {origemId && <input type="hidden" name="origem" value={origemId} />}
        <input type="hidden" name="capaTipo" value={capaTipo} />
        <MensagemDoFormulario estado={estado} />
        <section className="part" aria-labelledby="t-o-grupo">
          <h2 className="slab h3 secao" id="t-o-grupo">O grupo</h2>
          <Campo id="nome" rotulo="Nome do grupo" dica="Aparece no convite." erro={erros.nome}>
            {(p) => <input {...p} name="nome" className="input" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} required autoComplete="off" />}
          </Campo>
          <Campo id="descricao" rotulo="Descrição" opcional dica="Não coloque endereço nem telefone." erro={erros.descricao}>
            {(p) => <textarea {...p} name="descricao" className="input" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={300} />}
          </Campo>
          <fieldset className="field campo-capa">
            <legend className="label">Capa</legend>
            <div className="capas" role="radiogroup" aria-label="Capa do grupo">
              <label
                className={`door up ${capaTipo === 'foto' ? 'sel' : ''}`}
                style={previa && capaTipo === 'foto' ? { backgroundImage: `url(${JSON.stringify(previa)})`, backgroundSize: 'cover' } : undefined}
              >
                <input type="file" name="foto" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={escolherFoto} aria-describedby="foto-dica" />
                {!(previa && capaTipo === 'foto') && (
                  <span>
                    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 012-2h2l1.5-2h5L15 6h2a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><circle cx="11" cy="12" r="3.2" /></svg>
                    Sua foto
                  </span>
                )}
                {previa && capaTipo === 'foto' && <span className="sr-only">Sua foto (escolhida)</span>}
              </label>
              {ARTES.map((a) => (
                <label key={a} className={`door art-${a} ${capaTipo === 'arte' && arte === a ? 'sel' : ''}`} title={NOME_DA_ARTE[a]}>
                  <input
                    type="radio"
                    className="sr-only"
                    name="capaArte"
                    value={a}
                    checked={arte === a}
                    onChange={() => {
                      setArte(a);
                      setCapaTipo('arte');
                    }}
                  />
                  <span className="sr-only">{NOME_DA_ARTE[a]}</span>
                </label>
              ))}
            </div>
            <span className="hint" id="foto-dica">Foto em JPEG, PNG ou WebP, até 2 MB, sem a localização.</span>
            {erroFoto && <p className="erro" role="alert">{erroFoto}</p>}
          </fieldset>
        </section>

        <section className="part" aria-labelledby="t-a-troca">
          <h2 className="slab h3 secao" id="t-a-troca">A troca</h2>
          <Campo id="dataTroca" rotulo="Dia da troca" opcional erro={erros.dataTroca}>
            {(p) => <input {...p} name="dataTroca" type="date" lang="pt-BR" className="input" defaultValue={valores.dataTroca} min={hoje} max={maxData} />}
          </Campo>
          <div className="two">
            <Campo id="valor" rotulo="Valor do presente" opcional erro={erros.valor}>
              {(p) => (
                <span className="campo-reais">
                  <span className="prefixo" aria-hidden="true">R$</span>
                  <input {...p} name="valor" className="input" inputMode="decimal" defaultValue={valores.valor} maxLength={12} autoComplete="off"
                    onBlur={(e) => { e.currentTarget.value = formatarReaisDigitados(e.currentTarget.value); }} />
                </span>
              )}
            </Campo>
            <Campo id="local" rotulo="Onde vai ser a troca" opcional erro={erros.local} dica="Só quem está no grupo vê.">
              {(p) => <input {...p} name="local" className="input" defaultValue={valores.local} maxLength={120} />}
            </Campo>
          </div>
        </section>

        <section className="part" aria-labelledby="t-o-sorteio">
          <h2 className="slab h3 secao" id="t-o-sorteio">O sorteio</h2>
          <Campo id="limite" rotulo="Quantas pessoas, no máximo" erro={erros.limite} dica={`De ${minimo} a 200.`}>
            {(p) => (
              <div className="step">
                <button type="button" aria-label="Diminuir" onClick={() => setLimite((l) => Math.max(minimo, l - 1))}>−</button>
                <input {...p} name="limite" type="number" inputMode="numeric" min={minimo} max={200} value={limite}
                  onChange={(e) => setLimite(Number(e.target.value))} className="input numero" />
                <button type="button" aria-label="Aumentar" onClick={() => setLimite((l) => Math.min(200, l + 1))}>+</button>
              </div>
            )}
          </Campo>
          {travadoPeloSorteio && <p className="hint">O sorteio já foi feito, então estas regras ficam como estão. Para mudar, desfaça o sorteio.</p>}
          <div className="rows regras">
            <div className="rule"><p><b>Casais não se tiram.</b> Você marca os pares na página do grupo, antes de sortear.</p></div>
            {(origemId || valores.evitarParAnterior || modo === 'editar') && (origemId || origemNome) ? (
              travadoPeloSorteio ? (
                <RegraTravada titulo="Ninguém repete o par do ano passado" ligada={valores.evitarParAnterior} />
              ) : (
                <label className="rule caixa">
                  <input type="checkbox" name="evitarParAnterior" value="sim" defaultChecked={valores.evitarParAnterior} />
                  <p><b>Ninguém repete o par do ano passado.</b> Vale para quem estava em {origemNome ?? 'o grupo de origem'}. Quando dá, o sorteio evita repetir os pares do ano passado. Em grupo com menos de 6 pessoas, a regra não entra.</p>
                </label>
              )
            ) : null}
            {travadoPeloSorteio ? (
              <RegraTravada titulo="Eu também participo" ligada={valores.organizadorParticipa} />
            ) : (
              <label className="rule caixa">
                <input type="checkbox" name="organizadorParticipa" value="sim" defaultChecked={valores.organizadorParticipa} />
                <p><b>Eu também participo.</b> Você entra no sorteio como todo mundo e não vê quem tirou quem.</p>
              </label>
            )}
            {travadoPeloSorteio && (
              <>
                {valores.organizadorParticipa && <input type="hidden" name="organizadorParticipa" value="sim" />}
                {valores.evitarParAnterior && <input type="hidden" name="evitarParAnterior" value="sim" />}
              </>
            )}
          </div>
        </section>

        <div className="part actions">
          <BotaoEnviar enviando="Salvando">{textoBotao}</BotaoEnviar>
          <Link className="btn btn-outline" href={cancelar}>Cancelar</Link>
        </div>
      </form>
      <aside className="preview" aria-label="Prévia do convite">
        <p className="cap" style={{ marginBottom: 10 }}>Assim o convite aparece para quem recebe o link</p>
        <CapaPorta className="capa" arte={arte} fotoUrl={capaTipo === 'foto' ? previa : null} />
        <h3 className="slab h3">{nome || 'Nome do grupo'}</h3>
        <p className="cap">{descricao}</p>
        <div className="rows"><div><span>Participantes</span><span className="v gold">1 de {limite || '?'}</span></div></div>
      </aside>
    </div>
  );
}

/** Regra que o sorteio travou: linha de leitura com cadeado, no lugar da caixa desabilitada. */
function RegraTravada({ titulo, ligada }: { titulo: string; ligada: boolean }) {
  return (
    <div className="rule regra-travada">
      <IconeCadeado />
      <p><b>{titulo}:</b> {ligada ? 'sim' : 'não'}. Travado depois do sorteio.</p>
    </div>
  );
}
