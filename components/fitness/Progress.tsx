import React, { useId, useState } from 'react';
import { Day } from './data';
import { Tabs, Title } from './ui';

const metrics = [
  { key: 'weight', icon: 'weight', label: 'Kilo', unit: 'kg' },
  { key: 'fat', icon: 'fat', label: 'Yağ Oranı', unit: '%' },
  { key: 'muscle', icon: 'muscle', label: 'Kas Kütlesi', unit: 'kg' },
  { key: 'waist', icon: 'weight', label: 'Ölçüler', unit: 'cm' },
] as const;

export function measurements(days: Record<string, Day> = {}) {
  return Object.entries(days).flatMap(([date, day]) => day.measurement ? [{ date, ...day.measurement }] : [])
    .sort((a, b) => a.date.localeCompare(b.date));
}

type Entry = ReturnType<typeof measurements>[number];

function Series({ entries, metric, spark }: { entries: Entry[]; metric: typeof metrics[number]; spark?: boolean }) {
  const id = useId();
  const points = entries.flatMap(entry => entry[metric.key] === undefined ? [] : [{ date: entry.date, value: entry[metric.key]! }]);
  const values = points.map(point => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 1);
  const step = Math.max(.5, Math.ceil(span / 1.25) / 2);
  const axisTop = Math.ceil((max + step / 2) / step) * step;
  const start = Date.parse(points[0]?.date ?? '');
  const end = Date.parse(points.at(-1)?.date ?? '');
  const color = metric.key === 'muscle' ? '#d3b7ef' : '#a4e3cb';
  const x1 = spark ? 0 : 42;
  const x2 = spark ? 225 : 695;
  const base = spark ? 58 : 119;
  const top = spark ? 9 : 13;
  const xy = points.map(({ value }, i) => [
    start === end ? x2 : x1 + (x2 - x1) * (Date.parse(points[i].date) - start) / (end - start),
    spark ? base - 7 - (base - top - 14) * ((value - min + (span - (max - min)) / 2) / span)
      : 11 + 27 * (axisTop - value) / step,
  ]);
  const line = xy.map(([x, y], i) => {
    if (!i) return 'M' + x + ' ' + y;
    const [px, py] = xy[i - 1];
    const middle = (x + px) / 2;
    return `C${middle} ${py} ${middle} ${y} ${x} ${y}`;
  }).join(' ');
  const last = points.at(-1);
  const labelY = Math.max(0, (xy.at(-1)?.[1] ?? 0) - 36);
  const month = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' });
  return <svg className={spark ? 'spark' : 'chart'} viewBox={spark ? '0 0 225 60' : '0 0 720 155'} preserveAspectRatio="none" role="img" aria-label={metric.label}>
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={color} stopOpacity=".25" /><stop offset="1" stopColor={color} stopOpacity=".02" /></linearGradient></defs>
    {!spark && Array.from({ length: 5 }, (_, i) => <g key={i}>
      <path d={`M42 ${11 + i * 27}H695`} stroke="#ffffff12" />
      {points.length > 0 && <text x="4" y={15 + i * 27} fill="#b6b8c5" fontSize="12">{(axisTop - i * step).toLocaleString('tr-TR')}</text>}
    </g>)}
    {xy.length > 1 && <><path d={`${line} V${base}H${x1}Z`} fill={`url(#${id})`} /><path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" /></>}
    {xy.map(([x,y], index) => !spark && <circle key={points[index].date} cx={x} cy={y} r={index === xy.length - 1 ? 4 : 2} fill={color} />)}
    {!spark && !xy.length && <text x="360" y="76" fill="#a4a6b1" textAnchor="middle">Henüz ölçüm kaydı yok.</text>}
    {!spark && last && <>
      <rect x="614" y={labelY} width="81" height="27" rx="9" fill="#303e3d" />
      <text x="654.5" y={labelY + 18} textAnchor="middle" fill="#e1f3ea" fontSize="13">{last.value.toFixed(1)} {metric.unit}</text>
      {(start === end ? [end] : [start, (start + end) / 2, end]).map((value, index, dates) => (
        <text key={value} x={dates.length === 1 ? 695 : 42 + 653 * index / 2} y="145"
          textAnchor={index === 0 && dates.length > 1 ? 'start' : index === dates.length - 1 ? 'end' : 'middle'}
          fill="#a4a6b1" fontSize="12">{month.format(value)}</text>
      ))}
    </>}
  </svg>;
}

export function Metrics({ entries, onOpen }: { entries: Entry[]; onOpen?: () => void }) {
  return <div className="metrics">{metrics.slice(0, 3).map(metric => {
    const latest = entries.at(-1)?.[metric.key];
    const previous = entries.at(-2)?.[metric.key];
    const delta = latest !== undefined && previous !== undefined ? latest - previous : undefined;
    return <button type="button" key={metric.key} className="card metric" onClick={onOpen} disabled={!onOpen}>
      <Title icon={metric.icon}>{metric.label}</Title>
      <div className="value">{latest?.toFixed(1) ?? '—'} <span className="unit">{metric.unit}</span></div>
      <div className="delta mint">{delta === undefined ? '—' : `${delta > 0 ? '↑ +' : delta < 0 ? '↓ ' : ''}${delta.toFixed(1)} ${metric.unit}`}</div>
      <Series entries={entries} metric={metric} spark />
    </button>;
  })}</div>;
}

export function ProgressChart({ entries }: { entries: Entry[] }) {
  const [tab, setTab] = useState(0);
  return <article className="card chartcard">
    <div className="row between"><Title icon="chart">Gelişim</Title><Tabs labels={metrics.map(metric => metric.label)} selected={tab} onSelect={setTab} /></div>
    <Series entries={entries} metric={metrics[tab]} />
  </article>;
}
