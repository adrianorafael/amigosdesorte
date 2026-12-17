/**
 * Datas no fuso de São Paulo (spec 0001, requisitos não funcionais). "Hoje", a
 * contagem de dias e a tarefa diária usam America/Sao_Paulo.
 */

export const FUSO = 'America/Sao_Paulo';

/** A data de hoje em São Paulo, como AAAA-MM-DD. */
export function hojeEmSaoPaulo(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

/** Dias inteiros de `de` até `ate` (AAAA-MM-DD). Negativo se `ate` já passou. */
export function diasEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split('-').map(Number) as [number, number, number];
  const [a2, m2, d2] = ate.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000);
}

/** Soma dias a uma data AAAA-MM-DD. */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** "23 de dezembro", "sábado, 23" e afins. */
export function formatarData(data: string, estilo: 'longo' | 'dia-da-semana' = 'longo'): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(a, m - 1, d, 12));
  if (estilo === 'dia-da-semana') {
    const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(dt);
    return `${semana}, ${d}`;
  }
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dt);
}

/** "1 dia", "13 dias". */
export function textoDias(n: number): string {
  return n === 1 ? '1 dia' : `${n} dias`;
}

/** Valor em centavos para "R$ 100" ou "R$ 89,90". */
export function formatarReais(centavos: number): string {
  const reais = centavos / 100;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(reais) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(reais);
}

/**
 * Há quanto tempo, para o feed do mural (spec 0006, RF-257): "agora", "há 5 min", "há 2 h",
 * "ontem", "há 3 dias" e, de uma semana para trás, a data ("12 de dez.").
 */
export function haQuantoTempo(quando: Date, agora: Date = new Date()): string {
  const segundos = Math.max(0, Math.floor((agora.getTime() - quando.getTime()) / 1000));
  if (segundos < 60) return 'agora';
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = diasEntre(hojeEmSaoPaulo(quando), hojeEmSaoPaulo(agora));
  if (dias <= 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: 'numeric', month: 'short' }).format(quando);
}
