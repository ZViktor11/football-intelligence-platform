import { API_URL } from './config'
import { useEffect, useState } from 'react'
import { Link, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import AdminLoginPage from './AdminLoginPage'
import AdminMatchesPage from './AdminMatchesPage'
import AdminMatchGate from './AdminMatchGate'
import AdminCreateMatchPage from './AdminCreateMatchPage'
import SystemAdminPage from './SystemAdminPage'
import CompetitionAdminPage from './CompetitionAdminPage'
import PlayerManagementPage from './PlayerManagementPage'
import FavoritesPage from './FavoritesPage'
import FavoriteStar from './FavoriteStar'
import { useFavorites } from './favorites-context'
import MatchStatistics from './MatchStatistics'
import ViewerMatchSidebar from './ViewerMatchSidebar'
import EntityImage from './EntityImage'
import type { Statistics } from './MatchStatistics'
import './App.css'
import './design-system.css'
import './sport-layout.css'
import './dark-viewer.css'

type Team = {
  id: number
  name: string
  city: string | null
}

type Competition = {
  id: number
  name: string
}

type Season = {
  id: number
  name: string
  competition: Competition
}

type CompetitionWithSeasons = {
  id: number
  name: string
  description: string | null
  seasons: {
    id: number
    name: string
  }[]
}

type Standing = {
  position: number
  teamId: number
  teamName: string
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  goalDifference: number
  points: number
}

type Match = {
  id: number
  date: string
  status: 'SCHEDULED' | 'PRE_MATCH' | 'LIVE' | 'HALF_TIME' | 'FINISHED'
  homeScore: number
  awayScore: number
  homeTeam: Team
  awayTeam: Team
  season: Season
  matchMinute?: number | null
  clockDisplay?: string | null
  statistics?: Statistics
}

type EventPlayer = {
  id: number
  firstName: string
  lastName: string
}

type MatchEvent = {
  isSecondYellow?: boolean
  id: number
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'SUBSTITUTION'
  minute: number | null
  matchId: number
  teamId: number | null
  playerId: number | null
  assistPlayerId: number | null
  staffMemberId: number | null
  playerOutId: number | null
  playerInId: number | null
  isOwnGoal: boolean
  player: EventPlayer | null
  assistPlayer: EventPlayer | null
  staffMember: {
    id: number
    firstName: string
    lastName: string
  } | null
  playerOut: EventPlayer | null
  playerIn: EventPlayer | null
}

type MatchSquadPlayer = {
  id: number
  matchId: number
  teamId: number
  playerId: number
  role: 'STARTER' | 'SUBSTITUTE'
  team: Team
  player: {
    id: number
    firstName: string
    lastName: string
    position: string | null
  }
}

type TeamPlayer = {
  id: number
  firstName: string
  lastName: string
  birthDate: string | null
  position: string | null
  isActive: boolean
  teamId: number | null
}

type TeamDetail = {
  id: number
  name: string
  city: string | null
  seasonId: number
  season: {
    id: number
    name: string
    competition: {
      id: number
      name: string
    }
  }
  players: TeamPlayer[]
  statistics: {
    played: number
    wins: number
    draws: number
    losses: number
    goalsFor: number
    goalsAgainst: number
    goalDifference: number
    points: number
  }
}

type TeamMatchHistory = {
  matchId: number
  date: string
  homeTeam: Team
  awayTeam: Team
  homeScore: number
  awayScore: number
  opponent: Team
  competition: Competition
  season: {
    id: number
    name: string
  }
  venue: 'HOME' | 'AWAY'
  result: 'WIN' | 'DRAW' | 'LOSS'
}

type TeamListItem = {
  id: number
  name: string
  city: string | null
  seasonId: number
  season: {
    id: number
    name: string
    competition: {
      id: number
      name: string
    }
  }
}

type PlayerListItem = {
  id: number
  firstName: string
  lastName: string
  birthDate: string | null
  position: string | null
  isActive: boolean
  teamId: number | null
  team: {
    id: number
    name?: string
    city: string | null
    seasonId: number
  } | null
}

type PlayerDetail = PlayerListItem & {
  memberships?: { id: number; startAt: string | null; endAt: string | null; team: { id: number; name: string }; season: { id: number; name: string; competition: { name: string } } }[]
  statistics: {
    appearances: number
    goals: number
    assists: number
    ownGoals: number
    yellowCards: number
    redCards: number
  }
}

type PlayerMatchHistory = {
  matchId: number
  date: string
  team: Team
  opponent: Team
  homeTeam: Team
  awayTeam: Team
  homeScore: number
  awayScore: number
  competition: Competition
  season: {
    id: number
    name: string
  }
  role: 'STARTER' | 'SUBSTITUTE'
  statistics: {
    goals: number
    assists: number
    ownGoals: number
    yellowCards: number
    redCards: number
  }
}

function Header() {
  const { token, signOut } = useFavorites()
  const navigate = useNavigate()
  const location = useLocation()
  // Reading on navigation also updates the header after successful admin sign in.
  const adminSignedIn = Boolean(localStorage.getItem('accessToken'))
  const [adminRights, setAdminRights] = useState<{ isSystemAdmin: boolean; isCompetitionAdmin: boolean } | null>(null)
  useEffect(() => {
    const token = localStorage.getItem('accessToken')
    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      if (!token) { setAdminRights(null); return }
      void fetch(API_URL + '/auth/admin-context', {
        headers: { Authorization: 'Bearer ' + token }, signal: controller.signal,
      }).then(async response => {
        if (response.ok) setAdminRights(await response.json() as { isSystemAdmin: boolean; isCompetitionAdmin: boolean })
        else setAdminRights(null)
      }).catch(() => { if (!controller.signal.aborted) setAdminRights(null) })
    }, 0)
    return () => { controller.abort(); window.clearTimeout(timeout) }
  }, [location.pathname])

  function signOutAdmin() {
    localStorage.removeItem('accessToken')
    setAdminRights(null)
    navigate('/admin/login')
  }

  return (
    <header className="header">
      <Link className="brand" to="/">
        <span className="brand-mark">FI</span>
        <span>Football Intelligence</span>
      </Link>

      <nav className="navigation" aria-label="Main navigation">
        <Link to="/" aria-current={location.pathname === '/' ? 'page' : undefined}>Matches</Link>
        <Link to="/competitions" aria-current={location.pathname.startsWith('/competitions') ? 'page' : undefined}>Competitions</Link>
        <Link to="/teams" aria-current={location.pathname.startsWith('/teams') ? 'page' : undefined}>Teams</Link>
        <Link to="/players" aria-current={location.pathname.startsWith('/players') ? 'page' : undefined}>Players</Link>
        <Link to="/favorites" aria-current={location.pathname.startsWith('/favorites') ? 'page' : undefined}>Favorites</Link>
      </nav>

      <div className="header-auth" aria-label="Account navigation" data-path={location.pathname}>
        {token ? (
          <button type="button" className="auth-link" onClick={signOut}>Viewer sign out</button>
        ) : (
          <>
            <Link className="auth-link" to="/login">Sign in</Link>
            <Link className="auth-link auth-primary" to="/register">Register</Link>
          </>
        )}
        {adminSignedIn ? (
          <>
            <Link className="auth-link" to="/admin/matches">Admin panel</Link>
            {adminRights?.isCompetitionAdmin && <Link className="auth-link" to="/admin/competition">Competition administration</Link>}
            {adminRights?.isCompetitionAdmin && <Link className="auth-link" to="/admin/players">Player management</Link>}
            {adminRights?.isSystemAdmin && <Link className="auth-link" to="/admin/system">System administration</Link>}
            <button type="button" className="auth-link" onClick={signOutAdmin}>Admin sign out</button>
          </>
        ) : (
          <Link className="auth-link auth-admin" to="/admin/login">Admin sign in</Link>
        )}
      </div>
    </header>
  )
}

function MatchCards({ matches }: { matches: Match[] }) {
  return (
    <div className="match-list">
      {matches.map((match) => (
        <Link
          className="match-card-link"
          key={match.id}
          to={`/matches/${match.id}`}
        >
          <article className="match-card">
            <div className="match-meta">
              <div>
                <strong>{match.season.competition.name}</strong>
                <span>{match.season.name}</span>
              </div>

              <span
                className={`match-status match-status-${match.status.toLowerCase()}`}
              >
                {match.status.replace('_', ' ')}
              </span>
            </div>

            <div className="match-content">
              <div className="team team-home">
                <EntityImage kind="team" id={match.homeTeam.id} name={match.homeTeam.name} size="md" />
                <strong>{match.homeTeam.name}</strong>

                {match.homeTeam.city && (
                  <span>{match.homeTeam.city}</span>
                )}
              </div>

              <div className="score">
                <strong>
                  {match.homeScore} : {match.awayScore}
                </strong>

                <span>
                  {new Date(match.date).toLocaleDateString()}
                </span>
              </div>

              <div className="team team-away">
                <EntityImage kind="team" id={match.awayTeam.id} name={match.awayTeam.name} size="md" />
                <strong>{match.awayTeam.name}</strong>

                {match.awayTeam.city && (
                  <span>{match.awayTeam.city}</span>
                )}
              </div>
            </div>
          </article>
        </Link>
      ))}
    </div>
  )
}

function MatchListPage() {
  const [matches, setMatches] = useState<Match[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const liveMatches = matches.filter(
    (match) =>
      match.status === 'LIVE' ||
      match.status === 'HALF_TIME',
  )

  const upcomingMatches = matches
    .filter(
      (match) =>
        match.status === 'SCHEDULED' ||
        match.status === 'PRE_MATCH',
    )
    .sort(
      (a, b) =>
        new Date(a.date).getTime() - new Date(b.date).getTime(),
    )

  const finishedMatches = matches
    .filter((match) => match.status === 'FINISHED')
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime(),
    )

  useEffect(() => {
    let cancelled = false

    async function loadMatches() {
      try {
        const response = await fetch(API_URL + '/matches')

        if (!response.ok) {
          throw new Error(`API request failed: ${response.status}`)
        }

        const data: Match[] = await response.json()

        if (!cancelled) {
          setMatches(data)
          setError(null)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not load matches',
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadMatches()

    const intervalId = setInterval(() => {
      void loadMatches()
    }, 15000)

    return () => {
      cancelled = true
      clearInterval(intervalId)
    }
  }, [])

  return (
    <main className="main">
      <section className="hero">
        <p className="eyebrow">Football Intelligence Platform</p>

        <h1>Follow football. Match by match.</h1>

        <p className="hero-description">
          Live matches, results, competitions, teams and player statistics
          in one place.
        </p>
      </section>

      <section className="matches-section" id="matches">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Matches</p>
            <h2>Match centre</h2>
          </div>

          {!loading && !error && (
            <span className="status-badge">
              {matches.length} matches loaded
            </span>
          )}
        </div>

        {loading && (
          <div className="empty-state">
            <h3>Loading matches...</h3>
          </div>
        )}

        {error && (
          <div className="empty-state">
            <h3>Could not load matches</h3>
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && matches.length === 0 && (
          <div className="empty-state">
            <h3>No matches available</h3>
          </div>
        )}

        {!loading && !error && matches.length > 0 && (
          <>
            {liveMatches.length > 0 && (
              <div>
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Now</p>
                    <h2>Live matches</h2>
                  </div>
                </div>

                <MatchCards matches={liveMatches} />
              </div>
            )}

            {upcomingMatches.length > 0 && (
              <div>
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Coming up</p>
                    <h2>Upcoming matches</h2>
                  </div>
                </div>

                <MatchCards matches={upcomingMatches} />
              </div>
            )}

            {finishedMatches.length > 0 && (
              <div>
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">Completed</p>
                    <h2>Results</h2>
                  </div>
                </div>

                <MatchCards matches={finishedMatches} />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  )
}

function BackToMatch() {
  const [params] = useSearchParams()
  const from = params.get('fromMatch')
  return from && /^\d+$/.test(from) ? <Link className="back-link" to={`/matches/${from}`}>Back to match</Link> : null
}

function MatchDetailPage() {
  const { id } = useParams()

  const [match, setMatch] = useState<Match | null>(null)
  const [events, setEvents] = useState<MatchEvent[]>([])
  const [squad, setSquad] = useState<MatchSquadPlayer[]>([])
  const [activeTab, setActiveTab] = useState<'overview' | 'statistics' | 'events' | 'lineups'>('statistics')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let intervalId: ReturnType<typeof setInterval> | undefined

    async function loadInitialData() {
      try {
        setLoading(true)
        setError(null)

        const [matchResponse, eventsResponse, squadResponse] =
          await Promise.all([
            fetch(`${API_URL}/matches/${id}`),
            fetch(`${API_URL}/match-events/match/${id}`),
            fetch(`${API_URL}/match-squads/match/${id}`),
          ])

        if (!matchResponse.ok) {
          throw new Error(
            `Match request failed: ${matchResponse.status}`,
          )
        }

        if (!eventsResponse.ok) {
          throw new Error(
            `Events request failed: ${eventsResponse.status}`,
          )
        }

        if (!squadResponse.ok) {
          throw new Error(
            `Squad request failed: ${squadResponse.status}`,
          )
        }

        const matchData: Match = await matchResponse.json()
        const eventsData: MatchEvent[] = await eventsResponse.json()
        const squadData: MatchSquadPlayer[] =
          await squadResponse.json()

        if (cancelled) {
          return
        }

        setMatch(matchData)
        setEvents(eventsData)
        setSquad(squadData)

        if (matchData.status !== 'FINISHED') {
          intervalId = setInterval(() => {
            void refreshLiveData()
          }, 15000)
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not load match',
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    async function refreshLiveData() {
      try {
        const [matchResponse, eventsResponse] = await Promise.all([
          fetch(`${API_URL}/matches/${id}`),
          fetch(`${API_URL}/match-events/match/${id}`),
        ])

        if (!matchResponse.ok || !eventsResponse.ok) {
          return
        }

        const matchData: Match = await matchResponse.json()
        const eventsData: MatchEvent[] = await eventsResponse.json()

        if (cancelled) {
          return
        }

        setMatch(matchData)
        setEvents(eventsData)

        if (matchData.status === 'FINISHED' && intervalId) {
          clearInterval(intervalId)
          intervalId = undefined
        }
      } catch {
        // Keep the last successfully loaded data on screen.
      }
    }

    void loadInitialData()

    return () => {
      cancelled = true

      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  }, [id])

  function getEventTitle(event: MatchEvent) {
    switch (event.type) {
      case 'GOAL':
        return event.isOwnGoal ? 'Own goal' : 'Goal'

      case 'YELLOW_CARD':
        return event.isSecondYellow ? 'Second yellow - sent off' : 'Yellow card'

      case 'RED_CARD':
        return 'Red card'

      case 'SUBSTITUTION':
        return 'Substitution'

      default:
        return event.type
    }
  }

  function getEventDescription(event: MatchEvent) {
    const playerLink = (player: EventPlayer | null) => player
      ? <Link className="detail-link" to={`/players/${player.id}?fromMatch=${id}`}>{player.firstName} {player.lastName}</Link>
      : 'Unknown player'
    if (event.type === 'SUBSTITUTION') {
      return <>{playerLink(event.playerOut)} → {playerLink(event.playerIn)}</>
    }

    if (event.staffMember) {
      return `${event.staffMember.firstName} ${event.staffMember.lastName}`
    }

    if (event.player) {
      if (event.type === 'GOAL' && event.assistPlayer) {
        return <>{playerLink(event.player)} — Assist: {playerLink(event.assistPlayer)}</>
      }

      return playerLink(event.player)
    }

    return 'No player information'
  }

  const homeStarters = match
    ? squad.filter(
      (entry) =>
        entry.teamId === match.homeTeam.id &&
        entry.role === 'STARTER',
    )
    : []

  const homeSubstitutes = match
    ? squad.filter(
      (entry) =>
        entry.teamId === match.homeTeam.id &&
        entry.role === 'SUBSTITUTE',
    )
    : []

  const awayStarters = match
    ? squad.filter(
      (entry) =>
        entry.teamId === match.awayTeam.id &&
        entry.role === 'STARTER',
    )
    : []

  const awaySubstitutes = match
    ? squad.filter(
      (entry) =>
        entry.teamId === match.awayTeam.id &&
        entry.role === 'SUBSTITUTE',
    )
    : []

  return (
    <main className="main">
      <Link className="back-link" to="/">
        Back to matches
      </Link>

      {loading && (
        <div className="empty-state">
          <h3>Loading match...</h3>
        </div>
      )}

      {error && (
        <div className="empty-state">
          <h3>Could not load match</h3>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && match && (
        <div className="viewer-match-grid">
          <div className="viewer-match-main">
            <section className="matches-section match-detail">
            <div className="match-meta">
              <div>
                <strong><Link className="detail-link" to={`/competitions/${match.season.competition.id}?fromMatch=${id}`}>{match.season.competition.name}</Link></strong>
                <span>{match.season.name}</span>
              </div>

              <div className="favorite-heading-actions">
                <span className={`match-status match-status-${match.status.toLowerCase()}`}>
                  {match.status.replace('_', ' ')}
                </span>
                <FavoriteStar kind="match" id={match.id} name={match.homeTeam.name + ' vs ' + match.awayTeam.name} />
              </div>
            </div>

            <div className="match-content">
              <div className="team team-home">
                <EntityImage kind="team" id={match.homeTeam.id} name={match.homeTeam.name} size="md" />
                <strong><Link className="detail-link" to={`/teams/${match.homeTeam.id}?fromMatch=${id}`}>{match.homeTeam.name}</Link></strong>

                {match.homeTeam.city && (
                  <span>{match.homeTeam.city}</span>
                )}
              </div>

              <div className="score">
                <strong>
                  {match.homeScore} : {match.awayScore}
                </strong>

                {(match.status === 'LIVE' ||
                  match.status === 'HALF_TIME' ||
                  match.status === 'FINISHED') &&
                  match.clockDisplay && (
                    <span className="match-clock">
                      {match.clockDisplay}
                    </span>
                  )}

                <span>
                  {new Date(match.date).toLocaleString()}
                </span>
              </div>

              <div className="team team-away">
                <EntityImage kind="team" id={match.awayTeam.id} name={match.awayTeam.name} size="md" />
                <strong><Link className="detail-link" to={`/teams/${match.awayTeam.id}?fromMatch=${id}`}>{match.awayTeam.name}</Link></strong>

                {match.awayTeam.city && (
                  <span>{match.awayTeam.city}</span>
                )}
              </div>
            </div>
          </section>

          <nav className="viewer-match-tabs" aria-label="Match sections">
            {(['overview', 'statistics', 'events', 'lineups'] as const).map(tab => (
              <button key={tab} type="button" className={activeTab === tab ? 'viewer-match-tab viewer-match-tab--active' : 'viewer-match-tab'}
                aria-current={activeTab === tab ? 'page' : undefined}
                onClick={() => setActiveTab(tab)}>
                <span aria-hidden="true">{tab === 'overview' ? '◉' : tab === 'statistics' ? '▥' : tab === 'events' ? '◷' : '♙'}</span>
                {tab === 'overview' ? 'Overview' : tab === 'statistics' ? 'Statistics' : tab === 'events' ? 'Events' : 'Line-ups'}
              </button>
            ))}
          </nav>
          {activeTab === 'overview' && <section className="matches-section viewer-overview-panel">
            <div className="section-heading">
              <div><p className="eyebrow">Match centre</p><h2>Overview</h2></div>
            </div>
            <div className="viewer-overview-facts">
              <div><span>Competition</span><strong>{match.season.competition.name}</strong></div>
              <div><span>Season</span><strong>{match.season.name}</strong></div>
              <div><span>Match status</span><strong>{match.status.replace('_', ' ')}</strong></div>
              <div><span>Recorded events</span><strong>{events.length}</strong></div>
            </div>
          </section>}
          {activeTab === 'statistics' && <MatchStatistics match={match} events={events} />}
          {activeTab === 'events' && <section className="matches-section timeline-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Match timeline</p>
                <h2>Events</h2>
              </div>

              <span className="status-badge">
                {events.length} events
              </span>
            </div>

            {events.length === 0 ? (
              <div className="empty-state">
                <h3>No match events</h3>
              </div>
            ) : (
              <div className="timeline">
                {events.map((event) => (
                  <div className="timeline-event" key={event.id}>
                    <div className="timeline-minute">
                      {event.minute !== null
                        ? `${event.minute}'`
                        : '-'}
                    </div>

                    <div className="timeline-marker" />

                    <div className="timeline-content">
                      <strong
                        className={`event-title event-${event.type.toLowerCase()}`}
                      >
                        <span className="event-icon">
                          {event.type === 'GOAL' && 'G'}
                          {event.type === 'YELLOW_CARD' && (event.isSecondYellow ? 'Y/R' : 'Y')}
                          {event.type === 'RED_CARD' && 'R'}
                          {event.type === 'SUBSTITUTION' && 'S'}
                        </span>

                        {getEventTitle(event)}
                      </strong>

                      <span>{getEventDescription(event)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>}

          {activeTab === 'lineups' && <section className="matches-section lineup-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Match squad</p>
                <h2>Lineups</h2>
              </div>

              <span className="status-badge">
                {squad.length} players
              </span>
            </div>

            {squad.length === 0 ? (
              <div className="empty-state">
                <h3>No lineup available</h3>
              </div>
            ) : (
              <div className="lineups">
                <div className="lineup-team">
                  <h3><Link className="detail-link" to={`/teams/${match.homeTeam.id}?fromMatch=${id}`}>{match.homeTeam.name}</Link></h3>

                  <h4>Starting lineup</h4>

                  <div className="player-list">
                    {homeStarters.length === 0 && (
                      <p className="lineup-empty">
                        No starters available
                      </p>
                    )}

                    {homeStarters.map((entry) => (
                      <div
                        className="lineup-player"
                        key={entry.id}
                      >
                        <EntityImage kind="player" id={entry.playerId} name={entry.player.firstName + ' ' + entry.player.lastName} />
                        <strong>
                          <Link className="detail-link" to={`/players/${entry.playerId}?fromMatch=${id}`}>{entry.player.firstName} {entry.player.lastName}</Link>
                        </strong>

                        <span>
                          {entry.player.position ??
                            'Unknown position'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <h4>Substitutes</h4>

                  <div className="player-list">
                    {homeSubstitutes.length === 0 && (
                      <p className="lineup-empty">
                        No substitutes available
                      </p>
                    )}

                    {homeSubstitutes.map((entry) => (
                      <div
                        className="lineup-player"
                        key={entry.id}
                      >
                        <EntityImage kind="player" id={entry.playerId} name={entry.player.firstName + ' ' + entry.player.lastName} />
                        <strong>
                          <Link className="detail-link" to={`/players/${entry.playerId}?fromMatch=${id}`}>{entry.player.firstName} {entry.player.lastName}</Link>
                        </strong>

                        <span>
                          {entry.player.position ??
                            'Unknown position'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lineup-team">
                  <h3><Link className="detail-link" to={`/teams/${match.awayTeam.id}?fromMatch=${id}`}>{match.awayTeam.name}</Link></h3>

                  <h4>Starting lineup</h4>

                  <div className="player-list">
                    {awayStarters.length === 0 && (
                      <p className="lineup-empty">
                        No starters available
                      </p>
                    )}

                    {awayStarters.map((entry) => (
                      <div
                        className="lineup-player"
                        key={entry.id}
                      >
                        <EntityImage kind="player" id={entry.playerId} name={entry.player.firstName + ' ' + entry.player.lastName} />
                        <strong>
                          <Link className="detail-link" to={`/players/${entry.playerId}?fromMatch=${id}`}>{entry.player.firstName} {entry.player.lastName}</Link>
                        </strong>

                        <span>
                          {entry.player.position ??
                            'Unknown position'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <h4>Substitutes</h4>

                  <div className="player-list">
                    {awaySubstitutes.length === 0 && (
                      <p className="lineup-empty">
                        No substitutes available
                      </p>
                    )}

                    {awaySubstitutes.map((entry) => (
                      <div
                        className="lineup-player"
                        key={entry.id}
                      >
                        <EntityImage kind="player" id={entry.playerId} name={entry.player.firstName + ' ' + entry.player.lastName} />
                        <strong>
                          <Link className="detail-link" to={`/players/${entry.playerId}?fromMatch=${id}`}>{entry.player.firstName} {entry.player.lastName}</Link>
                        </strong>

                        <span>
                          {entry.player.position ??
                            'Unknown position'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>}
          </div>
          <ViewerMatchSidebar key={match.season.id} match={match} />
        </div>
      )}
    </main>
  )
}

function CompetitionStandings({ competition }: { competition: CompetitionWithSeasons }) {
  const [selectedSeasonId, setSelectedSeasonId] = useState<number | null>(
    competition.seasons[0]?.id ?? null,
  )
  const [standings, setStandings] = useState<Standing[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (selectedSeasonId === null) return
    let cancelled = false
    async function loadStandings() {
      setLoading(true)
      setError(null)
      try {
        const response = await fetch(
          `${API_URL}/seasons/${selectedSeasonId}/standings`,
        )
        if (!response.ok) throw new Error(`Standings request failed: ${response.status}`)
        const data: Standing[] = await response.json()
        if (!cancelled) setStandings(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load standings')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadStandings()
    return () => { cancelled = true }
  }, [selectedSeasonId])

  return (
    <section className="matches-section competition-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Competition</p>
          <div className="favorite-title">
            <h2>{competition.name}</h2>
            <FavoriteStar kind="competition" id={competition.id} name={competition.name} />
          </div>
          {competition.description && <p>{competition.description}</p>}
        </div>
      </div>
      {competition.seasons.length > 0 ? (
        <>
          <div className="standings-toolbar">
            <div>
              <p className="eyebrow">Season table</p>
              <h2>League standings</h2>
              <p className="standings-toolbar__description">Follow teams and results across the selected season.</p>
            </div>
            <div className="standings-toolbar__select">
              <label htmlFor={`season-${competition.id}`}>Season</label>
              <select id={`season-${competition.id}`} value={selectedSeasonId ?? ''}
                onChange={(event) => setSelectedSeasonId(Number(event.target.value))}>
                {competition.seasons.map((season) => <option key={season.id} value={season.id}>{season.name}</option>)}
              </select>
            </div>
          </div>
          {loading ? (
            <div className="empty-state"><h3>Loading standings...</h3></div>
          ) : error ? (
            <div className="empty-state"><h3>Could not load standings</h3><p>{error}</p></div>
          ) : (
            <div className="standings-wrapper">
              <table className="standings-table" aria-label={`League standings for ${competition.name}`}>
                <thead><tr>
                  <th scope="col" title="Position">#</th><th scope="col">Team</th>
                  <th scope="col" title="Played">P</th><th scope="col" title="Won">W</th>
                  <th scope="col" title="Drawn">D</th><th scope="col" title="Lost">L</th>
                  <th scope="col" title="Goals for">GF</th><th scope="col" title="Goals against">GA</th>
                  <th scope="col" title="Goal difference">GD</th><th scope="col" title="Points">PTS</th>
                </tr></thead>
                <tbody>
                  {standings.map((entry) => (
                    <tr key={entry.teamId}>
                      <td><span className="standings-rank">{entry.position}</span></td>
                      <th scope="row" className="standings-team">
                        <Link className="standings-team__link" to={`/teams/${entry.teamId}`}>
                          <EntityImage kind="team" id={entry.teamId} name={entry.teamName} />
                          <span>{entry.teamName}</span>
                        </Link>
                      </th>
                      <td>{entry.played}</td><td className="standings-wins">{entry.won}</td>
                      <td>{entry.drawn}</td><td>{entry.lost}</td>
                      <td>{entry.goalsFor}</td><td>{entry.goalsAgainst}</td>
                      <td className={entry.goalDifference > 0 ? 'standings-positive' : entry.goalDifference < 0 ? 'standings-negative' : ''}>
                        {entry.goalDifference > 0 ? '+' : ''}{entry.goalDifference}
                      </td>
                      <td><span className="standings-points">{entry.points}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {standings.length === 0 && <p>No standings available.</p>}
            </div>
          )}
        </>
      ) : <p>No seasons available.</p>}
    </section>
  )
}

function CompetitionsPage() {
  const { id } = useParams()
  const [competitions, setCompetitions] = useState<CompetitionWithSeasons[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function loadCompetitions() {
      try {
        setLoading(true)
        setError(null)
        const response = await fetch(API_URL + '/competitions' + (id ? '/' + id : ''))
        if (!response.ok) throw new Error(`API request failed: ${response.status}`)
        const data: CompetitionWithSeasons | CompetitionWithSeasons[] = await response.json()
        if (!cancelled) setCompetitions(Array.isArray(data) ? data : [data])
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load competitions')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadCompetitions()
    return () => { cancelled = true }
  }, [id])

  return (
    <main className="main">
      <BackToMatch />
      <section className="hero">
        <p className="eyebrow">Competitions</p>
        <h1>{id && competitions[0] ? competitions[0].name : 'Competitions & standings'}</h1>
        <p className="hero-description">Follow league tables, seasons and competition results.</p>
      </section>
      {loading && <section className="matches-section"><div className="empty-state"><h3>Loading competitions...</h3></div></section>}
      {error && <section className="matches-section"><div className="empty-state"><h3>Could not load competition data</h3><p>{error}</p></div></section>}
      {!loading && !error && competitions.map((competition) => (
        <CompetitionStandings key={competition.id} competition={competition} />
      ))}
    </main>
  )
}

function TeamsPage() {
  const [teams, setTeams] = useState<TeamListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadTeams() {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch(
          API_URL + '/teams',
        )

        if (!response.ok) {
          throw new Error(
            `API request failed: ${response.status}`,
          )
        }

        const data: TeamListItem[] = await response.json()
        setTeams(data)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load teams',
        )
      } finally {
        setLoading(false)
      }
    }

    void loadTeams()
  }, [])

  return (
    <main className="main">
      <section className="hero">
        <p className="eyebrow">Teams</p>

        <h1>Football teams</h1>

        <p className="hero-description">
          Browse teams, squads and match history.
        </p>
      </section>

      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Directory</p>
            <h2>Teams</h2>
          </div>

          {!loading && !error && (
            <span className="status-badge">
              {teams.length} teams
            </span>
          )}
        </div>

        {loading && (
          <div className="empty-state">
            <h3>Loading teams...</h3>
          </div>
        )}

        {error && (
          <div className="empty-state">
            <h3>Could not load teams</h3>
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && teams.length === 0 && (
          <div className="empty-state">
            <h3>No teams available</h3>
          </div>
        )}

        {!loading && !error && teams.length > 0 && (
          <div className="team-directory">
            {teams.map((team) => (
              <Link
                className="team-directory-card"
                key={team.id}
                to={`/teams/${team.id}`}
              >
                <div>
                  <p className="eyebrow">
                    {team.season.competition.name}
                  </p>

                  <EntityImage kind="team" id={team.id} name={team.name} size="md" />
                  <h3>{team.name}</h3>

                  <p>
                    {team.city ?? 'Unknown city'}
                  </p>
                </div>

                <span>{team.season.name}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

function PlayersPage() {
  const [players, setPlayers] = useState<PlayerListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadPlayers() {
      try {
        setLoading(true)
        setError(null)

        const response = await fetch(
          API_URL + '/players',
        )

        if (!response.ok) {
          throw new Error(
            `API request failed: ${response.status}`,
          )
        }

        const data: PlayerListItem[] = await response.json()
        setPlayers(data)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load players',
        )
      } finally {
        setLoading(false)
      }
    }

    void loadPlayers()
  }, [])

  return (
    <main className="main">
      <section className="hero">
        <p className="eyebrow">Players</p>
        <h1>Football players</h1>

        <p className="hero-description">
          Browse registered players, teams and positions.
        </p>
      </section>

      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Directory</p>
            <h2>Players</h2>
          </div>

          {!loading && !error && (
            <span className="status-badge">
              {players.length} players
            </span>
          )}
        </div>

        {loading && (
          <div className="empty-state">
            <h3>Loading players...</h3>
          </div>
        )}

        {error && (
          <div className="empty-state">
            <h3>Could not load players</h3>
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && players.length === 0 && (
          <div className="empty-state">
            <h3>No players available</h3>
          </div>
        )}

        {!loading && !error && players.length > 0 && (
          <div className="team-directory">
            {players.map((player) => (
              <Link
                className="team-directory-card"
                key={player.id}
                to={`/players/${player.id}`}
              >
                <div>
                  <p className="eyebrow">
                    {player.position ?? 'Unknown position'}
                  </p>

                  <EntityImage kind="player" id={player.id} name={player.firstName + ' ' + player.lastName} size="md" />
                  <h3>
                    {player.firstName} {player.lastName}
                  </h3>

                  <p>
                    {player.team?.name ?? 'No team'}
                  </p>
                </div>

                <span>
                  {player.isActive ? 'Active' : 'Inactive'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}



function PlayerDetailPage() {
  const { id } = useParams()
  const [player, setPlayer] = useState<PlayerDetail | null>(null)
  const [matchHistory, setMatchHistory] = useState<PlayerMatchHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadPlayer() {
      try {
        setLoading(true)
        setError(null)

        const [playerResponse, historyResponse] =
          await Promise.all([
            fetch(`${API_URL}/players/${id}`),
            fetch(`${API_URL}/players/${id}/matches`),
          ])

        if (!playerResponse.ok) {
          throw new Error(
            `Player API request failed: ${playerResponse.status}`,
          )
        }

        if (!historyResponse.ok) {
          throw new Error(
            `Match history API request failed: ${historyResponse.status}`,
          )
        }

        const playerData: PlayerDetail =
          await playerResponse.json()

        const historyData: PlayerMatchHistory[] =
          await historyResponse.json()

        setPlayer(playerData)
        setMatchHistory(historyData)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load player',
        )
      } finally {
        setLoading(false)
      }
    }

    void loadPlayer()
  }, [id])

  if (loading) {
    return (
      <main className="main">
        <div className="empty-state">
          <h3>Loading player...</h3>
        </div>
      </main>
    )
  }

  if (error || !player) {
    return (
      <main className="main">
        <div className="empty-state">
          <h3>Could not load player</h3>
          <p>{error ?? 'Player not found'}</p>
        </div>
      </main>
    )
  }



  return (
    <main className="main">
      <BackToMatch />
      <section className="hero">
        <p className="eyebrow">
          {player.position ?? 'Player'}
        </p>

        <div className="favorite-title">
          <EntityImage kind="player" id={player.id} name={player.firstName + ' ' + player.lastName} size="lg" />
          <h1>{player.firstName} {player.lastName}</h1>
          <FavoriteStar kind="player" id={player.id} name={player.firstName + ' ' + player.lastName} />
        </div>

        <p className="hero-description">
          {player.team?.name ?? 'No current team'}
        </p>
      </section>

      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Player profile</p>
            <h2>Overview</h2>
          </div>

          <span className="status-badge">
            {player.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div className="team-directory-card">
          <div>
            <p className="eyebrow">Birth date</p>

            <h3>
              {player.birthDate
                ? new Date(player.birthDate).toLocaleDateString()
                : 'Unknown'}
            </h3>
          </div>
        </div>

        <div className="team-directory">
          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Position</p>
              <h3>
                {player.position ?? 'Unknown'}
              </h3>
            </div>
          </div>



          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Team</p>

              {player.team ? (
                <Link to={`/teams/${player.team.id}`}>
                  <h3>
                    {player.team.name ?? 'Unknown team'}
                  </h3>
                </Link>
              ) : (
                <h3>No team</h3>
              )}
            </div>
          </div>
        </div>
      </section>
      <section className="matches-section">
        <h2>Season team memberships</h2>
        {(player.memberships?.length ?? 0) === 0 && <p>No registered season memberships yet.</p>}
        <div className="team-directory">
          {player.memberships?.map(m => <div className="team-directory-card" key={m.id}>
            <div>
              <p className="eyebrow">{m.season.competition.name} · {m.season.name}</p>
              <Link to={`/teams/${m.team.id}`}><h3>{m.team.name}</h3></Link>
              <p>{m.startAt?.slice(0, 10) ?? 'From season start'} – {m.endAt?.slice(0, 10) ?? 'Active'}</p>
            </div>
          </div>)}
        </div>
      </section>
      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Performance</p>
            <h2>Statistics</h2>
          </div>
        </div>

        <div className="team-directory">
          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Appearances</p>
              <h3>{player.statistics.appearances}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Goals</p>
              <h3>{player.statistics.goals}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Assists</p>
              <h3>{player.statistics.assists}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Own goals</p>
              <h3>{player.statistics.ownGoals}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Yellow cards</p>
              <h3>{player.statistics.yellowCards}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Red cards</p>
              <h3>{player.statistics.redCards}</h3>
            </div>
          </div>
        </div>
      </section>
      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Appearances</p>
            <h2>Match history</h2>
          </div>

          <span className="status-badge">
            {matchHistory.length} matches
          </span>
        </div>

        {matchHistory.length === 0 ? (
          <div className="empty-state">
            <h3>No finished matches</h3>
            <p>
              This player has no finished match appearances yet.
            </p>
          </div>
        ) : (
          <div className="match-list">
            {matchHistory.map((appearance) => (
              <Link
                className="match-card-link"
                key={appearance.matchId}
                to={`/matches/${appearance.matchId}`}
              >
                <article className="match-card">
                  <div className="match-meta">
                    <div>
                      <strong>
                        {appearance.competition.name}
                      </strong>

                      <span>{appearance.season.name}</span>
                    </div>

                    <span className="status-badge">
                      {appearance.role === 'STARTER'
                        ? 'Starter'
                        : 'Substitute'}
                    </span>
                  </div>

                  <div className="match-content">
                    <div className="team team-home">
                      <strong>
                        {appearance.homeTeam.name}
                      </strong>
                    </div>

                    <div className="score">
                      <strong>
                        {appearance.homeScore} :{' '}
                        {appearance.awayScore}
                      </strong>

                      <span>
                        {new Date(
                          appearance.date,
                        ).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="team team-away">
                      <strong>
                        {appearance.awayTeam.name}
                      </strong>
                    </div>
                  </div>

                  <div className="match-meta">
                    <span>
                      Goals: {appearance.statistics.goals}
                    </span>

                    <span>
                      Assists: {appearance.statistics.assists}
                    </span>

                    <span>
                      Yellow cards:{' '}
                      {appearance.statistics.yellowCards}
                    </span>

                    <span>
                      Red cards:{' '}
                      {appearance.statistics.redCards}
                    </span>

                    {appearance.statistics.ownGoals > 0 && (
                      <span>
                        Own goals:{' '}
                        {appearance.statistics.ownGoals}
                      </span>
                    )}
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

function TeamDetailPage() {
  const { id } = useParams()

  const [team, setTeam] = useState<TeamDetail | null>(null)
  const [upcomingMatches, setUpcomingMatches] = useState<Match[]>([])
  const [matchHistory, setMatchHistory] = useState<TeamMatchHistory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadTeam() {
      try {
        setLoading(true)
        setError(null)

        const [teamResponse, matchesResponse, historyResponse] =
          await Promise.all([
            fetch(`${API_URL}/teams/${id}`),
            fetch(`${API_URL}/matches?teamId=${id}`),
            fetch(`${API_URL}/teams/${id}/matches`),
          ])

        if (!teamResponse.ok) {
          throw new Error(
            `Team request failed: ${teamResponse.status}`,
          )
        }

        if (!matchesResponse.ok) {
          throw new Error(
            `Matches request failed: ${matchesResponse.status}`,
          )
        }

        if (!historyResponse.ok) {
          throw new Error(
            `Match history request failed: ${historyResponse.status}`,
          )
        }

        const teamData: TeamDetail = await teamResponse.json()
        const matchesData: Match[] = await matchesResponse.json()
        const historyData: TeamMatchHistory[] =
          await historyResponse.json()

        setTeam(teamData)

        setUpcomingMatches(
          matchesData
            .filter(
              (match) =>
                match.status === 'SCHEDULED' ||
                match.status === 'PRE_MATCH',
            )
            .sort(
              (a, b) =>
                new Date(a.date).getTime() -
                new Date(b.date).getTime(),
            ),
        )

        setMatchHistory(historyData)
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load team',
        )
      } finally {
        setLoading(false)
      }
    }

    void loadTeam()
  }, [id])

  if (loading) {
    return (
      <main className="main">
        <div className="empty-state">
          <h3>Loading team...</h3>
        </div>
      </main>
    )
  }

  if (error || !team) {
    return (
      <main className="main">
        <div className="empty-state">
          <h3>Could not load team</h3>
          <p>{error}</p>
        </div>
      </main>
    )
  }

  return (
    <main className="main">
      <BackToMatch />
      <section className="hero">
        <p className="eyebrow">
          {team.season.competition.name}
        </p>

        <div className="favorite-title">
          <EntityImage kind="team" id={team.id} name={team.name} size="lg" />
          <h1>{team.name}</h1>
          <FavoriteStar kind="team" id={team.id} name={team.name} />
        </div>

        <p className="hero-description">
          {team.city && `${team.city} · `}
          {team.season.name}
        </p>
      </section>

      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Performance</p>
            <h2>Statistics</h2>
          </div>

          <span className="status-badge">
            {team.statistics.points} points
          </span>
        </div>

        <div className="team-directory">
          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Played</p>
              <h3>{team.statistics.played}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Wins</p>
              <h3>{team.statistics.wins}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Draws</p>
              <h3>{team.statistics.draws}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Losses</p>
              <h3>{team.statistics.losses}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Goals for</p>
              <h3>{team.statistics.goalsFor}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Goals against</p>
              <h3>{team.statistics.goalsAgainst}</h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Goal difference</p>
              <h3>
                {team.statistics.goalDifference > 0 ? '+' : ''}
                {team.statistics.goalDifference}
              </h3>
            </div>
          </div>

          <div className="team-directory-card">
            <div>
              <p className="eyebrow">Points</p>
              <h3>{team.statistics.points}</h3>
            </div>
          </div>
        </div>
      </section>

      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Squad</p>
            <h2>Players</h2>
          </div>

          <span className="status-badge">
            {team.players.length} players
          </span>
        </div>

        {team.players.length === 0 ? (
          <div className="empty-state">
            <h3>No players</h3>
            <p>This team currently has no registered players.</p>
          </div>
        ) : (
          <div className="player-list">
            {team.players.map((player) => (
              <Link
                className="lineup-player"
                key={player.id}
                to={`/players/${player.id}`}
              >
                <EntityImage kind="player" id={player.id} name={player.firstName + ' ' + player.lastName} />
                <strong>
                  {player.firstName} {player.lastName}
                </strong>

                <span>
                  {player.position ?? 'Unknown position'}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {upcomingMatches.length > 0 && (
        <section className="matches-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Coming up</p>
              <h2>Upcoming matches</h2>
            </div>

            <span className="status-badge">
              {upcomingMatches.length} matches
            </span>
          </div>

          <MatchCards matches={upcomingMatches} />
        </section>
      )}

      <section className="matches-section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Completed</p>
            <h2>Match history</h2>
          </div>

          <span className="status-badge">
            {matchHistory.length} matches
          </span>
        </div>

        {matchHistory.length === 0 ? (
          <div className="empty-state">
            <h3>No finished matches</h3>
            <p>This team has no finished matches yet.</p>
          </div>
        ) : (
          <div className="match-list">
            {matchHistory.map((match) => (
              <Link
                className="match-card-link"
                key={match.matchId}
                to={`/matches/${match.matchId}`}
              >
                <article className="match-card">
                  <div className="match-meta">
                    <div>
                      <strong>{match.competition.name}</strong>
                      <span>{match.season.name}</span>
                    </div>

                    <span className="status-badge">
                      {match.result}
                    </span>
                  </div>

                  <div className="match-content">
                    <div className="team team-home">
                      <strong>{match.homeTeam.name}</strong>
                    </div>

                    <div className="score">
                      <strong>
                        {match.homeScore} : {match.awayScore}
                      </strong>

                      <span>
                        {new Date(match.date).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="team team-away">
                      <strong>{match.awayTeam.name}</strong>
                    </div>
                  </div>

                  <div className="match-meta">
                    <span>
                      vs {match.opponent.name}
                    </span>

                    <span>
                      {match.venue === 'HOME' ? 'Home' : 'Away'}
                    </span>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}

function App() {
  const { token, error, ready, busy, reload } = useFavorites()
  const location = useLocation()
  const isViewer = !location.pathname.startsWith('/admin')
  return (
    <div className={isViewer ? 'app viewer-theme' : 'app'}>
      <Header />
      {error && <div className="favorite-error" role="alert">
        <span>{error}</span>
        {token && !ready && <button disabled={busy} onClick={reload}>Retry</button>}
        {!token && <Link to="/favorites">Sign in</Link>}
      </div>}

      <Routes>
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/login" element={<FavoritesPage />} />
        <Route path="/register" element={<FavoritesPage />} />
        <Route
          path="/"
          element={<MatchListPage />}
        />

        <Route
          path="/competitions"
          element={<CompetitionsPage />}
        />
        <Route path="/competitions/:id" element={<CompetitionsPage />} />

        <Route
          path="/teams"
          element={<TeamsPage />}
        />

        <Route
          path="/teams/:id"
          element={<TeamDetailPage />}
        />

        <Route
          path="/matches/:id"
          element={<MatchDetailPage />}
        />

        <Route
          path="/admin/login"
          element={<AdminLoginPage />}
        />

        <Route
          path="/admin/matches"
          element={<AdminMatchesPage />}
        />
        <Route path="/admin/system" element={<SystemAdminPage />} />
        <Route path="/admin/competition" element={<CompetitionAdminPage />} />
        <Route path="/admin/players" element={<PlayerManagementPage />} />
        <Route
          path="/admin/matches/new"
          element={<AdminCreateMatchPage />}
        />

        <Route
          path="/admin/matches/:id"
          element={<AdminMatchGate />}
        />
        <Route
          path="/players"
          element={<PlayersPage />}
        />

        <Route
          path="/players/:id"
          element={<PlayerDetailPage />}
        />
      </Routes>

    </div>
  )
}

export default App

