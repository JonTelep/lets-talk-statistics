'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
import { markerPoints } from '@/lib/markers';
import { termMarks, type Shade } from '@/lib/presidents';
import type { Series, Term } from '@/lib/site';

function useNarrowScreen() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 639px)');
    const apply = () => setNarrow(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);
  return narrow;
}

function labelsFit(names: string[], lasts: Array<number | null>): boolean {
  if (names.length === 0 || names.length > 3) return false;
  if (names.some((name) => name.length > 28)) return false;
  const values = lasts.filter((value): value is number => value != null);
  if (values.length !== names.length) return false;
  if (values.length < 2) return true;
  const span = Math.max(...values) - Math.min(...values);
  if (span === 0) return false;
  const sorted = [...values].sort((a, b) => a - b);
  for (let index = 1; index < sorted.length; index += 1) {
    if ((sorted[index] - sorted[index - 1]) / span < 0.12) return false;
  }
  return true;
}

function EndLabel({
  x,
  y,
  index,
  value,
  name,
  lastIndex,
  color,
}: {
  x?: number;
  y?: number;
  index?: number;
  value?: number | string | null;
  name: string;
  lastIndex: number;
  color: string;
}) {
  if (index !== lastIndex || x == null || y == null || value == null || value === '') return null;
  return (
    <text x={x + 8} y={y} fill={color} fontSize={11} dominantBaseline="middle" className="end-label">
      {name}
    </text>
  );
}

export default function TimeChart({
  series,
  shade,
  frequency,
  terms,
  markers,
}: {
  series: Series[];
  shade: Shade;
  frequency: string;
  terms: Term[];
  markers?: 'peak_1970_latest';
}) {
  const { enabled } = useShade();
  const { isDark, tooltipStyle, gridStyle, baseline } = useChartTheme();
  const narrow = useNarrowScreen();
  const unit = series.every((item) => item.units === series[0]?.units) ? series[0]?.units : '';
  const markerByDate = useMemo(() => {
    if (markers !== 'peak_1970_latest' || series.length !== 1) return new Map<string, { value: string; date: string }>();
    return new Map(markerPoints(series[0].points).map((marker) => [marker.date, marker]));
  }, [markers, series]);
  const { rows, marks } = useMemo(() => {
    const maps = series.map((item) => new Map(item.points.map((point) => [point.date, Number(point.value)])));
    const dates = Array.from(new Set(series.flatMap((item) => item.points.map((point) => point.date)))).sort();
    const nextRows = dates.map((date) => {
      const row: Record<string, string | number | null> = { date };
      series.forEach((item, index) => {
        const value = maps[index].get(date);
        row[item.id] = value === undefined ? null : value;
      });
      return row;
    });
    return { rows: nextRows, marks: termMarks(dates, shade, terms) };
  }, [series, shade, terms]);

  const names = series.map((item) => lineLabel(item.name, item.units, series));
  const lastIndexes = series.map((item) => {
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      if (typeof rows[index][item.id] === 'number') return index;
    }
    return -1;
  });
  const lasts = lastIndexes.map((index, seriesIndex) => {
    if (index < 0) return null;
    const value = rows[index][series[seriesIndex].id];
    return typeof value === 'number' ? value : null;
  });
  const showEnd = !narrow && labelsFit(names, lasts);
  const showMarkers = enabled && shade !== 'none';

  const renderDot = (props: { cx?: number; cy?: number; payload?: { date?: string } }) => {
    const date = props.payload?.date;
    const marker = date ? markerByDate.get(date) : undefined;
    if (!marker || props.cx == null || props.cy == null) return <g key={date} />;
    const above = props.cy > 48;
    const valueY = above ? props.cy - 18 : props.cy + 16;
    const yearY = above ? props.cy - 6 : props.cy + 28;
    return (
      <g key={date}>
        <circle cx={props.cx} cy={props.cy} r={3.5} fill="var(--accent)" />
        <text x={props.cx} y={valueY} textAnchor="middle" fill="var(--text-primary)" fontSize={11} className="end-label">
          {`${formatExact(marker.value)} kWh`}
        </text>
        <text x={props.cx} y={yearY} textAnchor="middle" fill="var(--text-muted)" fontSize={11} className="end-label">
          {marker.date}
        </text>
      </g>
    );
  };

  const tickEvery = Math.max(1, Math.ceil(rows.length / 6));
  const top = markers === 'peak_1970_latest' ? 36 : showMarkers ? 28 : 8;

  return (
    <ChartMotion>
      {unit ? <p className="chart-meta mb-2">Unit: {unit}</p> : null}
      <div className="h-72 w-full sm:h-96">
        <ResponsiveContainer key={enabled ? 'shade-on' : 'shade-off'} width="100%" height="100%">
          <LineChart data={rows} margin={{ top, right: showEnd ? 112 : 12, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={gridStyle.stroke} strokeDasharray={gridStyle.strokeDasharray} />
            {showMarkers &&
              marks.map((mark) => (
                <ReferenceLine
                  key={`${mark.x}-${mark.name}`}
                  x={mark.x}
                  stroke="var(--term-rule)"
                  strokeWidth={1}
                  ifOverflow="extendDomain"
                  label={mark.showLabel && !narrow ? {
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
              tickFormatter={(value) => formatCompact(Number(value))}
              axisLine={false}
              tickLine={false}
              width={52}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ stroke: 'var(--accent)', strokeWidth: 1 }}
              labelFormatter={(value) => formatDateLabel(String(value), frequency)}
              formatter={(value, name, item) => {
                const id = String(item?.dataKey ?? '');
                const match = series.find((entry) => entry.id === id);
                const units = match?.units ? ` ${match.units}` : '';
                return [`${formatExact(String(value ?? ''))}${units}`, String(name)];
              }}
            />
            {!showEnd && <Legend wrapperStyle={{ fontSize: 12, fontFamily: 'var(--font-sans), Inter, sans-serif' }} />}
            {series.map((item, index) => (
              <Line
                key={item.id}
                type="monotone"
                dataKey={item.id}
                name={names[index]}
                stroke={seriesColor(item.id, index, isDark)}
                dot={markers === 'peak_1970_latest' ? renderDot : false}
                activeDot={{ r: 4, fill: 'var(--accent)', stroke: 'var(--surface-900)', strokeWidth: 1 }}
                strokeWidth={1.5}
                connectNulls
                isAnimationActive={false}
                label={showEnd ? (props) => (
                  <EndLabel
                    x={typeof props.x === 'number' ? props.x : undefined}
                    y={typeof props.y === 'number' ? props.y : undefined}
                    index={typeof props.index === 'number' ? props.index : undefined}
                    value={props.value as number | string | null | undefined}
                    name={names[index]}
                    lastIndex={lastIndexes[index]}
                    color={seriesColor(item.id, index, isDark)}
                  />
                ) : undefined}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartMotion>
  );
}
