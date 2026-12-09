'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { formatCompact, formatMoney } from '../lib/format';

const HEIGHT = 320;

function niceTicks(min, max, count = 4) {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const err = raw / mag;
  const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v));
  return ticks;
}

function timeLabel(t, span) {
  const d = new Date(t);
  if (span <= 2 * 864e5) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: span < 3 * 36e5 ? '2-digit' : undefined });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function fullTime(t) {
  return new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function valueAt(s, t) {
  let v = 0;
  for (const p of s.pts) {
    if (p.t <= t) v = p.v;
    else break;
  }
  return v;
}

export default function RaceChart({ entries, since, now, colorOf, latestKey, rangeKey }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [mounted, setMounted] = useState(false);
  const [hoverT, setHoverT] = useState(null);
  const [focusKey, setFocusKey] = useState(null);
  const [pinnedKey, setPinnedKey] = useState(null);

  useEffect(() => {
    setMounted(true);
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const series = useMemo(() => {
    const map = new Map();
    for (const e of [...entries].sort((a, b) => a.at - b.at)) {
      const key = e.uid || e.name.toLowerCase();
      let s = map.get(key);
      if (!s) {
        s = { key, name: e.name, pts: [], total: 0 };
        map.set(key, s);
      }
      s.total += e.cents;
      s.pts.push({ t: e.at, v: s.total });
    }
    return [...map.values()]
      .map((s) => ({ ...s, color: colorOf(s.key) }))
      .sort((a, b) => b.total - a.total);
  }, [entries, colorOf]);

  const activeKey = pinnedKey || focusKey;

  if (!mounted || series.length === 0) {
    return (
      <div ref={wrapRef} className="chart-wrap" style={{ height: HEIGHT }}>
        {mounted && <p className="chart-empty">No earnings in this period yet. The race starts with the first entry.</p>}
      </div>
    );
  }

  const narrow = width < 520;
  const M = { top: 16, right: narrow ? 74 : 118, bottom: 30, left: 54 };
  const pw = width - M.left - M.right;
  const ph = HEIGHT - M.top - M.bottom;

  const firstT = Math.min(...series.map((s) => s.pts[0].t));
  let t0 = since > 0 ? since : firstT - Math.max((now - firstT) * 0.04, 60_000);
  t0 = Math.min(t0, now - 3_600_000);
  const t1 = now;
  const span = t1 - t0;

  const allV = series.flatMap((s) => s.pts.map((p) => p.v));
  const yTicks = niceTicks(Math.min(0, ...allV), Math.max(0, ...allV) * 1.06 || 100);
  const yMin = yTicks[0];
  const yMax = yTicks[yTicks.length - 1];

  const x = (t) => M.left + ((t - t0) / span) * pw;
  const y = (v) => M.top + ((yMax - v) / (yMax - yMin || 1)) * ph;

  const xTicks = [0, 1, 2, 3].map((i) => t0 + (span * (i + 0.5)) / 4);

  const pathFor = (s) => {
    let d = `M${x(t0).toFixed(1)},${y(0).toFixed(1)}`;
    for (const p of s.pts) d += `H${x(Math.max(p.t, t0)).toFixed(1)}V${y(p.v).toFixed(1)}`;
    return d + `H${x(t1).toFixed(1)}`;
  };

  // End-of-line labels, nudged apart so they never overlap.
  const GAP = 17;
  const ends = series.map((s) => ({ s, y: y(s.total) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y < ends[i - 1].y + GAP) ends[i].y = ends[i - 1].y + GAP;
  const floor = M.top + ph;
  for (let i = ends.length - 1; i >= 0; i--) {
    const limit = i === ends.length - 1 ? floor : ends[i + 1].y - GAP;
    if (ends[i].y > limit) ends[i].y = limit;
  }
  const showLabels = ends.length * GAP <= ph + GAP;

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const p = Math.min(1, Math.max(0, (px - M.left) / pw));
    setHoverT(t0 + p * span);
  };

  const hoverRows =
    hoverT != null
      ? series.map((s) => ({ s, v: valueAt(s, hoverT) })).sort((a, b) => b.v - a.v)
      : null;
  const hx = hoverT != null ? x(hoverT) : 0;
  const tipLeft = hx + 14 + 200 > width ? hx - 14 - 200 : hx + 14;

  const leader = series[0];

  return (
    <div ref={wrapRef} className="chart-wrap">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Cumulative earnings race. ${leader.name} leads with ${formatMoney(leader.total)}.`}
        onPointerMove={onMove}
        onPointerLeave={() => setHoverT(null)}
      >
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.left} x2={M.left + pw} y1={y(v)} y2={y(v)} className={v === 0 ? 'grid zero' : 'grid'} />
            <text x={M.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="tick">
              {formatCompact(v)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={HEIGHT - 8} textAnchor="middle" className="tick">
            {timeLabel(t, span)}
          </text>
        ))}

        {[...series].reverse().map((s) => {
          const dim = activeKey && activeKey !== s.key;
          return (
            <path
              key={`${s.key}-${rangeKey}`}
              d={pathFor(s)}
              pathLength="1"
              className={`race-line${dim ? ' dim' : ''}${activeKey === s.key ? ' focus' : ''}`}
              stroke={s.color}
            />
          );
        })}

        {series.map((s) => {
          const dim = activeKey && activeKey !== s.key;
          const cx = x(t1);
          const cy = y(s.total);
          return (
            <g key={s.key} opacity={dim ? 0.25 : 1}>
              {s.key === latestKey && <circle cx={cx} cy={cy} r="5" fill={s.color} className="pulse" />}
              <circle cx={cx} cy={cy} r="4.5" fill={s.color} className="end-dot" />
            </g>
          );
        })}

        {showLabels &&
          ends.map(({ s, y: ly }) => {
            const dim = activeKey && activeKey !== s.key;
            const name = s.name.length > (narrow ? 7 : 11) ? s.name.slice(0, narrow ? 6 : 10) + '…' : s.name;
            return (
              <g key={s.key} opacity={dim ? 0.3 : 1}>
                <text x={x(t1) + 10} y={ly} dy="0.32em" className="end-label">
                  {name}
                  {!narrow && <tspan className="end-value"> {formatCompact(s.total)}</tspan>}
                </text>
              </g>
            );
          })}

        {hoverT != null && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={M.top} y2={M.top + ph} className="crosshair" />
            {hoverRows.map(({ s, v }) => (
              <circle key={s.key} cx={hx} cy={y(v)} r="4" fill={s.color} className="end-dot" />
            ))}
          </g>
        )}
        <rect x={M.left} y={M.top} width={pw} height={ph} fill="transparent" />
      </svg>

      {hoverRows && (
        <div className="chart-tip" style={{ left: tipLeft, top: M.top }}>
          <div className="tip-time">{fullTime(hoverT)}</div>
          {hoverRows.slice(0, 8).map(({ s, v }, i) => (
            <div key={s.key} className="tip-row">
              <span className="swatch" style={{ background: s.color }} />
              <span className="tip-name">
                {i + 1}. {s.name}
              </span>
              <span className="tip-val">{formatMoney(v)}</span>
            </div>
          ))}
          {hoverRows.length > 8 && <div className="tip-more">+{hoverRows.length - 8} more</div>}
        </div>
      )}

      <div className="legend">
        {series.map((s) => (
          <button
            key={s.key}
            type="button"
            className={`legend-chip${activeKey === s.key ? ' on' : ''}${activeKey && activeKey !== s.key ? ' off' : ''}`}
            onMouseEnter={() => setFocusKey(s.key)}
            onMouseLeave={() => setFocusKey(null)}
            onClick={() => setPinnedKey((k) => (k === s.key ? null : s.key))}
          >
            <span className="swatch" style={{ background: s.color }} />
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
