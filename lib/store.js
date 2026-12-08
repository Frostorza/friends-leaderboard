// Storage: Upstash Redis over its REST API (what Vercel's "Upstash for Redis"
// storage integration sets up). With no database connected, it falls back to
// in-memory storage so `npm run dev` works out of the box.

const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEY = 'friends-leaderboard:entries';

export const hasDb = Boolean(DB_URL && DB_TOKEN);

const memory = globalThis.__leaderboardMemory ?? (globalThis.__leaderboardMemory = []);

async function redis(command) {
  const res = await fetch(DB_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${DB_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || `Database error ${res.status}`);
  return data.result;
}

// Newest first. Each entry: { id, name, cents, note, at }
export async function getEntries() {
  if (!hasDb) return [...memory];
  const raw = (await redis(['LRANGE', KEY, '0', '-1'])) || [];
  return raw.map((s) => JSON.parse(s));
}

export async function addEntry(entry) {
  if (!hasDb) {
    memory.unshift(entry);
    return;
  }
  await redis(['LPUSH', KEY, JSON.stringify(entry)]);
}

export async function removeEntry(id) {
  if (!hasDb) {
    const i = memory.findIndex((e) => e.id === id);
    if (i >= 0) memory.splice(i, 1);
    return i >= 0;
  }
  const raw = (await redis(['LRANGE', KEY, '0', '-1'])) || [];
  const match = raw.find((s) => JSON.parse(s).id === id);
  if (!match) return false;
  await redis(['LREM', KEY, '1', match]);
  return true;
}
