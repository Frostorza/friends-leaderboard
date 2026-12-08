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

// Deletes an entry only if it belongs to ownerKey (a lowercased name).
// Returns 'deleted', 'missing' or 'forbidden'.
export async function removeEntry(id, ownerKey) {
  const owns = (e) => e.name.toLowerCase() === ownerKey;
  if (!hasDb) {
    const i = memory.findIndex((e) => e.id === id);
    if (i < 0) return 'missing';
    if (!owns(memory[i])) return 'forbidden';
    memory.splice(i, 1);
    return 'deleted';
  }
  const raw = (await redis(['LRANGE', KEY, '0', '-1'])) || [];
  const match = raw.find((s) => JSON.parse(s).id === id);
  if (!match) return 'missing';
  if (!owns(JSON.parse(match))) return 'forbidden';
  await redis(['LREM', KEY, '1', match]);
  return 'deleted';
}

// Accounts. Each user: { key, name, password (salted scrypt hash), createdAt }
const USER_PREFIX = 'friends-leaderboard:user:';
const memoryUsers = globalThis.__leaderboardUsers ?? (globalThis.__leaderboardUsers = new Map());

export async function getUser(key) {
  if (!hasDb) return memoryUsers.get(key) || null;
  const raw = await redis(['GET', USER_PREFIX + key]);
  return raw ? JSON.parse(raw) : null;
}

// Returns false if the name is already taken.
export async function createUser(user) {
  if (!hasDb) {
    if (memoryUsers.has(user.key)) return false;
    memoryUsers.set(user.key, user);
    return true;
  }
  const result = await redis(['SET', USER_PREFIX + user.key, JSON.stringify(user), 'NX']);
  return result === 'OK';
}
