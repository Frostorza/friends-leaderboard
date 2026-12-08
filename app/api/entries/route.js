import { getEntries } from '../../../lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return Response.json({ entries: await getEntries(), now: Date.now() });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
