'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, timeAgo } from '../lib/format';
import AddForm from './add-form';
import AuthPanel from './auth-panel';
import DeleteButton from './delete-button';
import RaceChart from './race-chart';
import Confetti from './confetti';
import { AnimatedMoney } from './use-tween';
import ProfileForm from './profile-form';
import { AUTO_ORDER } from '../lib/colors';

// Dark-surface categorical palette, in fixed order. Colour follows the friend, never their rank.
const OTHER = '#5b6472';
const DAY = 864e5;
const POLL_MS = 4000;
const BIG_WIN = Math.round(Number(process.env.NEXT_PUBLIC_BIG_WIN || 1000) * 100);
const RANGES = [
  { key: 'all', label: 'All time', ms: 0 },
  { key: 'month', label: '30 days', ms: 30 * DAY },
  { key: 'week', label: '7 days', ms: 7 * DAY },
  { key: 'day', label: '24 hours', ms: DAY },
];
const MEDALS = ['🥇', '🥈', '🥉'];

const keyOf = (e) => e.uid || e.name.toLowerCase();

function buildBoard(entries) {
  const byKey = new Map();
  for (const e of [...entries].sort((a, b) => a.at - b.at)) {
    const key = keyOf(e);
    const row = byKey.get(key) || { key, name: e.name, cents: 0, count: 0, best: 0, first: e.at };
    row.cents += e.cents;
    row.count += 1;
    row.best = Math.max(row.best, e.cents);
    byKey.set(key, row);
  }
  return [...byKey.values()].sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function hypeFor(e) {
  const n = e.name;
  const amt = formatMoney(Math.abs(e.cents));
  const lines =
    e.cents >= BIG_WIN
      ? [`🐋 WHALE ALERT: ${n} just dropped ${amt}`, `🚨 Big money! ${n} +${amt}`, `💎 ${n} hit a ${amt} jackpot`]
      : e.cents > 0
        ? [`💰 ${n} just banked ${amt}`, `🚀 ${n} is cooking: +${amt}`, `🤑 Cha-ching! ${n} +${amt}`, `📈 ${n} stacks another ${amt}`]
        : [`💀 ${n} took an L: −${amt}`, `📉 ${n} is down ${amt}`, `🫠 Rough one for ${n} (−${amt})`];
  return { text: lines[hash(e.id) % lines.length], tone: e.cents >= BIG_WIN ? 'gold' : e.cents > 0 ? 'good' : 'bad' };
}

function computeBadges(entries, now) {
  const badges = new Map();
  const add = (key, icon, label) => {
    if (!badges.has(key)) badges.set(key, []);
    badges.get(key).push({ icon, label });
  };
  if (!entries.length) return badges;
  const all = buildBoard(entries);

  const week = buildBoard(entries.filter((e) => e.at >= now - 7 * DAY));
  if (week[0]?.cents > 0) add(week[0].key, '🔥', 'On fire');

  const biggest = entries.reduce((m, e) => (e.cents > (m?.cents ?? 0) ? e : m), null);
  if (biggest) add(keyOf(biggest), '🐋', 'Whale');

  const grinder = [...all].sort((a, b) => b.count - a.count);
  if (grinder[0]?.count >= 3 && grinder[0].count > (grinder[1]?.count ?? 0)) add(grinder[0].key, '🎯', 'Grinder');

  const veterans = all.filter((r) => r.first < now - 3 * DAY).length;
  for (const r of all) {
    if (r.cents < 0) add(r.key, '📉', 'Down bad');
    if (veterans > 0 && r.first >= now - 3 * DAY) add(r.key, '🌱', 'Rookie');
  }
  return badges;
}

function useFlip(deps) {
  const els = useRef(new Map());
  const tops = useRef(new Map());
  useLayoutEffect(() => {
    const next = new Map();
    els.current.forEach((el, key) => {
      if (!el) return;
      const top = el.offsetTop;
      next.set(key, top);
      const prev = tops.current.get(key);
      if (prev != null && prev !== top) {
        el.style.transition = 'none';
        el.style.transform = `translateY(${prev - top}px)`;
        requestAnimationFrame(() => {
          el.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1)';
          el.style.transform = '';
        });
      }
    });
    tops.current = next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return (key) => (el) => {
    if (el) els.current.set(key, el);
    else els.current.delete(key);
  };
}

export default function Dashboard({ initialEntries, serverNow, me, needsInvite, hasDb, loadError, title }) {
  const [entries, setEntries] = useState(initialEntries);
  const [now, setNow] = useState(serverNow);
  const [rangeKey, setRangeKey] = useState('all');
  const [online, setOnline] = useState(!loadError);
  const [toasts, setToasts] = useState([]);
  const confetti = useRef(null);
  const prev = useRef(null);

  const pushToast = useCallback((t) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 5000);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/entries', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setEntries(data.entries);
      setOnline(true);
    } catch {
      setOnline(false);
    }
    setNow(Date.now());
  }, []);

  // Live updates: poll while the tab is visible, and catch up the moment it's focused again.
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  // Turn new entries into hype: toasts, overtakes, lead changes and confetti.
  useEffect(() => {
    const board = buildBoard(entries);
    const order = board.map((r) => r.key);
    const names = new Map(board.map((r) => [r.key, r.name]));
    const p = prev.current;
    prev.current = { ids: new Set(entries.map((e) => e.id)), order, names };
    if (!p) return;
    const fresh = entries.filter((e) => !p.ids.has(e.id));
    if (!fresh.length) return;

    let party = false;
    for (const e of fresh.slice(0, 3).reverse()) {
      pushToast(hypeFor(e));
      if (e.cents >= BIG_WIN) party = true;
    }
    if (order[0] && p.order[0] && order[0] !== p.order[0]) {
      pushToast({ text: `👑 ${names.get(order[0])} just took the #1 spot from ${p.names.get(p.order[0])}!`, tone: 'gold' });
      party = true;
    } else {
      for (const k of new Set(fresh.map((e) => keyOf(e)))) {
        const was = p.order.indexOf(k);
        const is = order.indexOf(k);
        if (was > is && is >= 0) {
          pushToast({ text: `🏎️ ${names.get(k)} passed ${p.names.get(p.order[is])} for #${is + 1}`, tone: 'good' });
        }
      }
    }
    if (party) confetti.current?.fire();
  }, [entries, pushToast]);

  const range = RANGES.find((r) => r.key === rangeKey);
  const since = range.ms ? now - range.ms : 0;
  const inRange = useMemo(() => entries.filter((e) => e.at >= since), [entries, since]);
  const board = useMemo(() => buildBoard(inRange), [inRange]);
  const prevRank = useMemo(() => {
    const before = buildBoard(inRange.filter((e) => e.at < now - DAY));
    return new Map(before.map((r, i) => [r.key, i]));
  }, [inRange, now]);
  const badges = useMemo(() => computeBadges(entries, now), [entries, now]);

  const colorMap = useMemo(() => {
    const m = new Map();
    for (const e of [...entries].sort((a, b) => a.at - b.at)) {
      const k = keyOf(e);
      if (!m.has(k)) m.set(k, e.color || null);
    }
    // People without a chosen colour get the next unused one in the fixed order.
    const taken = new Set([...m.values()].filter(Boolean));
    const free = AUTO_ORDER.filter((c) => !taken.has(c));
    for (const [k, c] of m) if (!c) m.set(k, free.shift() || OTHER);
    return m;
  }, [entries]);
  const colorOf = useCallback((k) => colorMap.get(k) || OTHER, [colorMap]);

  const pot = inRange.reduce((s, e) => s + e.cents, 0);
  const biggest = inRange.reduce((m, e) => (e.cents > (m?.cents ?? 0) ? e : m), null);
  const lead = board.length > 1 ? board[0].cents - board[1].cents : null;
  const hot = buildBoard(entries.filter((e) => e.at >= now - 7 * DAY))[0];
  const top = Math.max(1, ...board.map((r) => r.cents));
  const latestKey = inRange[0] ? keyOf(inRange[0]) : null;

  const rowRef = useFlip([board.map((r) => r.key).join('|')]);

  return (
    <main>
      <header className="hero">
        <p className={`live ${online ? '' : 'off'}`}>
          <span className="live-dot" />
          {online ? 'Live' : 'Reconnecting…'}
        </p>
        <h1>{title}</h1>
        <p className="sub">
          {board.length
            ? `${board.length} ${board.length === 1 ? 'friend' : 'friends'} in the race · ${range.label.toLowerCase()}`
            : 'Nobody on the board yet. Log the first win below.'}
        </p>
      </header>

      {!hasDb && (
        <p className="banner">
          No database connected, so entries are kept in memory and will disappear. On Vercel, add Upstash Redis under
          Storage to make them stick.
        </p>
      )}
      {loadError && <p className="banner err">Couldn't load the leaderboard: {loadError}</p>}

      <nav className="tabs" aria-label="Time range">
        {RANGES.map((r) => (
          <button key={r.key} type="button" className={r.key === rangeKey ? 'active' : ''} onClick={() => setRangeKey(r.key)}>
            {r.label}
          </button>
        ))}
      </nav>

      <section className="stats">
        <div className="stat">
          <span className="stat-label">Total pot</span>
          <AnimatedMoney cents={pot} className={`stat-value ${pot < 0 ? 'neg' : ''}`} />
          <span className="stat-sub">{inRange.length} entries</span>
        </div>
        <div className="stat">
          <span className="stat-label">Biggest win</span>
          {biggest ? (
            <>
              <AnimatedMoney cents={biggest.cents} className="stat-value" />
              <span className="stat-sub">{biggest.name}{biggest.note ? ` · ${biggest.note}` : ''}</span>
            </>
          ) : (
            <span className="stat-value muted">—</span>
          )}
        </div>
        <div className="stat">
          <span className="stat-label">👑 Lead</span>
          {lead != null ? (
            <>
              <AnimatedMoney cents={lead} className="stat-value" />
              <span className="stat-sub">{board[0].name} over {board[1].name}</span>
            </>
          ) : (
            <span className="stat-value muted">—</span>
          )}
        </div>
        <div className="stat">
          <span className="stat-label">🔥 Hottest this week</span>
          {hot && hot.cents > 0 ? (
            <>
              <AnimatedMoney cents={hot.cents} className="stat-value" />
              <span className="stat-sub">{hot.name}</span>
            </>
          ) : (
            <span className="stat-value muted">—</span>
          )}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>The race</h2>
          <span className="hint">Hover to rewind · click a name to spotlight</span>
        </div>
        <RaceChart entries={inRange} since={since} now={now} colorOf={colorOf} latestKey={latestKey} rangeKey={rangeKey} />
      </section>

      <section className="card board">
        <h2>Standings</h2>
        {board.length === 0 ? (
          <p className="empty">No earnings in this period.</p>
        ) : (
          <ol>
            {board.map((row, i) => {
              const was = prevRank.get(row.key);
              const move = was == null ? (row.first >= now - DAY ? 'new' : null) : was - i;
              const above = board[i - 1];
              return (
                <li key={row.key} ref={rowRef(row.key)} className={`${i < 3 ? `podium p${i + 1}` : ''}${me?.id === row.key ? ' mine' : ''}`}>
                  <span className="rank">{MEDALS[i] || i + 1}</span>
                  <div className="who">
                    <div className="name-row">
                      <div className="name-wrap">
                        <span className="swatch" style={{ background: colorOf(row.key) }} />
                        <strong>{row.name}</strong>
                        {me?.id === row.key && <span className="you">YOU</span>}
                        {move === 'new' && <span className="move new">NEW</span>}
                        {typeof move === 'number' && move > 0 && <span className="move up">▲{move}</span>}
                        {typeof move === 'number' && move < 0 && <span className="move down">▼{-move}</span>}
                        {(badges.get(row.key) || []).map((b) => (
                          <span key={b.label} className="badge" title={b.label}>
                            {b.icon} <span className="badge-label">{b.label}</span>
                          </span>
                        ))}
                      </div>
                      <AnimatedMoney cents={row.cents} className={`amount ${row.cents < 0 ? 'neg' : ''}`} />
                    </div>
                    <div className="bar">
                      <span style={{ width: `${Math.max(0, (row.cents / top) * 100)}%`, background: colorOf(row.key) }} />
                    </div>
                    <div className="meta">
                      {row.count} {row.count === 1 ? 'entry' : 'entries'}
                      {i === 0 && lead != null && ` · leading by ${formatMoney(lead)}`}
                      {i > 0 && ` · ${formatMoney(above.cents - row.cents)} behind ${above.name}`}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {me ? (
        <>
          <AddForm me={me} onSaved={load} />
          <ProfileForm
            me={me}
            takenColors={[...colorMap].filter(([k]) => k !== me.id).map(([, c]) => c)}
            myColor={colorMap.get(me.id)}
            onSaved={load}
          />
        </>
      ) : (
        <AuthPanel needsInvite={needsInvite} />
      )}

      <section className="card activity">
        <h2>Recent activity</h2>
        {entries.length === 0 ? (
          <p className="empty">Nothing logged yet.</p>
        ) : (
          <ul>
            {entries.slice(0, 20).map((e) => (
              <li key={e.id} className={e.at > now - 60_000 ? 'fresh' : ''}>
                <div>
                  <span className="swatch" style={{ background: colorOf(keyOf(e)) }} />
                  <strong>{e.name}</strong>{' '}
                  <span className={`amount ${e.cents < 0 ? 'neg' : ''}`}>
                    {e.cents > 0 ? '+' : ''}
                    {formatMoney(e.cents)}
                  </span>
                  {e.note && <span className="note"> · {e.note}</span>}
                  <div className="meta">{timeAgo(e.at, now)}</div>
                </div>
                {me && keyOf(e) === me.id && (
                  <DeleteButton id={e.id} label={`your ${formatMoney(e.cents)}`} onDone={load} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
      <Confetti ref={confetti} />
    </main>
  );
}
