// Storage: Upstash Redis over its REST API (what Vercel's "Upstash for Redis"
// storage integration sets up). With no database connected, it falls back to
// in-memory storage so `npm run dev` works out of the box.

const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const ENTRIES = 'friends-leaderboard:entries';
const USER = 'friends-leaderboard:user:'; // user:<id>   -> user record
const NAME = 'friends-leaderboard:name:'; // name:<key>  -> user id (for renamed / new accounts)

export const hasDb = Boolean(DB_URL && DB_TOKEN);

const memory = globalThis.__leaderboardMemory ?? (globalThis.__leaderboardMemory = []);
const memoryKv = globalThis.__leaderboardKv ?? (globalThis.__leaderboardKv = new Map());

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

// Tiny key/value layer so accounts work with or without a database.
async function kvGet(key) {
  return hasDb ? redis(['GET', key]) : (memoryKv.get(key) ?? null);
}
async function kvMget(keys) {
  if (!keys.length) return [];
  return hasDb ? redis(['MGET', ...keys]) : keys.map((k) => memoryKv.get(k) ?? null);
}
async function kvSet(key, value, onlyIfNew = false) {
  if (!hasDb) {
    if (onlyIfNew && memoryKv.has(key)) return false;
    memoryKv.set(key, value);
    return true;
  }
  const result = await redis(onlyIfNew ? ['SET', key, value, 'NX'] : ['SET', key, value]);
  return result === 'OK';
}
async function kvDel(key) {
  if (hasDb) await redis(['DEL', key]);
  else memoryKv.delete(key);
}

// ---------- Users ----------
// A user's id is the lowercased name they first signed up with and never changes,
// so entries stay theirs after a rename. Record: { id, name, color, password, createdAt }

export const nameKey = (name) => name.trim().toLowerCase();

export async function getUserById(id) {
  const raw = await kvGet(USER + id);
  if (!raw) return null;
  const user = JSON.parse(raw);
  return { color: '', ...user, id }; // older records have no id/color fields
}

export async function getUserByName(name) {
  const key = nameKey(name);
  const id = await kvGet(NAME + key);
  if (id) return getUserById(id);
  // Accounts created before renames existed have no name index.
  const user = await getUserById(key);
  return user && nameKey(user.name) === key ? user : null;
}

// Is this name free for `forId` to use?
async function nameAvailable(name, forId) {
  const key = nameKey(name);
  const owner = await kvGet(NAME + key);
  if (owner && owner !== forId) return false;
  const legacy = await getUserById(key);
  if (legacy && legacy.id !== forId) return false;
  return true;
}

// Returns false if the name is already taken.
export async function createUser({ name, password }) {
  const id = nameKey(name);
  if (!(await nameAvailable(name, id))) return false;
  const user = { id, name, color: '', password, createdAt: Date.now() };
  if (!(await kvSet(USER + id, JSON.stringify(user), true))) return false;
  await kvSet(NAME + id, id);
  return user;
}

// Returns 'ok' or 'taken'.
export async function updateProfile(id, { name, color }) {
  const user = await getUserById(id);
  if (!user) throw new Error('Account not found');
  const oldKey = nameKey(user.name);
  const newKey = nameKey(name);
  if (newKey !== oldKey) {
    if (!(await nameAvailable(name, id))) return 'taken';
    if (!(await kvSet(NAME + newKey, id, true)) && (await kvGet(NAME + newKey)) !== id) return 'taken';
    if ((await kvGet(NAME + oldKey)) === id) await kvDel(NAME + oldKey);
  }
  await kvSet(USER + id, JSON.stringify({ ...user, name, color }));
  return 'ok';
}

export async function setPassword(id, passwordHash) {
  const user = await getUserById(id);
  if (!user) throw new Error('Account not found');
  await kvSet(USER + id, JSON.stringify({ ...user, password: passwordHash }));
}

// ---------- Entries ----------
// Each stored entry: { id, uid, name, cents, note, at }. Older entries may lack uid;
// they belong to whoever signed up with that name.

const ownerOf = (e) => e.uid || nameKey(e.name);

async function readRaw() {
  if (!hasDb) return [...memory];
  const raw = (await redis(['LRANGE', ENTRIES, '0', '-1'])) || [];
  return raw.map((s) => JSON.parse(s));
}

// Newest first, with each person's current name and colour filled in.
export async function getEntries() {
  const entries = await readRaw();
  const ids = [...new Set(entries.map(ownerOf))];
  const users = new Map();
  const raws = await kvMget(ids.map((id) => USER + id));
  raws.forEach((r, i) => r && users.set(ids[i], JSON.parse(r)));
  return entries.map((e) => {
    const uid = ownerOf(e);
    const u = users.get(uid);
    return { ...e, uid, name: u ? u.name : e.name, color: u?.color || '' };
  });
}

export async function addEntry(entry) {
  if (!hasDb) {
    memory.unshift(entry);
    return;
  }
  await redis(['LPUSH', ENTRIES, JSON.stringify(entry)]);
}

// Deletes an entry only if it belongs to ownerId. Returns 'deleted', 'missing' or 'forbidden'.
export async function removeEntry(id, ownerId) {
  if (!hasDb) {
    const i = memory.findIndex((e) => e.id === id);
    if (i < 0) return 'missing';
    if (ownerOf(memory[i]) !== ownerId) return 'forbidden';
    memory.splice(i, 1);
    return 'deleted';
  }
  const raw = (await redis(['LRANGE', ENTRIES, '0', '-1'])) || [];
  const match = raw.find((s) => JSON.parse(s).id === id);
  if (!match) return 'missing';
  if (ownerOf(JSON.parse(match)) !== ownerId) return 'forbidden';
  await redis(['LREM', ENTRIES, '1', match]);
  return 'deleted';
}
