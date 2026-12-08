'use client';

import { useTransition } from 'react';
import { deleteEarning } from './actions';

export default function DeleteButton({ id, label, needsPin, onDone }) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    let pin = '';
    if (needsPin) {
      pin = window.prompt(`Enter the group PIN to delete ${label}`) ?? '';
      if (!pin) return;
    } else if (!window.confirm(`Delete ${label}?`)) {
      return;
    }
    startTransition(async () => {
      const res = await deleteEarning(id, pin);
      if (res?.error) window.alert(res.error);
      else onDone?.();
    });
  }

  return (
    <button type="button" className="delete" onClick={onClick} disabled={pending} aria-label={`Delete ${label}`}>
      {pending ? '…' : '×'}
    </button>
  );
}
