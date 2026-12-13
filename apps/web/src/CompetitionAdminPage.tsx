import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_URL } from './config'
import './SystemAdminPage.css'

type AssignedAdmin = { id: number; userId: number; user: { email: string } }
type Match = {
  id: number
  status: string
  homeTeam: { name: string }
  awayTeam: { name: string }
  matchAdminAssignments: AssignedAdmin[]
}
type Competition = { id: number; name: string; matches: Match[] }
type User = { id: number; email: string }
type Context = { isSystemAdmin: boolean; competitions: Competition[]; users: User[] }

export default function CompetitionAdminPage() {
  const navigate = useNavigate()
  const [data, setData] = useState<Context | null>(null)
  const [competitionId, setCompetitionId] = useState('')
  const [matchId, setMatchId] = useState('')
  const [userId, setUserId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)

  const api = useCallback(async (path: string, method = 'GET', body?: object): Promise<unknown> => {
    const token = localStorage.getItem('accessToken')
    if (!token) throw new Error('Administrator login is required')
    const response = await fetch(API_URL + path, {
      method,
      headers: {
        Authorization: 'Bearer ' + token,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    if (!response.ok) {
      const problem: unknown = await response.json().catch(() => null)
      const details = problem && typeof problem === 'object' && 'message' in problem
        ? String(problem.message)
        : 'Request failed (' + response.status + ')'
      throw new Error(details)
    }
    return response.json() as Promise<unknown>
  }, [])

  const reload = useCallback(async () => {
    const context = await api('/competition-admin/context') as Context
    setData(context)
    setCompetitionId(previous => context.competitions.some(c => String(c.id) === previous)
      ? previous : String(context.competitions[0]?.id ?? ''))
  }, [api])

  useEffect(() => {
    if (!localStorage.getItem('accessToken')) {
      navigate('/admin/login', { replace: true })
      return
    }
    let active = true
    async function initialize() {
      try {
        await reload()
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e))
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()
    return () => { active = false }
  }, [navigate, reload])

  const selectedCompetition = data?.competitions.find(c => String(c.id) === competitionId)
  const matches = selectedCompetition?.matches ?? []
  const selectedMatchId = useMemo(() =>
    matches.some(m => String(m.id) === matchId) ? matchId : String(matches[0]?.id ?? ''),
  [matches, matchId])
  const selectedMatch = matches.find(m => String(m.id) === selectedMatchId)

  async function perform(action: () => Promise<unknown>, success: string) {
    setError(''); setNotice(''); setBusy(true)
    try {
      await action()
      await reload()
      setNotice(success)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  return <main className="main">
    <Link className="back-link" to="/admin/matches">Back to match administration</Link>
    <section className="matches-section">
      <p className="eyebrow">Competition administration</p>
      <h1>Match administrator assignments</h1>
      <p>Assign administrators only to matches in competitions you manage. System administrators can manage all competitions.</p>
      {loading && <p>Loading permissions...</p>}
      {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
      {notice && <p role="status" style={{ color: '#16794a' }}>{notice}</p>}
      {data && <div className="system-admin-grid">
        <section>
          <label htmlFor="competition-select">Competition</label>
          <select id="competition-select" value={competitionId} onChange={e => { setCompetitionId(e.target.value); setMatchId(''); setNotice('') }}>
            {data.competitions.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
          </select>
          <label htmlFor="match-select">Match</label>
          <select id="match-select" value={selectedMatchId} onChange={e => setMatchId(e.target.value)}>
            {matches.map(m => <option value={m.id} key={m.id}>#{m.id} {m.homeTeam.name} – {m.awayTeam.name} ({m.status})</option>)}
          </select>
          {selectedMatch && <>
            <h2>Current match administrators</h2>
            {selectedMatch.matchAdminAssignments.length === 0 && <p>No administrator assigned yet.</p>}
            <ul>{selectedMatch.matchAdminAssignments.map(a => <li key={a.id}>
              {a.user.email}{' '}
              <button type="button" disabled={busy} onClick={() => void perform(
                () => api('/competition-admin/competitions/' + competitionId + '/matches/' + selectedMatch.id + '/admins/' + a.userId, 'DELETE'),
                'Match administrator removed',
              )}>Remove</button>
            </li>)}</ul>
            <form onSubmit={e => {
              e.preventDefault()
              void perform(
                () => api('/competition-admin/competitions/' + competitionId + '/matches/' + selectedMatch.id + '/admins', 'POST', { userId: Number(userId) }),
                'Match administrator assigned',
              )
            }}>
              <h2>Assign administrator</h2>
              <p>Assigning a user also grants the MATCH_ADMIN role when needed. It does not grant system or competition administrator rights.</p>
              <label htmlFor="delegate-user">User</label>
              <select id="delegate-user" required value={userId} onChange={e => setUserId(e.target.value)}>
                <option value="">Select a user</option>
                {data.users.map(u => <option key={u.id} value={u.id}>{u.email}</option>)}
              </select>
              <button type="submit" disabled={busy || !userId}>Assign to this match</button>
            </form>
          </>}
          {!selectedMatch && <p>This competition has no matches yet.</p>}
        </section>
      </div>}
    </section>
  </main>
}
