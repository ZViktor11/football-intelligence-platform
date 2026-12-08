import { useEffect, useState } from 'react'
import { API_URL } from './config'
import './EntityImage.css'

type EntityKind = 'team' | 'player'
type Props = {
  kind: EntityKind
  id: number
  name: string
  size?: 'sm' | 'md' | 'lg'
  version?: number
}

export default function EntityImage({ kind, id, name, size = 'sm', version = 0 }: Props) {
  const [failed, setFailed] = useState(false)
  const path = kind === 'team' ? 'teams' : 'players'
  useEffect(() => setFailed(false), [kind, id, version])
  const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
  return <span className={`entity-image entity-image--${size} entity-image--${kind}`} title={name}>
    {failed || !id
      ? <span className="entity-image__fallback" aria-hidden="true">{initials || '?'}</span>
      : <img alt={kind === 'team' ? `${name} club badge` : `${name} portrait`}
          src={`${API_URL}/media/${path}/${id}?v=${version}`}
          loading="lazy"
          onError={() => setFailed(true)} />}
  </span>
}
