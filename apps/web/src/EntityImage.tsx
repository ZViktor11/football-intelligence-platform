import { useState } from 'react'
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
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const path = kind === 'team' ? 'teams' : 'players'
  const imageUrl = `${API_URL}/media/${path}/${id}?v=${version}`
  const failed = brokenUrl === imageUrl
  const initials = name.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
  return <span className={`entity-image entity-image--${size} entity-image--${kind}`} title={name}>
    {failed || !id
      ? <span className="entity-image__fallback" aria-hidden="true">{initials || '?'}</span>
      : <img alt={kind === 'team' ? `${name} club badge` : `${name} portrait`}
          src={imageUrl}
          loading="lazy"
          onError={() => setBrokenUrl(imageUrl)} />}
  </span>
}
