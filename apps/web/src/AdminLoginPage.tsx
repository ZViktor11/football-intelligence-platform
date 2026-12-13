import { API_URL } from './config'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'

type LoginResponse = {
  accessToken: string
  roles: { role: string }[]
  user: {
    id: number
    email: string
    firstName: string | null
    lastName: string | null
    isActive: boolean
  }
}

function AdminLoginPage() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    try {
      setLoading(true)
      setError(null)

      const response = await fetch(API_URL + '/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
        }),
      })

      if (!response.ok) {
        if (response.status === 401) throw new Error('Invalid email or password')
        if (response.status === 429) throw new Error('Too many attempts. Please try again later.')
        const problem: unknown = await response.json().catch(() => null)
        const detail = problem && typeof problem === 'object' && 'message' in problem
          ? (Array.isArray(problem.message) ? problem.message.join(', ') : String(problem.message))
          : 'Please try again later.'
        throw new Error(`Could not sign in (HTTP ${response.status}): ${detail}`)
      }

      const data: LoginResponse = await response.json()
      if (!data.roles?.length) throw new Error('This account has no administration permissions')

      localStorage.setItem('accessToken', data.accessToken)

      navigate('/admin/matches')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not sign in',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="main">
      <section className="auth-shell" aria-labelledby="admin-auth-heading">
        <div className="auth-shell__icon" aria-hidden="true">FI</div>
        <p className="eyebrow">Match administration</p>
        <h1 id="admin-auth-heading">Admin sign in</h1>
        <p className="auth-shell__description">Manage match events, squads and competitions from your administrator account.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-form__field">
            <label htmlFor="admin-email">Email address</label>
            <input id="admin-email" type="email" placeholder="you@example.com"
              value={email} onChange={(event) => setEmail(event.target.value)}
              autoComplete="email" required />
          </div>
          <div className="auth-form__field">
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" type="password" placeholder="Enter your password"
              value={password} onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password" required />
          </div>
          {error && <p className="form-alert form-alert--error" role="alert">{error}</p>}
          <div className="auth-form__actions">
            <button type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in to administration'}</button>
          </div>
        </form>
        <div className="auth-shell__footer">
          For match and competition administrators only.
        </div>
      </section>
    </main>
  )
}

export default AdminLoginPage
