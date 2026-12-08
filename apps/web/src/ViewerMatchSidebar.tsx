import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_URL } from './config'
import EntityImage from './EntityImage'

type Standing = { teamId: number; teamName: string; position: number; played: number; won: number; drawn: number; lost: number; goalDifference: number; points: number }
type MatchInfo = {
  date: string
  status: string
  season: { id: number; name: string; competition: { id: number; name: string } }
}

export default function ViewerMatchSidebar({ match }: { match: MatchInfo }) {
  const [standings, setStandings] = useState<Standing[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    setStandings([])
    setLoaded(false)
    setError(false)
    fetch(`${API_URL}/seasons/${match.season.id}/standings`, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Standings unavailable')
        return response.json() as Promise<Standing[]>
      })
      .then(data => { if (!controller.signal.aborted) { setStandings(data); setLoaded(true) } })
      .catch(() => { if (!controller.signal.aborted) { setError(true); setLoaded(true) } })
    return () => controller.abort()
  }, [match.season.id])

  return <aside className="viewer-match-sidebar" aria-label="Match information and standings">
    <section className="viewer-panel">
      <h2 className="viewer-panel__heading"><span className="viewer-panel__icon" aria-hidden="true">ⓘ</span> Match info</h2>
      <dl className="viewer-info-list">
        <div><dt>Competition</dt><dd><Link to={`/competitions/${match.season.competition.id}`}>{match.season.competition.name}</Link></dd></div>
        <div><dt>Season</dt><dd>{match.season.name}</dd></div>
        <div><dt>Date</dt><dd>{new Date(match.date).toLocaleString()}</dd></div>
        <div><dt>Status</dt><dd><span className={`match-status match-status-${match.status.toLowerCase()}`}>{match.status.replace('_',' ')}</span></dd></div>
      </dl>
    </section>
    <section className="viewer-panel">
      <div className="viewer-panel__heading viewer-panel__heading--split">
        <h2><span className="viewer-panel__icon" aria-hidden="true">♜</span> League standings</h2>
        <Link className="viewer-panel__all" to={`/competitions/${match.season.competition.id}`}>Full table <span aria-hidden="true">→</span></Link>
      </div>
      {!loaded && <p className="viewer-sidebar-message">Loading standings…</p>}
      {error && <p className="viewer-sidebar-message">Standings are unavailable right now.</p>}
      {loaded && !error && standings.length === 0 && <p className="viewer-sidebar-message">No standings yet.</p>}
      {standings.length > 0 && <div className="viewer-mini-table-wrap"><table className="viewer-mini-table">
        <thead><tr><th scope="col">#</th><th scope="col">Team</th><th scope="col" title="Played">P</th><th scope="col" title="Goal difference">GD</th><th scope="col" title="Points">PTS</th></tr></thead>
        <tbody>{standings.slice(0, 6).map(entry => <tr key={entry.teamId}>
          <td><span className="viewer-mini-rank">{entry.position}</span></td>
          <th scope="row"><Link to={`/teams/${entry.teamId}`} className="viewer-mini-team">
            <EntityImage kind="team" id={entry.teamId} name={entry.teamName} />
            <span>{entry.teamName}</span>
          </Link></th>
          <td>{entry.played}</td>
          <td>{entry.goalDifference > 0 ? '+' : ''}{entry.goalDifference}</td>
          <td className="viewer-mini-points">{entry.points}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </aside>
}
