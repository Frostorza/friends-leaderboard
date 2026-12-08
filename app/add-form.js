'use client';

import { useActionState, useEffect, useRef } from 'react';
import { addEarning, logOut } from './actions';

const QUICK = [20, 50, 100, 500, 1000];

export default function AddForm({ me, onSaved }) {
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
    <section className="card form">
      <div className="card-head">
        <h2>Log your earnings</h2>
        <form action={logOut} className="whoami">
          <span>
            Signed in as <strong>{me.name}</strong>
          </span>
          <button type="submit" className="link">
            Log out
          </button>
        </form>
      </div>
      <form action={action}>
        <div className="fields">
          <label className="wide">
            <span>Amount</span>
            <input ref={amountRef} name="amount" inputMode="decimal" placeholder="250, or -40 for a loss" defaultValue={v.amount} required />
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
        </div>
        <div className="form-foot">
          <button type="submit" className="primary" disabled={pending}>
            {pending ? 'Saving…' : 'Add to leaderboard'}
          </button>
          {state?.error && <p className="msg err">{state.error}</p>}
          {state?.ok && <p className="msg ok">{state.message}</p>}
        </div>
      </form>
    </section>
  );
}
