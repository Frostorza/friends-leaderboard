import { getEntries, hasDb } from '../lib/store';
import Dashboard from './dashboard';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let entries = [];
  let loadError = null;
  try {
    entries = await getEntries();
  } catch (err) {
    loadError = err.message;
  }

  return (
    <Dashboard
      initialEntries={entries}
      serverNow={Date.now()}
      needsPin={Boolean(process.env.LEADERBOARD_PIN)}
      hasDb={hasDb}
      loadError={loadError}
      title={process.env.NEXT_PUBLIC_LEADERBOARD_TITLE || 'Money Leaderboard'}
    />
  );
}
