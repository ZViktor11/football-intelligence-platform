import { API_URL } from './config'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import EntityImage from './EntityImage'

type AdminContext = { matchIds: number[]; canCreateMatches: boolean }

type Match = {
  id: number
  status: string
  homeScore: number
  awayScore: number
  homeTeam?: { id: number; name: string }
  awayTeam?: { id: number; name: string }
}

export default function AdminMatchesPage() {
  const navigate = useNavigate()
  const [matches, setMatches] = useState<Match[]>([])
  const [canCreateMatches, setCanCreateMatches] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!localStorage.getItem('accessToken')) {
      navigate('/admin/login', { replace: true })
      return
    }

    let active = true

    async function loadMatches() {
      try {
        const token = localStorage.getItem('accessToken')
        const [response, permissions] = await Promise.all([
          fetch(API_URL + '/matches'),
          fetch(API_URL + '/auth/admin-context', { headers: { Authorization: 'Bearer ' + token } }),
        ])

        if (!response.ok || !permissions.ok) {
          throw new Error('Failed to load matches')
        }

        const data: Match[] = await response.json()
        const access: AdminContext = await permissions.json()

        if (active) {
          setMatches(data.filter(m => access.matchIds.includes(m.id)))
          setCanCreateMatches(access.canCreateMatches)
          setError(null)
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Failed to load matches'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadMatches()
    const interval = window.setInterval(() => void loadMatches(), 15000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [navigate])

  return (
    <main className="container">
      <section className="admin-panel-title">
        <p className="eyebrow">Match administration</p>
        <div className="section-heading">
          <div>
            <h1>Your matches</h1>
            <p>Manage events and squads for matches assigned to your account.</p>
          </div>
          {canCreateMatches && <Link className="ui-link-button" to="/admin/matches/new">+ Create new match</Link>}
        </div>
      </section>

      {loading && <div className="empty-state">Loading your matches…</div>}
      {error && <p className="form-alert form-alert--error" role="alert">{error}</p>}
      {!loading && matches.length === 0 && !error && <div className="empty-state">No matches assigned to your account.</div>}
      <div className="admin-match-list">
        {matches.map(match => (
          <article key={match.id} className="admin-match-card">
            <div className="admin-match-card__top">
              <div className="admin-match-card__teams">
                {match.homeTeam && <EntityImage kind="team" id={match.homeTeam.id} name={match.homeTeam.name} />}
                <strong>{match.homeTeam?.name ?? 'Home team'} <span>vs</span> {match.awayTeam?.name ?? 'Away team'}</strong>
                {match.awayTeam && <EntityImage kind="team" id={match.awayTeam.id} name={match.awayTeam.name} />}
              </div>
              <span className={`match-status match-status-${match.status.toLowerCase()}`}>{match.status.replace('_', ' ')}</span>
            </div>
            <div className="admin-match-card__meta">Score: <strong className="admin-match-card__score">{match.homeScore} – {match.awayScore}</strong></div>
            <Link className="admin-match-card__link" to={`/admin/matches/${match.id}`}>Manage match →</Link>
          </article>
        ))}
      </div>
    </main>
  )
}
