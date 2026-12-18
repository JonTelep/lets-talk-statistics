import type { Term } from '@/lib/site';

export type Shade = 'month' | 'calendar' | 'fiscal' | 'none';

export type TermMark = {
  x: string;
  name: string;
  showLabel: boolean;
};

export function anchorDate(date: string, shade: Shade): string {
  if (shade === 'month') return `${date}-01`;
  if (shade === 'calendar') return `${date}-07-01`;
  const year = Number(date);
  return `${year - 1}-10-01`;
}

export function presidentOn(date: string, shade: Shade, terms: Term[]): Term | undefined {
  if (shade === 'none') return undefined;
  const anchor = anchorDate(date, shade);
  return terms.find((term) => term.start <= anchor && (term.end === null || anchor < term.end));
}

export function shortPresident(name: string): string {
  if (name === 'George H. W. Bush') return 'H.W. Bush';
  if (name === 'George W. Bush') return 'W. Bush';
  const parts = name.split(' ').filter(Boolean);
  return parts[parts.length - 1] ?? name;
}

export function termMarks(dates: string[], shade: Shade, terms: Term[]): TermMark[] {
  if (shade === 'none' || dates.length === 0) return [];
  const starts: { index: number; name: string; x: string }[] = [];
  let current = '';
  dates.forEach((date, index) => {
    const term = presidentOn(date, shade, terms);
    const key = term ? `${term.name}|${term.start}` : '';
    if (!term || key === current) return;
    current = key;
    starts.push({ index, name: term.name, x: date });
  });
  const minSpan = Math.max(3, Math.floor(dates.length / 14));
  return starts.map((mark, index) => {
    const next = starts[index + 1]?.index ?? dates.length;
    return {
      x: mark.x,
      name: shortPresident(mark.name),
      showLabel: next - mark.index >= minSpan,
    };
  });
}
