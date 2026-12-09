'use server';

import { revalidatePath } from 'next/cache';
import { addEntry, createUser, getUserById, getUserByName, removeEntry, setPassword, updateProfile } from '../lib/store';
import { endSession, getCurrentUser, hashPassword, startSession, verifyPassword } from '../lib/auth';
import { isColor } from '../lib/colors';
import { formatMoney } from '../lib/format';

const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,23}$/u;
const NAME_RULE = 'Use up to 24 letters, numbers or spaces for your name.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function cleanName(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

export async function signUp(_prev, formData) {
  const name = cleanName(formData.get('name'));
  const password = String(formData.get('password') || '');
  const invite = String(formData.get('invite') || '');
  const values = { name, invite };

  if (!NAME_RE.test(name)) return { error: NAME_RULE, values };
  if (password.length < 6) return { error: 'Password needs at least 6 characters.', values };
  if (password.length > 200) return { error: 'That password is too long.', values };
  const required = process.env.LEADERBOARD_PIN;
  if (required && invite !== required) {
    await sleep(500);
    return { error: 'Wrong invite code. Ask whoever runs the leaderboard.', values };
  }

  try {
    const user = await createUser({ name, password: hashPassword(password) });
    if (!user) return { error: `"${name}" already has an account. Log in instead.`, values };
    await startSession(user.id);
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
    const user = name ? await getUserByName(name) : null;
    if (!user || !verifyPassword(password, user.password)) {
      await sleep(500);
      return { error: 'Wrong name or password.', values };
    }
    await startSession(user.id);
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

export async function saveProfile(_prev, formData) {
  const me = await getCurrentUser();
  if (!me) return { error: 'Log in first.' };
  const name = cleanName(formData.get('name'));
  const color = String(formData.get('color') || '');
  const values = { name, color };

  if (!NAME_RE.test(name)) return { error: NAME_RULE, values };
  if (color && !isColor(color)) return { error: 'Pick one of the colors shown.', values };

  try {
    const result = await updateProfile(me.id, { name, color });
    if (result === 'taken') return { error: `Someone else is already called "${name}".`, values };
  } catch (err) {
    return { error: `Couldn't save: ${err.message}`, values };
  }
  revalidatePath('/');
  return { ok: true, message: 'Profile saved.', values };
}

export async function changePassword(_prev, formData) {
  const me = await getCurrentUser();
  if (!me) return { error: 'Log in first.' };
  const current = String(formData.get('current') || '');
  const next = String(formData.get('next') || '');
  const confirm = String(formData.get('confirm') || '');

  if (next.length < 6) return { error: 'New password needs at least 6 characters.' };
  if (next.length > 200) return { error: 'That password is too long.' };
  if (next !== confirm) return { error: "The new passwords don't match." };
  try {
    const user = await getUserById(me.id);
    if (!user || !verifyPassword(current, user.password)) {
      await sleep(500);
      return { error: 'Your current password is wrong.' };
    }
    await setPassword(me.id, hashPassword(next));
  } catch (err) {
    return { error: `Couldn't change your password: ${err.message}` };
  }
  return { ok: true, message: 'Password changed. Use the new one next time you log in.' };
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
    await addEntry({ id: crypto.randomUUID(), uid: me.id, name: me.name, cents, note, at: Date.now() });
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
    const result = await removeEntry(String(id), me.id);
    if (result === 'forbidden') return { error: 'You can only delete your own entries.' };
  } catch (err) {
    return { error: `Couldn't delete: ${err.message}` };
  }
  revalidatePath('/');
  return { ok: true };
}
