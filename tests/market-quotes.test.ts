import { afterEach, describe, expect, it } from 'vitest';
import { setHttp } from '../src/http';
import { fetchChart } from '../src/yahoo';
import { fetchQuoteCard, keyIndices, withData, INDEX_LIST, type QuoteCard } from '../src/data/market';

const ok = (body: unknown) => ({ status: 200, headers: {}, text: JSON.stringify(body) });
/** Respuesta de Yahoo como la manda ^MERV: cierres sí, apertura/máximo/mínimo vacíos. */
const closeOnly = {
  chart: { result: [{ meta: { currency: 'ARS', shortName: 'S&P MERVAL' }, timestamp: [1, 2, 3],
    indicators: { quote: [{ close: [100, 102, 101], open: [null, null, null], high: [null, null, null], low: [null, null, null], volume: [0, 0, 0] }] } }] },
};
afterEach(() => setHttp(async () => { throw new Error('sin red'); }));

describe('cotizaciones sin OHL (Merval)', () => {
  it('la tarjeta se arma solo con cierres', async () => {
    setHttp(async () => ok(closeOnly));
    const c = await fetchQuoteCard('^MERV', 'Merval');
    expect(c.price).toBe(101);
    expect(c.changePct).toBeCloseTo((101 / 102 - 1) * 100, 6);
    expect(c.spark).toEqual([100, 102, 101]);
  });
  it('el modo estricto (análisis técnico) sigue descartando velas incompletas', async () => {
    setHttp(async () => ok(closeOnly));
    expect((await fetchChart('^MERV', '1mo', '1d')).bars).toHaveLength(0);
    expect((await fetchChart('^MERV', '1mo', '1d', true)).bars).toHaveLength(3);
  });
});

describe('filas sin datos', () => {
  const card = (symbol: string, price: number | null): QuoteCard => ({ symbol, name: symbol, price, currency: null, changePct: null, spark: [], asOf: null });
  it('withData oculta las que no tienen precio', () => {
    expect(withData([card('A', 1), card('^MERV', null)]).map((c) => c.symbol)).toEqual(['A']);
  });
  it('keyIndices no repite S&P 500, Bitcoin, oro ni petróleo, y oculta el Merval si no responde', () => {
    const all = INDEX_LIST.map((i) => card(i.symbol, i.symbol === '^MERV' ? null : 1));
    const shown = keyIndices(all).map((c) => c.symbol);
    expect(shown).toEqual(['^IXIC', '^DJI', '^VIX']);
    expect(keyIndices(INDEX_LIST.map((i) => card(i.symbol, 1))).map((c) => c.symbol)).toContain('^MERV');
  });
});
