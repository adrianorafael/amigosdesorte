/** Campos dos formulários da administração, renderizados no servidor. */
import { CATEGORIAS, PRAZOS, type TipoDeMedida } from '@/lib/servicos/administracao';

export function CampoMotivo({ id, rotulo = 'Motivo', dica = 'De 10 a 500 caracteres. Fica na auditoria e nunca aparece para a pessoa.', opcional = false }: { id: string; rotulo?: string; dica?: string; opcional?: boolean }) {
  return (
    <div className="field">
      <label className="label" htmlFor={id}>{opcional ? `${rotulo} (opcional)` : rotulo}</label>
      <textarea id={id} name="motivo" className="input" minLength={10} maxLength={500} required={!opcional} aria-describedby={`${id}-dica`} />
      <span className="hint" id={`${id}-dica`}>{dica}</span>
    </div>
  );
}

const PRAZO_TEXTO = (d: number | null) => (d === null ? 'Sem prazo' : `${d} dias`);

export function CamposDaMedida({ usuarioId, tipo, prefixo }: { usuarioId: string; tipo: TipoDeMedida | 'saida_forcada'; prefixo: string }) {
  const prazos = tipo === 'restricao' || tipo === 'suspensao' ? PRAZOS[tipo] : [];
  return (
    <>
      <input type="hidden" name="usuarioId" value={usuarioId} />
      <input type="hidden" name="tipo" value={tipo} />
      {prazos.length > 0 && (
        <div className="field">
          <label className="label" htmlFor={`${prefixo}-dias`}>Prazo</label>
          <select id={`${prefixo}-dias`} name="dias" className="input" defaultValue={String(prazos[0])}>
            {prazos.map((d) => <option key={String(d)} value={d === null ? 'sem-prazo' : String(d)}>{PRAZO_TEXTO(d)}</option>)}
          </select>
        </div>
      )}
      <div className="field">
        <label className="label" htmlFor={`${prefixo}-categoria`}>Categoria</label>
        <select id={`${prefixo}-categoria`} name="categoria" className="input" defaultValue="" required>
          <option value="" disabled>Escolha</option>
          {Object.entries(CATEGORIAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </div>
      <CampoMotivo id={`${prefixo}-motivo`} opcional dica="Se escrever, de 10 a 500 caracteres. Fica na auditoria e nunca aparece para a pessoa." />
    </>
  );
}
