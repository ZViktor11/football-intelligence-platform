import { API_URL } from './config'
import { useState } from 'react'
import './MatchStatistics.css'

export type Statistics = {
  shotsOnTargetEnabled: boolean
  possessionEnabled: boolean
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  homePossessionPercent: number | null
  awayPossessionPercent: number | null
  possessionSide: 'HOME' | 'AWAY' | null
}
export type StatisticEvent = {
  type: 'GOAL' | 'YELLOW_CARD' | 'RED_CARD' | 'SUBSTITUTION'
  teamId: number | null
  isSecondYellow?: boolean
}
type Props = {
  match: {
    id: number
    status: string
    homeScore: number
    awayScore: number
    homeTeam: { id: number; name: string }
    awayTeam: { id: number; name: string }
    statistics?: Statistics
  }
  events?: StatisticEvent[]
  onChanged?: () => void | Promise<unknown>
  token?: string | null
  onSessionExpired?: () => void
}

type ComparisonProps = {
  title: string
  homeValue: number | null
  awayValue: number | null
  suffix?: string
  indicator?: 'goal' | 'yellow' | 'red'
  homeName: string
  awayName: string
}
export function StatisticComparison({ title, homeValue, awayValue, suffix = '', indicator, homeName, awayName }: ComparisonProps) {
  const valid = homeValue !== null && awayValue !== null
  const home = Math.max(0, homeValue ?? 0)
  const away = Math.max(0, awayValue ?? 0)
  const sum = home + away
  const homeShare = valid && sum > 0 ? home / sum * 100 : 0
  const awayShare = valid && sum > 0 ? away / sum * 100 : 0
  const isEmpty = !valid || sum === 0

  return <div className={`stat-comparison${indicator ? ` stat-comparison--${indicator}` : ""}`} aria-label={`${title}: ${homeName} ${homeValue ?? 'unknown'}${suffix}; ${awayName} ${awayValue ?? 'unknown'}${suffix}`}>
    <div className="stat-comparison__values">
      <span className="stat-comparison__number" title={homeName}>{homeValue === null ? '—' : `${homeValue}${suffix}`}</span>
      <span className="stat-comparison__title">{indicator && <span className={`stat-comparison__indicator stat-comparison__indicator--${indicator}`} aria-hidden="true" />}{title}</span>
      <span className="stat-comparison__number stat-comparison__number--away" title={awayName}>{awayValue === null ? '—' : `${awayValue}${suffix}`}</span>
    </div>
    <div className="stat-comparison__track" aria-hidden="true">
      {isEmpty ? <div className="stat-comparison__empty" /> : <>
        <div className="stat-comparison__home" style={{ width: homeShare + '%' }} />
        <div className="stat-comparison__away" style={{ width: awayShare + '%' }} />
      </>}
    </div>
  </div>
}

export default function MatchStatistics({ match, events, token, onChanged, onSessionExpired }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const stats = match.statistics
  // Match score is the authoritative value, including own goals.
  // Cards come from the already-loaded event timeline, not a second API call.
  const cards = events?.reduce((result, event) => {
    const side = event.teamId === match.homeTeam.id ? 'home'
      : event.teamId === match.awayTeam.id ? 'away' : null
    if (!side) return result
    if (event.type === 'YELLOW_CARD') {
      result[side].yellow++
      if (event.isSecondYellow) result[side].red++
    } else if (event.type === 'RED_CARD') result[side].red++
    return result
  }, { home: { yellow: 0, red: 0 }, away: { yellow: 0, red: 0 } })

  const settingsEditable = match.status === 'SCHEDULED' || match.status === 'PRE_MATCH'
  const live = match.status === 'LIVE'
  async function change(action: string, data: object) {
    if (!token || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(API_URL + '/matches/' + match.id + '/statistics/' + action, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (response.status === 401) { onSessionExpired?.(); return }
      if (!response.ok) throw new Error(await response.text())
      await onChanged?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return <section className="matches-section match-statistics">
    <div className="section-heading">
      <div>
        <p className="eyebrow">Match centre</p>
        <h2>Match statistics</h2>
      </div>
      <span className="status-badge">Head to head</span>
    </div>
    {error && <p className="form-alert form-alert--error" role="alert">{error}</p>}
    {token && stats && settingsEditable && <div className="stat-settings" aria-label="Statistics configuration">
      <label className="stat-setting">
        <input type="checkbox" checked={stats.shotsOnTargetEnabled} disabled={busy}
          onChange={e => void change('settings', { shotsOnTargetEnabled: e.target.checked, possessionEnabled: stats.possessionEnabled })} />
        Track shots on target
      </label>
      <label className="stat-setting">
        <input type="checkbox" checked={stats.possessionEnabled} disabled={busy}
          onChange={e => void change('settings', { shotsOnTargetEnabled: stats.shotsOnTargetEnabled, possessionEnabled: e.target.checked })} />
        Track possession
      </label>
    </div>}
    <div className="stat-board">
      <div className="stat-board__teams">
        <div className="stat-board__team"><span className="stat-board__side">Home</span><strong>{match.homeTeam.name}</strong></div>
        <span className="stat-board__versus">VS</span>
        <div className="stat-board__team stat-board__team--away"><span className="stat-board__side">Away</span><strong>{match.awayTeam.name}</strong></div>
      </div>
      <StatisticComparison title="Goals" indicator="goal" homeValue={match.homeScore} awayValue={match.awayScore}
        homeName={match.homeTeam.name} awayName={match.awayTeam.name} />
      {stats?.possessionEnabled && <StatisticComparison title="Possession" homeValue={stats.homePossessionPercent}
        awayValue={stats.awayPossessionPercent} suffix="%" homeName={match.homeTeam.name} awayName={match.awayTeam.name} />}
      {stats?.shotsOnTargetEnabled && <StatisticComparison title="Shots on target" homeValue={stats.homeShotsOnTarget}
        awayValue={stats.awayShotsOnTarget} homeName={match.homeTeam.name} awayName={match.awayTeam.name} />}
      {cards && <StatisticComparison title="Yellow cards" indicator="yellow" homeValue={cards.home.yellow} awayValue={cards.away.yellow}
        homeName={match.homeTeam.name} awayName={match.awayTeam.name} />}
      {cards && <StatisticComparison title="Red cards" indicator="red" homeValue={cards.home.red} awayValue={cards.away.red}
        homeName={match.homeTeam.name} awayName={match.awayTeam.name} />}
    </div>

    {token && stats?.shotsOnTargetEnabled && (live || match.status === 'HALF_TIME') && <div className="stat-admin-controls">
      <h3>Shots on target · live counters</h3>
      <div className="stat-counter-grid">
        {(['HOME', 'AWAY'] as const).map(side => {
          const count = side === 'HOME' ? stats.homeShotsOnTarget : stats.awayShotsOnTarget
          return <div className="stat-counter" key={side}>
            <span>{side === 'HOME' ? match.homeTeam.name : match.awayTeam.name}</span>
            <div className="stat-counter__buttons">
              <button type="button" className="btn-secondary" aria-label={`Decrease ${side.toLowerCase()} shots on target`}
                disabled={busy || count === 0} onClick={() => void change('shots', { side, delta: -1 })}>−</button>
              <strong>{count}</strong>
              <button type="button" aria-label={`Increase ${side.toLowerCase()} shots on target`}
                disabled={busy} onClick={() => void change('shots', { side, delta: 1 })}>+</button>
            </div>
          </div>
        })}
      </div>
    </div>}
    {token && stats?.possessionEnabled && live && <div className="stat-admin-controls">
      <h3>Possession · live timer</h3>
      <div className="stat-possession-actions" role="group" aria-label="Select team in possession or pause">
        {(['HOME', 'AWAY', null] as const).map(side =>
          <button type="button" key={side ?? 'pause'}
            className={stats.possessionSide === side ? 'stat-possession-actions__active' : 'btn-secondary'}
            aria-pressed={stats.possessionSide === side}
            disabled={busy || stats.possessionSide === side}
            onClick={() => void change('possession', { side })}>
            {side === 'HOME' ? match.homeTeam.name : side === 'AWAY' ? match.awayTeam.name : 'Pause'}
          </button>)}
      </div>
      <p className="stat-helper">Pause excludes breaks in play. Displayed percentages refresh with the match data.</p>
    </div>}
  </section>
}
