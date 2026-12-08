'use client';

import { useTransition } from 'react';
import { deleteEarning } from './actions';

export default function DeleteButton({ id, label, onDone }) {
  const [pending, startTransition] = useTransition();

  function onClick() {
    if (!window.confirm(`Delete ${label}?`)) return;
    startTransition(async () => {
      const res = await deleteEarning(id);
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
