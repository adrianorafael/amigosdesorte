/** Amigos Kids, fatia 4 (spec 0002, RF-091, RN-64): validação do desejo e a rota da lista da criança. */
import { describe, expect, it } from 'vitest';
import { esquemaDesejo } from '@/lib/esquemas/desejo';
import { rota } from '@/lib/rotas';

const G = '11111111-1111-4111-8111-111111111111';
const C = '22222222-2222-4222-8222-222222222222';
const item = (titulo: string, observacao = '', preco = '', link = '') => esquemaDesejo.safeParse({ titulo, observacao, preco, link });

describe('desejo da criança, mesmos campos e limites da lista dos adultos (RN-64)', () => {
  it('aceita título, detalhes, preço em reais e link https', () => {
    const r = item('Bicicleta aro 16', 'azul', '350', 'https://loja.example.com/bike');
    expect(r.success && r.data).toEqual({ titulo: 'Bicicleta aro 16', observacao: 'azul', preco: 35000, link: 'https://loja.example.com/bike' });
  });

  it('recusa título vazio ou longo, preço inválido e link sem https', () => {
    expect(item('').success).toBe(false);
    expect(item('x'.repeat(81)).success).toBe(false);
    expect(item('Bola', '', 'dez').success).toBe(false);
    expect(item('Bola', '', '', 'http://loja.example.com').success).toBe(false);
  });

  it('a rota da lista fica em português, kebab-case, sem query string', () => {
    expect(rota.listaDaCrianca(G, C)).toBe(`/grupos/${G}/amigos-kids/${C}/lista-de-desejos`);
  });
});
