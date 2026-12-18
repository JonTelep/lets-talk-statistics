// Series colors. Light values are the muted Tableau 10 set.
// Dark values are lighter hues of the same families so they stay readable on the ink canvas.
// These colors name a series. They are not a good versus bad scale.

export const LINE_COLORS_LIGHT = [
  'var(--series-1)',
  'var(--series-2)',
  'var(--series-3)',
  'var(--series-4)',
  'var(--series-5)',
  'var(--series-6)',
  'var(--series-7)',
  'var(--series-8)',
];

const SHARE_LIGHT: Record<string, string> = {
  coal: 'var(--series-coal)',
  natural_gas: 'var(--series-natural-gas)',
  nuclear: 'var(--series-nuclear)',
  hydro: 'var(--series-hydro)',
  wind: 'var(--series-wind)',
  solar: 'var(--series-solar)',
  petroleum: 'var(--series-petroleum)',
  other: 'var(--series-other)',
};

function family(id: string): string | undefined {
  if (id.includes('coal')) return 'coal';
  if (id.includes('natural_gas')) return 'natural_gas';
  if (id.includes('nuclear')) return 'nuclear';
  if (id.includes('hydro')) return 'hydro';
  if (id.includes('wind')) return 'wind';
  if (id.includes('solar')) return 'solar';
  if (id.includes('petroleum')) return 'petroleum';
  if (id.includes('other')) return 'other';
  return undefined;
}

export function seriesColor(id: string, index: number, _isDark: boolean): string {
  const key = family(id);
  if (key) return (SHARE_LIGHT)[key];
  const palette = LINE_COLORS_LIGHT;
  return palette[index % palette.length];
}

export const axisTick = {
  fill: 'var(--text-muted)',
  fontSize: 11,
  fontFamily: 'var(--font-mono), ui-monospace, monospace',
};

export function getChartTheme(_isDark: boolean) {
  return {
    tooltip: {
      backgroundColor: 'var(--surface-900)',
      border: '1px solid var(--border)',
      borderRadius: '2px',
      boxShadow: 'none',
      color: 'var(--text-primary)',
      fontSize: 13,
      fontFamily: 'var(--font-sans), Inter, system-ui, sans-serif',
    },
    axis: {
      stroke: 'var(--text-muted)',
      fontSize: 12,
    },
    grid: {
      strokeDasharray: '1 4',
      stroke: 'var(--grid)',
    },
    baseline: {
      stroke: 'var(--baseline)',
      strokeWidth: 1.5,
    },
    hover: 'var(--accent)',
    termRule: 'var(--term-rule)',
  };
}
