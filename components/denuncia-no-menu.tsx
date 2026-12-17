import { denunciarItem } from '@/actions/denuncias';
import type { ItemDoMenu } from './menu-de-opcoes';

export type TipoDeDenuncia = 'grupo' | 'capa' | 'recado' | 'comentario' | 'apelido' | 'desejo' | 'mensagem_anonima' | 'mensagem_privada';

/** As categorias da denúncia, as mesmas do botão de bandeira e do menu ⋮. */
export const MOTIVOS_DA_DENUNCIA = [
  ['ofensivo', 'Ofensivo'],
  ['golpe_ou_spam', 'Golpe ou spam'],
  ['dado_pessoal', 'Dado pessoal exposto'],
  ['outro', 'Outro'],
] as const;

/**
 * "Denunciar ..." como item do menu ⋮ (plano de usabilidade 2.9, caso 4): abre a mesma
 * confirmação dos outros itens, com o motivo opcional, e agradece no próprio diálogo.
 * Quem é denunciado nunca sabe quem denunciou.
 */
export function itemDeDenuncia({ tipo, oQue, campos, separar }: { tipo: TipoDeDenuncia; oQue: string; campos: Record<string, string>; separar?: boolean }): ItemDoMenu {
  return {
    rotulo: `Denunciar ${oQue}`,
    separar,
    confirmar: {
      acao: denunciarItem,
      campos: { tipo, ...campos },
      titulo: `Denunciar ${oQue}?`,
      botao: 'Denunciar',
      enviando: 'Enviando',
      sucesso: 'Recebemos. Obrigado por avisar.',
      texto: (
        <>
          <p className="cap">A equipe do site analisa. Ninguém fica sabendo quem denunciou.</p>
          <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="label">O que há de errado? (opcional)</legend>
            {MOTIVOS_DA_DENUNCIA.map(([valor, texto]) => (
              <label key={valor} className="opcao">
                <input type="radio" name="categoria" value={valor} /> {texto}
              </label>
            ))}
          </fieldset>
          <div className="field">
            <label className="label" htmlFor={`motivo-${tipo}`}>Quer contar mais? (opcional)</label>
            <textarea id={`motivo-${tipo}`} name="motivo" className="input" maxLength={400} rows={3} />
          </div>
        </>
      ),
    },
  };
}
