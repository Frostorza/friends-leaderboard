'use client';

import { useActionState, useState } from 'react';
import { logIn, signUp } from './actions';

export default function AuthPanel({ needsInvite }) {
  const [mode, setMode] = useState('login');
  const [loginState, loginAction, loggingIn] = useActionState(logIn, null);
  const [signupState, signupAction, signingUp] = useActionState(signUp, null);
  const isLogin = mode === 'login';
  const state = isLogin ? loginState : signupState;
  const v = state?.values || {};

  return (
    <section className="card form auth">
      <div className="card-head">
        <h2>{isLogin ? 'Log in to add your earnings' : 'Join the leaderboard'}</h2>
        <div className="seg">
          <button type="button" className={isLogin ? 'on' : ''} onClick={() => setMode('login')}>
            Log in
          </button>
          <button type="button" className={!isLogin ? 'on' : ''} onClick={() => setMode('signup')}>
            Sign up
          </button>
        </div>
      </div>

      <form key={mode} action={isLogin ? loginAction : signupAction}>
        <div className="fields">
          <label>
            <span>Your name</span>
            <input name="name" placeholder="Name on the board" defaultValue={v.name} required autoComplete="username" maxLength={24} />
          </label>
          <label>
            <span>Password</span>
            <input
              name="password"
              type="password"
              placeholder={isLogin ? 'Password' : 'At least 6 characters'}
              required
              minLength={isLogin ? undefined : 6}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
            />
          </label>
          {!isLogin && needsInvite && (
            <label className="wide">
              <span>Invite code</span>
              <input name="invite" placeholder="Ask whoever runs the leaderboard" defaultValue={v.invite} required />
            </label>
          )}
        </div>
        {!isLogin && (
          <p className="fine">
            Already on the board? Sign up with the exact same name and your past entries become yours.
          </p>
        )}
        <div className="form-foot">
          <button type="submit" className="primary" disabled={loggingIn || signingUp}>
            {isLogin ? (loggingIn ? 'Logging in…' : 'Log in') : signingUp ? 'Creating account…' : 'Create account'}
          </button>
          {state?.error && <p className="msg err">{state.error}</p>}
        </div>
      </form>
    </section>
  );
}
