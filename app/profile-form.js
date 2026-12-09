'use client';

import { useActionState, useEffect, useState } from 'react';
import { changePassword, saveProfile } from './actions';
import { COLORS } from '../lib/colors';

export default function ProfileForm({ me, takenColors, myColor, onSaved }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(saveProfile, null);
  const [color, setColor] = useState(me.color || '');
  const [pwState, pwAction, pwPending] = useActionState(changePassword, null);
  const taken = new Set(takenColors);

  useEffect(() => {
    if (state?.ok) onSaved?.();
  }, [state, onSaved]);

  useEffect(() => {
    if (!open) setColor(me.color || '');
  }, [open, me.color]);

  return (
    <section className="card profile">
      <div className="card-head">
        <h2>
          <span className="swatch" style={{ background: myColor }} />
          Your profile
        </h2>
        <button type="button" className="link" onClick={() => setOpen((o) => !o)}>
          {open ? 'Close' : 'Edit name, color & password'}
        </button>
      </div>

      {open && (
        <form action={action} className="profile-form">
          <div className="fields">
            <label className="wide">
              <span>Name on the board</span>
              <input name="name" defaultValue={state?.values?.name ?? me.name} required maxLength={24} autoComplete="username" />
              <small className="fine">You'll log in with your new name. All your past entries move over with you.</small>
            </label>
            <div className="wide">
              <span className="field-label">Color</span>
              <input type="hidden" name="color" value={color} />
              <div className="color-grid">
                <button
                  type="button"
                  className={`color-pick auto${color === '' ? ' on' : ''}`}
                  onClick={() => setColor('')}
                  title="Pick one for me"
                >
                  Auto
                </button>
                {COLORS.map((c) => {
                  const isTaken = taken.has(c.hex);
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      className={`color-pick${color === c.hex ? ' on' : ''}`}
                      style={{ '--c': c.hex }}
                      onClick={() => setColor(c.hex)}
                      disabled={isTaken}
                      title={isTaken ? `${c.name} (taken)` : c.name}
                      aria-label={isTaken ? `${c.name}, taken by someone else` : c.name}
                    />
                  );
                })}
              </div>
              <small className="fine">Faded colors are already being used by someone else.</small>
            </div>
          </div>
          <div className="form-foot">
            <button type="submit" className="primary" disabled={pending}>
              {pending ? 'Saving…' : 'Save profile'}
            </button>
            {state?.error && <p className="msg err">{state.error}</p>}
            {state?.ok && <p className="msg ok">{state.message}</p>}
          </div>
        </form>
      )}

      {open && (
        <form action={pwAction} className="profile-form pw-form" key={pwState?.ok ? 'done' : 'edit'}>
          <h3>Change password</h3>
          <div className="fields">
            <label className="wide">
              <span>Current password</span>
              <input name="current" type="password" required autoComplete="current-password" />
            </label>
            <label>
              <span>New password</span>
              <input name="next" type="password" required minLength={6} placeholder="At least 6 characters" autoComplete="new-password" />
            </label>
            <label>
              <span>New password again</span>
              <input name="confirm" type="password" required minLength={6} autoComplete="new-password" />
            </label>
          </div>
          <div className="form-foot">
            <button type="submit" className="primary" disabled={pwPending}>
              {pwPending ? 'Saving…' : 'Change password'}
            </button>
            {pwState?.error && <p className="msg err">{pwState.error}</p>}
            {pwState?.ok && <p className="msg ok">{pwState.message}</p>}
          </div>
        </form>
      )}
    </section>
  );
}
