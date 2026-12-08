'use server';

import { revalidatePath } from 'next/cache';
import { addEntry, createUser, getUser, removeEntry } from '../lib/store';
import { endSession, getCurrentUser, hashPassword, startSession, verifyPassword } from '../lib/auth';
import { formatMoney } from '../lib/format';

const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,23}$/u;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cleanName(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

export async function signUp(_prev, formData) {
  const name = cleanName(formData.get('name'));
  const password = String(formData.get('password') || '');
  const invite = String(formData.get('invite') || '');
  const values = { name, invite };

  if (!NAME_RE.test(name)) return { error: 'Use up to 24 letters, numbers or spaces for your name.', values };
  if (password.length < 6) return { error: 'Password needs at least 6 characters.', values };
  if (password.length > 200) return { error: 'That password is too long.', values };
  const required = process.env.LEADERBOARD_PIN;
  if (required && invite !== required) {
    await sleep(500);
    return { error: 'Wrong invite code. Ask whoever runs the leaderboard.', values };
  }

  const key = name.toLowerCase();
  try {
    const created = await createUser({ key, name, password: hashPassword(password), createdAt: Date.now() });
    if (!created) return { error: `"${name}" already has an account. Log in instead.`, values };
    await startSession(key);
  } catch (err) {
    return { error: `Couldn't create your account: ${err.message}`, values };
  }
  revalidatePath('/');
  return { ok: true };
}

export async function logIn(_prev, formData) {
  const name = cleanName(formData.get('name'));
  const password = String(formData.get('password') || '');
  const values = { name };
  try {
    const user = name ? await getUser(name.toLowerCase()) : null;
    if (!user || !verifyPassword(password, user.password)) {
      await sleep(500);
      return { error: 'Wrong name or password.', values };
    }
    await startSession(user.key);
  } catch (err) {
    return { error: `Couldn't log in: ${err.message}`, values };
  }
  revalidatePath('/');
  return { ok: true };
}

export async function logOut() {
  await endSession();
  revalidatePath('/');
}

export async function addEarning(_prev, formData) {
  const me = await getCurrentUser();
  if (!me) return { error: 'Log in first.' };

  const rawAmount = String(formData.get('amount') || '').replace(/[$,\s]/g, '');
  const note = String(formData.get('note') || '').trim().slice(0, 120);
  const values = { amount: rawAmount, note };

  const cents = Math.round(Number(rawAmount) * 100);
  if (!rawAmount || !Number.isFinite(cents) || cents === 0) {
    return { error: 'Enter an amount, like 250 or -40 for a loss.', values };
  }
  if (Math.abs(cents) > 100_000_000_00) return { error: 'That amount is too large.', values };

  try {
    await addEntry({ id: crypto.randomUUID(), name: me.name, cents, note, at: Date.now() });
  } catch (err) {
    return { error: `Couldn't save: ${err.message}`, values };
  }
  revalidatePath('/');
  return { ok: true, message: `Added ${formatMoney(cents)}.`, values: { amount: '', note: '' } };
}

export async function deleteEarning(id) {
  const me = await getCurrentUser();
  if (!me) return { error: 'Log in first.' };
  try {
    const result = await removeEntry(String(id), me.key);
    if (result === 'forbidden') return { error: 'You can only delete your own entries.' };
  } catch (err) {
    return { error: `Couldn't delete: ${err.message}` };
  }
  revalidatePath('/');
  return { ok: true };
}
