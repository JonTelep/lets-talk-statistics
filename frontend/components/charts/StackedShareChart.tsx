'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartMotion } from '@/components/motion/InView';
import { useShade } from '@/components/providers/ShadeProvider';
import { useChartTheme } from '@/hooks/useChartTheme';
import TermLabel from '@/components/charts/TermLabel';
import { axisTick, seriesColor } from '@/components/charts/theme';
import { formatCompact, formatDateLabel, formatExact, lineLabel } from '@/lib/format';
import { termMarks, type Shade } from '@/lib/presidents';
import type { Series, Term } from '@/lib/site';

export default function StackedShareChart({
  series,
  shade,
  frequency,
  terms,
  scale = 'percent',
}: {
  series: Series[];
  shade: Shade;
  frequency: string;
  terms: Term[];
  scale?: 'percent' | 'absolute';
}) {
  const { enabled } = useShade();
  const { isDark, tooltipStyle, gridStyle, baseline } = useChartTheme();
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 639px)');
    const apply = () => setNarrow(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);
  const unit = scale === 'percent' ? 'Percent' : series.every((item) => item.units === series[0]?.units) ? series[0]?.units ?? '' : '';
  const published = useMemo(() => {
    const lookup = new Map<string, Map<string, string>>();
    series.forEach((item) => {
      lookup.set(item.id, new Map(item.points.map((point) => [point.date, point.value])));
    });
    return lookup;
  }, [series]);

  const { rows, marks } = useMemo(() => {
    const dates = Array.from(new Set(series.flatMap((item) => item.points.map((point) => point.date)))).sort();
    const nextRows = dates.map((date) => {
      const row: Record<string, string | number | null> = { date };
      series.forEach((item) => {
        const value = published.get(item.id)?.get(date);
        row[item.id] = value === undefined ? null : Number(value);
      });
      return row;
    });
    return { rows: nextRows, marks: termMarks(dates, shade, terms) };
  }, [published, series, shade, terms]);

  const tickEvery = Math.max(1, Math.ceil(rows.length / 6));
  const showMarkers = enabled && shade !== 'none';

  return (
    <ChartMotion>
      {unit ? <p className="chart-meta mb-2">Unit: {unit}</p> : null}
      <div className="h-72 w-full sm:h-96">
        <ResponsiveContainer key={enabled ? 'shade-on' : 'shade-off'} width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: showMarkers ? 28 : 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={gridStyle.stroke} strokeDasharray={gridStyle.strokeDasharray} />
            {showMarkers &&
              marks.map((mark) => (
                <ReferenceLine
                  key={`${mark.x}-${mark.name}`}
                  x={mark.x}
                  stroke="var(--term-rule)"
                  strokeWidth={1}
                  ifOverflow="extendDomain"
                  label={!narrow && mark.showLabel ? {
                    value: mark.name,
                    content: (props) => (
                      <TermLabel viewBox={props.viewBox as { x?: number } | undefined} value={mark.name} />
                    ),
                  } : undefined}
                />
              ))}
            <XAxis
              dataKey="date"
              tick={axisTick}
              tickFormatter={(value) => formatDateLabel(String(value), frequency)}
              interval={tickEvery - 1}
              axisLine={baseline}
              tickLine={false}
            />
            <YAxis
              tick={axisTick}
              tickFormatter={(value) => (scale === 'percent' ? `${Number(value).toFixed(0)}` : formatCompact(Number(value)))}
              axisLine={false}
              tickLine={false}
              width={scale === 'percent' ? 40 : 52}
              domain={scale === 'percent' ? [0, 100] : ['auto', 'auto']}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ stroke: 'var(--accent)', strokeWidth: 1 }}
              labelFormatter={(value) => formatDateLabel(String(value), frequency)}
              formatter={(value, name, item) => {
                const date = String(item?.payload?.date ?? '');
                const seriesId = String(item?.dataKey ?? '');
                const stored = published.get(seriesId)?.get(date);
                if (stored === undefined) return [null, null];
                const suffix = scale === 'percent' ? ' percent' : unit ? ` ${unit}` : '';
                return [`${formatExact(stored)}${suffix}`, String(name)];
              }}
            />
            <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--font-sans), Inter, sans-serif' }} />
            {series.map((item) => (
              <Area
                key={item.id}
                type="monotone"
                dataKey={item.id}
                name={lineLabel(item.name, item.units, series)}
                stackId="share"
                stroke={seriesColor(item.id, series.indexOf(item), isDark)}
                fill={seriesColor(item.id, series.indexOf(item), isDark)}
                fillOpacity={0.9}
                strokeWidth={1.5}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartMotion>
  );
}
