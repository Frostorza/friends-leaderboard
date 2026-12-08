import { getEntries, hasDb } from '../lib/store';
import { getCurrentUser } from '../lib/auth';
import Dashboard from './dashboard';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let entries = [];
  let me = null;
  let loadError = null;
  try {
    [entries, me] = await Promise.all([getEntries(), getCurrentUser()]);
  } catch (err) {
    loadError = err.message;
  }

  return (
    <Dashboard
      initialEntries={entries}
      serverNow={Date.now()}
      me={me}
      needsInvite={Boolean(process.env.LEADERBOARD_PIN)}
      hasDb={hasDb}
      loadError={loadError}
      title={process.env.NEXT_PUBLIC_LEADERBOARD_TITLE || 'Money Leaderboard'}
    />
  );
}
