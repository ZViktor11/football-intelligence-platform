import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_URL } from './config'
import ImageUploadControl from './ImageUploadControl'
import './SystemAdminPage.css'

type User = { id: number; email: string; firstName: string | null; lastName: string | null }
type Competition = { id: number; name: string }
type Season = { id: number; name: string; competitionId: number }
type Team = { id: number; name: string; seasonId: number }
type Match = { id: number; homeTeam?: { name: string }; awayTeam?: { name: string } }
type Role = 'SYSTEM_ADMIN' | 'COMPETITION_ADMIN' | 'MATCH_ADMIN'
type Assignments = {
  roles: { id: number; role: Role; competitionId: number | null }[]
  matches: { id: number; matchId: number; match: { homeTeam: { name: string }; awayTeam: { name: string } } }[]
}

export default function SystemAdminPage() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<User[]>([])
  const [competitions, setCompetitions] = useState<Competition[]>([])
  const [seasons, setSeasons] = useState<Season[]>([])
  const [teams, setTeams] = useState<Team[]>([])
  const [matches, setMatches] = useState<Match[]>([])
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<Role>('MATCH_ADMIN')
  const [competitionId, setCompetitionId] = useState('')
  const [matchId, setMatchId] = useState('')
  const [assignments, setAssignments] = useState<Assignments | null>(null)
  const [competitionName, setCompetitionName] = useState('')
  const [seasonName, setSeasonName] = useState('')
  const [seasonCompetitionId, setSeasonCompetitionId] = useState('')
  const [teamName, setTeamName] = useState('')
  const [teamCity, setTeamCity] = useState('')
  const [teamSeasonId, setTeamSeasonId] = useState('')
  const [badgeTeamId, setBadgeTeamId] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [authorized, setAuthorized] = useState(false)

  const api = useCallback(async (path: string, method = 'GET', body?: object) => {
    const token = localStorage.getItem('accessToken')
    if (!token) throw new Error('You must sign in as system administrator')
    const response = await fetch(API_URL + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    if (!response.ok) {
      const problem: unknown = await response.json().catch(() => null)
      const details = problem && typeof problem === 'object' && 'message' in problem
        ? String(problem.message) : 'Request failed (' + response.status + ')'
      throw new Error(details)
    }
    return response.json() as Promise<unknown>
  }, [])

  const refreshLists = useCallback(async () => {
    const [u, c, s, t, m] = await Promise.all([
      api('/users'), api('/competitions'), api('/seasons'), api('/teams'), api('/matches'),
    ])
    setUsers(u as User[])
    setCompetitions(c as Competition[])
    setSeasons(s as Season[])
    setTeams(t as Team[])
    setMatches(m as Match[])
  }, [api])

  const refreshAssignments = useCallback(async (selected: string) => {
    if (!selected) {
      setAssignments(null)
      return
    }
    setAssignments(await api('/users/' + selected + '/assignments') as Assignments)
  }, [api])

  useEffect(() => {
    if (!localStorage.getItem('accessToken')) {
      navigate('/admin/login', { replace: true })
      return
    }
    let active = true
    async function initialize() {
      try {
        await api('/auth/admin-test')
        if (active) setAuthorized(true)
        await refreshLists()
      } catch (e) {
        if (active) setError(String(e))
      } finally {
        if (active) setLoading(false)
      }
    }
    void initialize()
    return () => { active = false }
  }, [api, refreshLists, navigate])

  async function perform(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      await refreshLists()
      if (userId) await refreshAssignments(userId)
      setMessage(success)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return <main className="main">
    <Link className="back-link" to="/admin/matches">Back to match administration</Link>
    <section className="matches-section">
      <p className="eyebrow">System administrator only</p>
      <h1>System administration</h1>
      <p>Manage competitions, seasons, teams, user roles and match administrators.</p>
      {loading && <p>Loading administration data...</p>}
      {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
      {message && <p role="status" style={{ color: '#16794a' }}>{message}</p>}
    </section>
    {!loading && authorized && <div className="system-admin-grid">
      <section className="matches-section">
        <h2>User permissions</h2>
        <label htmlFor="admin-user">User</label>
        <select id="admin-user" value={userId} onChange={e => {
          const value = e.target.value
          setUserId(value)
          setAssignments(null)
          void refreshAssignments(value).catch(err => setError(String(err)))
        }}>
          <option value="">Select a user</option>
          {users.map(u => <option key={u.id} value={u.id}>{u.email}</option>)}
        </select>
        <form onSubmit={e => {
          e.preventDefault()
          void perform(() => api('/users/' + userId + '/roles', 'POST', {
            role, ...(role === 'COMPETITION_ADMIN' ? { competitionId: Number(competitionId) } : {}),
          }), 'Role assigned')
        }}>
          <h3>Assign a role</h3>
          <label htmlFor="admin-role">Role</label>
          <select id="admin-role" value={role} onChange={e => setRole(e.target.value as Role)}>
            <option value="MATCH_ADMIN">Match administrator</option>
            <option value="COMPETITION_ADMIN">Competition administrator</option>
            <option value="SYSTEM_ADMIN">System administrator</option>
          </select>
          {role === 'COMPETITION_ADMIN' && <>
            <label htmlFor="role-competition">Competition</label>
            <select id="role-competition" value={competitionId} onChange={e => setCompetitionId(e.target.value)} required>
              <option value="">Select competition</option>
              {competitions.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
            </select>
          </>}
          <button type="submit" disabled={!userId || busy || (role === 'COMPETITION_ADMIN' && !competitionId)}>Assign role</button>
        </form>
        {assignments && <>
          <h3>Current roles</h3>
          {assignments.roles.length === 0 && <p>No administrator roles assigned.</p>}
          <ul>{assignments.roles.map(a => <li key={a.id}>
            {a.role}{a.competitionId !== null ? ' – ' + (competitions.find(c => c.id === a.competitionId)?.name ?? a.competitionId) : ''}
            {' '}<button disabled={busy} onClick={() => void perform(() => api('/users/' + userId + '/roles/' + a.id, 'DELETE'), 'Role revoked')}>Revoke</button>
          </li>)}</ul>
          <h3>Assigned matches</h3>
          <ul>{assignments.matches.map(a => <li key={a.id}>
            {a.match.homeTeam.name} – {a.match.awayTeam.name}
            {' '}<button disabled={busy} onClick={() => void perform(() => api('/users/' + userId + '/matches/' + a.id, 'DELETE'), 'Match assignment removed')}>Remove</button>
          </li>)}</ul>
        </>}
        <form onSubmit={e => {
          e.preventDefault()
          void perform(() => api('/users/' + userId + '/matches', 'POST', { matchId: Number(matchId) }), 'Match assigned')
        }}>
          <h3>Assign match administrator</h3>
          <p>First assign the MATCH_ADMIN role above.</p>
          <label htmlFor="admin-match">Match</label>
          <select id="admin-match" value={matchId} onChange={e => setMatchId(e.target.value)} required>
            <option value="">Select match</option>
            {matches.map(m => <option value={m.id} key={m.id}>{m.homeTeam?.name} – {m.awayTeam?.name} (#{m.id})</option>)}
          </select>
          <button type="submit" disabled={busy || !userId || !matchId}>Assign match</button>
        </form>
      </section>
      <section className="matches-section">
        <h2>Competitions and teams</h2>
        <form onSubmit={e => {
          e.preventDefault()
          void perform(() => api('/competitions', 'POST', { name: competitionName }), 'Competition created')
          setCompetitionName('')
        }}>
          <h3>Create competition</h3>
          <label htmlFor="new-competition">Competition name</label>
          <input id="new-competition" required minLength={2} value={competitionName} onChange={e => setCompetitionName(e.target.value)} />
          <button disabled={busy}>Create competition</button>
        </form>
        <form onSubmit={e => {
          e.preventDefault()
          void perform(() => api('/seasons', 'POST', { name: seasonName, competitionId: Number(seasonCompetitionId) }), 'Season created')
          setSeasonName('')
        }}>
          <h3>Create season</h3>
          <label htmlFor="new-season">Season name</label>
          <input id="new-season" required minLength={2} value={seasonName} onChange={e => setSeasonName(e.target.value)} />
          <label htmlFor="season-competition">Competition</label>
          <select id="season-competition" required value={seasonCompetitionId} onChange={e => setSeasonCompetitionId(e.target.value)}>
            <option value="">Select competition</option>
            {competitions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button disabled={busy}>Create season</button>
        </form>
        <form onSubmit={e => {
          e.preventDefault()
          void perform(() => api('/teams', 'POST', {
            name: teamName, ...(teamCity.trim() ? { city: teamCity.trim() } : {}), seasonId: Number(teamSeasonId),
          }), 'Team created')
          setTeamName('')
        }}>
          <h3>Create team</h3>
          <label htmlFor="new-team">Team name</label>
          <input id="new-team" required minLength={2} value={teamName} onChange={e => setTeamName(e.target.value)} />
          <label htmlFor="new-city">City (optional)</label>
          <input id="new-city" value={teamCity} onChange={e => setTeamCity(e.target.value)} />
          <label htmlFor="team-season">Season</label>
          <select id="team-season" value={teamSeasonId} onChange={e => setTeamSeasonId(e.target.value)} required>
            <option value="">Select season</option>
            {seasons.map(s => <option key={s.id} value={s.id}>{s.name} – {competitions.find(c => c.id === s.competitionId)?.name}</option>)}
          </select>
          <button disabled={busy}>Create team</button>
        </form>
        <h3>Team badge</h3>
        <label htmlFor="admin-badge-team">Team to customize</label>
        <select id="admin-badge-team" value={badgeTeamId} onChange={e => setBadgeTeamId(e.target.value)}>
          <option value="">Select team</option>
          {teams.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}
        </select>
        {badgeTeamId && teams.find(t => String(t.id) === badgeTeamId) && <ImageUploadControl
          key={'badge-'+badgeTeamId} kind="team" id={Number(badgeTeamId)}
          name={teams.find(t => String(t.id) === badgeTeamId)!.name} />}
        <p>Registered teams: {teams.length}; seasons: {seasons.length}; competitions: {competitions.length}.</p>
      </section>
    </div>}
  </main>
}
