'use client';
import { BotaoDenunciar } from './botao-denunciar';

/** Denunciar o grupo pela página do convite, com o botão comum de denúncia. */
export function DenunciarGrupo({ codigo }: { codigo: string }) {
  return <BotaoDenunciar tipo="grupo" oQue="este grupo" campos={{ codigo }} comTexto />;
}
