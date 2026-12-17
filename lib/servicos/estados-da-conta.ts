/**
 * Estado da conta na lista de usuários (spec 0003, seção 15). Arquivo à parte, sem
 * `node:crypto`, porque a lista da administração usa os nomes no navegador. Os nomes da
 * interface seguem o pedido do dono; no banco, "suspensa" é `sancoes.tipo = 'restricao'` e
 * "bloqueada" é `'suspensao'`.
 */
export const ESTADOS_DA_CONTA = {
  ativa: 'Ativa',
  suspensa: 'Suspensa',
  bloqueada: 'Bloqueada',
  banida: 'Banida',
} as const;
export type EstadoDaConta = keyof typeof ESTADOS_DA_CONTA;
