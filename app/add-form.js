'use client';

import { useActionState, useEffect, useRef } from 'react';
import { addEarning } from './actions';

const QUICK = [20, 50, 100, 500, 1000];

export default function AddForm({ names, needsPin, onSaved }) {
  const [state, action, pending] = useActionState(addEarning, null);
  const amountRef = useRef(null);
  const v = state?.values || {};

  useEffect(() => {
    if (state?.ok) onSaved?.();
  }, [state, onSaved]);

  const setAmount = (n) => {
    if (amountRef.current) {
      amountRef.current.value = String(n);
      amountRef.current.focus();
    }
  };

  return (
    <form action={action} className="card form">
      <h2>Log earnings</h2>
      <div className="fields">
        <label>
          <span>Who</span>
          <input name="name" list="friend-names" placeholder="Name" defaultValue={v.name} required autoComplete="off" />
          <datalist id="friend-names">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
        <label>
          <span>Amount</span>
          <input ref={amountRef} name="amount" inputMode="decimal" placeholder="250 or -40" defaultValue={v.amount} required />
        </label>
        <div className="quick wide">
          {QUICK.map((n) => (
            <button key={n} type="button" onClick={() => setAmount(n)}>
              +${n.toLocaleString('en-US')}
            </button>
          ))}
          <button type="button" className="loss" onClick={() => setAmount(-50)}>
            −$50
          </button>
        </div>
        <label className="wide">
          <span>What for (optional)</span>
          <input name="note" placeholder="Side gig, poker night, sold a bike…" defaultValue={v.note} maxLength={120} />
        </label>
        {needsPin && (
          <label>
            <span>Group PIN</span>
            <input name="pin" type="password" placeholder="PIN" defaultValue={v.pin} required />
          </label>
        )}
      </div>
      <div className="form-foot">
        <button type="submit" className="primary" disabled={pending}>
          {pending ? 'Saving…' : 'Add to leaderboard'}
        </button>
        {state?.error && <p className="msg err">{state.error}</p>}
        {state?.ok && <p className="msg ok">{state.message}</p>}
      </div>
    </form>
  );
}
