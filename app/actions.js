'use server';

import { revalidatePath } from 'next/cache';
import { addEntry, removeEntry } from '../lib/store';
import { formatMoney } from '../lib/format';

function pinOk(pin) {
  const required = process.env.LEADERBOARD_PIN;
  return !required || String(pin || '') === required;
}

export async function addEarning(_prev, formData) {
  const name = String(formData.get('name') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const rawAmount = String(formData.get('amount') || '').replace(/[$,\s]/g, '');
  const note = String(formData.get('note') || '').trim().slice(0, 120);
  const pin = String(formData.get('pin') || '');
  const values = { name, amount: rawAmount, note, pin };

  if (!name) return { error: 'Enter a name.', values };
  const cents = Math.round(Number(rawAmount) * 100);
  if (!rawAmount || !Number.isFinite(cents) || cents === 0) {
    return { error: 'Enter an amount, like 250 or -40 for a loss.', values };
  }
  if (Math.abs(cents) > 100_000_000_00) return { error: 'That amount is too large.', values };
  if (!pinOk(pin)) return { error: 'Wrong PIN.', values };

  try {
    await addEntry({ id: crypto.randomUUID(), name, cents, note, at: Date.now() });
  } catch (err) {
    return { error: `Couldn't save: ${err.message}`, values };
  }
  revalidatePath('/');
  return {
    ok: true,
    message: `Added ${formatMoney(cents)} for ${name}.`,
    values: { name, amount: '', note: '', pin },
  };
}

export async function deleteEarning(id, pin) {
  if (!pinOk(pin)) return { error: 'Wrong PIN.' };
  try {
    await removeEntry(String(id));
  } catch (err) {
    return { error: `Couldn't delete: ${err.message}` };
  }
  revalidatePath('/');
  return { ok: true };
}
