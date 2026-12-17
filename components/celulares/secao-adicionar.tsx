import { FormAdicionarCelulares } from './form-adicionar';

/**
 * RF-233: a seção "Adicionar números", a mesma em Organizar > Entrar pelo celular e em
 * Convidar. Quem chama confere antes que a pessoa organiza o grupo (RN-233).
 */
export function SecaoAdicionarNumeros({ grupoId }: { grupoId: string }) {
  return (
    <section aria-labelledby="t-adicionar">
      <h2 className="slab h3" id="t-adicionar">Adicionar números</h2>
      <p>Cadastre o celular de quem você vai convidar e mande o link do grupo de sempre. Quem abrir o link entra com o número e cria um PIN. Só números desta lista entram.</p>
      <FormAdicionarCelulares grupoId={grupoId} />
    </section>
  );
}
