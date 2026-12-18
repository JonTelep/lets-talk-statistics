// Chart colors. Each light color is at least 4.5:1 on #fafaf9.
// Each dark color is at least 4.5:1 on #1c1917.

export const LINE_COLORS_LIGHT = ['#1d4ed8', '#0f766e', '#9a3412', '#44403c', '#6b21a8', '#3f6212'];
export const LINE_COLORS_DARK = ['#93c5fd', '#5eead4', '#fdba74', '#e7e5e4', '#c4b5fd', '#86efac'];

const SHARE_LIGHT: Record<string, string> = {
  coal: '#44403c',
  natural_gas: '#1d4ed8',
  nuclear: '#1e3a8a',
  hydro: '#0f766e',
  wind: '#4338ca',
  solar: '#b45309',
  petroleum: '#9a3412',
  other: '#57534e',
};

const SHARE_DARK: Record<string, string> = {
  coal: '#e7e5e4',
  natural_gas: '#93c5fd',
  nuclear: '#bae6fd',
  hydro: '#5eead4',
  wind: '#c4b5fd',
  solar: '#fcd34d',
  petroleum: '#fdba74',
  other: '#d6d3d1',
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

export function seriesColor(id: string, index: number, isDark: boolean): string {
  const key = family(id);
  if (key) return (isDark ? SHARE_DARK : SHARE_LIGHT)[key];
  const palette = isDark ? LINE_COLORS_DARK : LINE_COLORS_LIGHT;
  return palette[index % palette.length];
}

export function getChartTheme(isDark: boolean) {
  return {
    tooltip: {
      backgroundColor: isDark ? '#292524' : '#ffffff',
      border: `1px solid ${isDark ? '#44403c' : '#e8e6e5'}`,
      borderRadius: '10px',
      color: isDark ? '#fafaf9' : '#0c0a09',
      fontSize: 13,
    },
    axis: {
      stroke: isDark ? '#a8a29e' : '#57534e',
      fontSize: 12,
    },
    grid: {
      strokeDasharray: '3 3',
      stroke: isDark ? '#44403c' : '#e8e6e5',
    },
  };
}
