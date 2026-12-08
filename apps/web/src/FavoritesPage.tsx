import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { favoriteKinds as kinds, favoriteTitle as title, useFavorites } from './favorites-context'
import type { FavoriteKind as Kind, FavoriteTarget as Target } from './favorites-context'

import { API_URL as API } from './config'
export default function FavoritesPage() {
  const { token, favorites, ready, busy: updating, signIn, signOut, change } = useFavorites()
  const location = useLocation()
  const navigate = useNavigate()
  const register = location.pathname === '/register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [targets, setTargets] = useState<Target[]>([])
  const [kind, setKind] = useState<Kind>('team')
  const [targetId, setTargetId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) return
    let active = true
    fetch(API + '/' + (kind === 'match' ? 'matches' : kind + 's'))
      .then(async response => {
        if (!response.ok) throw new Error('Could not load available items')
        const data = await response.json() as Target[]
        if (active) setTargets(data)
      }).catch(err => { if (active) setError(String(err)) })
    return () => { active = false }
  }, [kind, token])

  async function authenticate(event: FormEvent) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      if (register) {
        const result = await fetch(API + '/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
        if (!result.ok) throw new Error(result.status === 409 ? 'Email already registered' : 'Registration failed')
      }
      const result = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      if (!result.ok) throw new Error('Sign in failed')
      const data = await result.json() as { accessToken: string }
      signIn(data.accessToken)
      setPassword('')
    } catch (err) { setError(String(err)) } finally { setBusy(false) }
  }

  if (!token) {
    return <main className="main">
      <section className="auth-shell" aria-labelledby="viewer-auth-heading">
        <div className="auth-shell__icon" aria-hidden="true">FI</div>
        <p className="eyebrow">Football Intelligence account</p>
        <h1 id="viewer-auth-heading">{register ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-shell__description">
          {register ? 'Join the match centre to follow your favourite teams, players and competitions.' : 'Sign in to manage your favourite football teams, players and matches.'}
        </p>
        <form className="auth-form" onSubmit={authenticate}>
          <div className="auth-form__field">
            <label htmlFor="viewer-email">Email address</label>
            <input id="viewer-email" type="email" placeholder="you@example.com" autoComplete="email" required
              value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="auth-form__field">
            <label htmlFor="viewer-password">Password</label>
            <input id="viewer-password" type="password" placeholder={register ? 'Create a password' : 'Enter your password'}
              autoComplete={register ? 'new-password' : 'current-password'} required
              minLength={register ? 8 : undefined} value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          {register && <span className="auth-form__hint">Use at least eight characters.</span>}
          {error && <p className="form-alert form-alert--error" role="alert">{error}</p>}
          <div className="auth-form__actions">
            <button disabled={busy} type="submit">{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
          </div>
        </form>
        <div className="auth-shell__footer">
          {register ? 'Already have an account?' : 'New to Football Intelligence?'}{' '}
          <Link to={register ? '/login' : '/register'} onClick={() => setError('')}>
            {register ? 'Sign in' : 'Create an account'}
          </Link>
        </div>
      </section>
    </main>
  }

  return <main className="main">
    <section className="matches-section">
      <div className="section-heading">
        <div><p className="eyebrow">Your match centre</p><h1>My favorites</h1></div>
        <button type="button" className="btn-secondary" disabled={updating} onClick={signOut}>Sign out</button>
      </div>
      {error && <p role="alert" className="form-alert form-alert--error">{error}</p>}
      <form className="favorites-form" onSubmit={e => { e.preventDefault(); void change(kind, Number(targetId), 'PUT') }}>
        <div><label htmlFor="favorite-type">Favorite type</label>
          <select id="favorite-type" value={kind} onChange={e => { setKind(e.target.value as Kind); setTargets([]); setTargetId('') }}>
            {kinds.map(k => <option key={k}>{k}</option>)}
          </select></div>
        <div><label htmlFor="favorite-target">Choose an item</label>
          <select id="favorite-target" required value={targetId} onChange={e => setTargetId(e.target.value)}>
            <option value="">Select an item</option>
            {targets.map(t => <option key={t.id} value={t.id}>{title(t)}</option>)}
          </select></div>
        <button disabled={updating || !ready || !targetId}>Add favorite</button>
      </form>
      <ul className="favorites-list">{favorites.map(f => {
        const type = kinds.find(k => f[k] !== null)
        const target = type && f[type]
        if (!type || !target) return null
        const path = '/' + (type === 'match' ? 'matches' : type + 's') + '/' + target.id
        return <li key={f.id}>
          <div><span className="eyebrow">{type}</span><Link to={path}>{title(target)}</Link></div>
          <button type="button" className="btn-secondary" disabled={updating || !ready}
            onClick={() => void change(type, target.id, 'DELETE')}>Remove</button>
        </li>
      })}</ul>
      {!ready ? <p>Loading favorites...</p> : !favorites.length && <div className="empty-state">No favorites yet. Add one using the form above.</div>}
    </section>
  </main>
}
