import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_URL } from './config'
import EntityImage from './EntityImage'
import ImageUploadControl from './ImageUploadControl'
import './SystemAdminPage.css'

type Membership = { id: number; teamId: number; seasonId: number; startAt: string | null; endAt: string | null; team: { name: string } }
type Player = { id: number; firstName: string; lastName: string; position: string | null; birthDate: string | null; isActive: boolean; memberships: Membership[] }
type Team = { id: number; name: string; seasonId: number; season: { name: string; competition: { name: string } } }
type Context = { players: Player[]; teams: Team[]; isSystemAdmin: boolean }

export default function PlayerManagementPage() {
  const navigate = useNavigate()
  const [context, setContext] = useState<Context | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [position, setPosition] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [playerId, setPlayerId] = useState('')
  const [teamId, setTeamId] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [closingId, setClosingId] = useState<number | null>(null)
  const [closingDate, setClosingDate] = useState('')
  const [editing, setEditing] = useState(false)
  const [imageTeamId, setImageTeamId] = useState('')

  const api = useCallback(async (path: string, method = 'GET', body?: object): Promise<unknown> => {
    const token = localStorage.getItem('accessToken')
    if (!token) throw new Error('Administrator login required')
    const response = await fetch(API_URL + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    if (!response.ok) {
      const problem: unknown = await response.json().catch(() => null)
      const details = problem && typeof problem === 'object' && 'message' in problem ? String(problem.message) : 'Request failed (' + response.status + ')'
      throw new Error(details)
    }
    return response.json() as Promise<unknown>
  }, [])

  const reload = useCallback(async () => setContext(await api('/player-management/context') as Context), [api])
  useEffect(() => {
    if (!localStorage.getItem('accessToken')) { navigate('/admin/login', { replace: true }); return }
    let active = true
    const timeout = window.setTimeout(() => {
      void reload().catch(e => { if (active) setError(String(e)) }).finally(() => { if (active) setLoading(false) })
    }, 0)
    return () => { active = false; window.clearTimeout(timeout) }
  }, [reload, navigate])

  const selected = useMemo(() => context?.players.find(p => String(p.id) === playerId), [context, playerId])
  async function perform(action: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true); setError(''); setMessage('')
    try { await action(); await reload(); setMessage(success); return true }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); return false }
    finally { setBusy(false) }
  }
  function editProfile(p: Player) {
    setPlayerId(String(p.id)); setFirstName(p.firstName); setLastName(p.lastName)
    setBirthDate(p.birthDate?.slice(0, 10) ?? ''); setPosition(p.position ?? ''); setEditing(true)
  }
  function resetProfile() {
    setFirstName(''); setLastName(''); setPosition(''); setBirthDate(''); setEditing(false)
  }
  return <main className="main">
    <Link className="back-link" to="/admin/matches">Back to match administration</Link>
    <section className="matches-section">
      <p className="eyebrow">Season-based registrations</p>
      <h1>Player management</h1>
      <p>Create a player once, then register them for individual teams and seasons. Previous match records stay attached to the same player.</p>
      {loading && <p>Loading players...</p>}
      {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
      {message && <p role="status" style={{ color: '#16794a' }}>{message}</p>}
    </section>
    {context && <div className="system-admin-grid">
      <section className="matches-section">
        <h2>{editing ? 'Edit player profile' : 'Create player profile'}</h2>
        <form onSubmit={e => {
          e.preventDefault()
          const target = editing ? '/player-management/players/' + playerId : '/player-management/players'
          void perform(() => api(target, editing ? 'PATCH' : 'POST', {
            firstName, lastName, ...(birthDate ? { birthDate } : {}), position,
          }), editing ? 'Player profile updated' : 'Player created').then(ok => { if (ok) resetProfile() })
        }}>
          <label htmlFor="pm-first">First name</label>
          <input id="pm-first" value={firstName} onChange={e => setFirstName(e.target.value)} required />
          <label htmlFor="pm-last">Last name</label>
          <input id="pm-last" value={lastName} onChange={e => setLastName(e.target.value)} required />
          <label htmlFor="pm-birth">Birth date (optional)</label>
          <input id="pm-birth" type="date" value={birthDate} onChange={e => setBirthDate(e.target.value)} />
          <label htmlFor="pm-position">Position (optional)</label>
          <input id="pm-position" value={position} onChange={e => setPosition(e.target.value)} placeholder="e.g. MIDFIELDER" />
          <button type="submit" disabled={busy}>{editing ? 'Save changes' : 'Create player'}</button>
          {editing && <button type="button" disabled={busy} onClick={resetProfile}>Cancel editing</button>}
        </form>
        <h2>Player portrait</h2>
        <label htmlFor="pm-image-player">Choose player</label>
        <select id="pm-image-player" value={playerId} onChange={e => setPlayerId(e.target.value)}>
          <option value="">Select a player</option>
          {context.players.map(p => <option value={p.id} key={p.id}>{p.lastName} {p.firstName} (#{p.id})</option>)}
        </select>
        {selected && <ImageUploadControl key={'player-'+selected.id} kind="player" id={selected.id}
          name={selected.firstName + ' ' + selected.lastName} onChanged={() => void reload()} />}
        <h2>Player directory</h2>
        {context.players.length === 0 && <p>No registered players yet.</p>}
        <ul>{context.players.map(p => <li key={p.id}>
          <EntityImage kind="player" id={p.id} name={p.firstName + ' ' + p.lastName} />{' '}
          <strong>{p.firstName} {p.lastName}</strong> {p.position ?? ''} <button type="button" onClick={() => editProfile(p)}>Edit</button>
        </li>)}</ul>
      </section>
      <section className="matches-section">
        <h2>Team badge upload</h2>
        <label htmlFor="pm-image-team">Choose team</label>
        <select id="pm-image-team" value={imageTeamId} onChange={e => setImageTeamId(e.target.value)}>
          <option value="">Select a team</option>
          {context.teams.map(t => <option value={t.id} key={t.id}>{t.name} – {t.season.name}</option>)}
        </select>
        {imageTeamId && context.teams.find(t => String(t.id) === imageTeamId) && <ImageUploadControl
          key={'team-'+imageTeamId} kind="team" id={Number(imageTeamId)}
          name={context.teams.find(t => String(t.id) === imageTeamId)!.name} />}
        <h2>Assign player to a season's team</h2>
        <form onSubmit={e => {
          e.preventDefault()
          void perform(() => api('/player-management/memberships', 'POST', {
            playerId: Number(playerId), teamId: Number(teamId),
            ...(startAt ? { startAt } : {}), ...(endAt ? { endAt } : {}),
          }), 'Player registered for team and season')
        }}>
          <label htmlFor="pm-player">Player</label>
          <select id="pm-player" value={playerId} onChange={e => setPlayerId(e.target.value)} required>
            <option value="">Select player</option>
            {context.players.map(p => <option value={p.id} key={p.id}>{p.lastName} {p.firstName} (#{p.id})</option>)}
          </select>
          <label htmlFor="pm-team">Team / season</label>
          <select id="pm-team" value={teamId} onChange={e => setTeamId(e.target.value)} required>
            <option value="">Select team and season</option>
            {context.teams.map(t => <option value={t.id} key={t.id}>{t.name} – {t.season.name} ({t.season.competition.name})</option>)}
          </select>
          <label htmlFor="pm-start">Valid from (optional)</label>
          <input id="pm-start" type="date" value={startAt} onChange={e => setStartAt(e.target.value)} />
          <label htmlFor="pm-end">Valid until (optional)</label>
          <input id="pm-end" type="date" value={endAt} onChange={e => setEndAt(e.target.value)} />
          <button type="submit" disabled={busy || !playerId || !teamId}>Register for team</button>
        </form>
        {selected && <>
          <h2>Membership history – {selected.firstName} {selected.lastName}</h2>
          {selected.memberships.length === 0 && <p>No team memberships.</p>}
          <ul>{selected.memberships.map(m => <li key={m.id}>
            {m.team.name} (season #{m.seasonId}) · {m.startAt?.slice(0,10) ?? 'no start'} – {m.endAt?.slice(0,10) ?? 'active'}
            {' '}<button type="button" disabled={busy} onClick={() => { setClosingId(m.id); setClosingDate(new Date().toISOString().slice(0,10)) }}>Close</button>
          </li>)}</ul>
          {closingId !== null && <form onSubmit={e => {
            e.preventDefault()
            void perform(() => api('/player-management/memberships/' + closingId + '/close', 'PATCH', { endAt: closingDate }), 'Membership closed').then(ok => { if (ok) setClosingId(null) })
          }}>
            <label htmlFor="pm-close">Membership end date</label>
            <input id="pm-close" type="date" value={closingDate} onChange={e => setClosingDate(e.target.value)} required />
            <button type="submit" disabled={busy}>Confirm end date</button>
            <button type="button" onClick={() => setClosingId(null)}>Cancel</button>
          </form>}
        </>}
      </section>
    </div>}
  </main>
}
