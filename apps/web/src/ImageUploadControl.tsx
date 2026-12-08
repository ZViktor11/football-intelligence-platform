import { useState } from 'react'
import { API_URL } from './config'
import EntityImage from './EntityImage'

type Target = 'team' | 'player'
type Props = { kind: Target; id: number; name: string; onChanged?: () => void }

async function convertImage(file: File): Promise<{ mimeType: string; base64: string }> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a PNG, JPEG or WebP image')
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Original image must be smaller than 10 MB')

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('Could not decode image')
    const maxSide = 640
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Image processing is unavailable in this browser')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    // WebP preserves the transparency of uploaded club badges.
    const dataUrl = canvas.toDataURL('image/webp', 0.8)
    const [header, base64] = dataUrl.split(',')
    const mimeType = header.includes('image/webp') ? 'image/webp' : 'image/png'
    if (!base64 || Math.ceil(base64.length * 3 / 4) > 512 * 1024) {
      throw new Error('Processed picture is too large; please choose a smaller image')
    }
    return { mimeType, base64 }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export default function ImageUploadControl({ kind, id, name, onChanged }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const path = kind === 'team' ? 'teams' : 'players'

  async function request(method: 'POST' | 'DELETE') {
    const token = localStorage.getItem('accessToken')
    if (!token) throw new Error('Please sign in as an administrator')
    let body: string | undefined
    if (method === 'POST') {
      if (!file) throw new Error('Choose a picture first')
      body = JSON.stringify(await convertImage(file))
    }
    const result = await fetch(`${API_URL}/media/${path}/${id}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body } : {}),
    })
    if (!result.ok) {
      const problem: unknown = await result.json().catch(() => null)
      const details = problem && typeof problem === 'object' && 'message' in problem
        ? String(problem.message) : `Upload failed (${result.status})`
      throw new Error(details)
    }
  }

  async function execute(method: 'POST' | 'DELETE') {
    setBusy(true); setError(''); setMessage('')
    try {
      await request(method)
      setFile(null)
      setVersion(v => v + 1)
      setMessage(method === 'POST' ? 'Picture saved' : 'Picture removed')
      onChanged?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }

  return <section className="image-upload" aria-label={`Image for ${name}`}>
    <div className="image-upload__row">
      <EntityImage key={`${kind}-${id}-${version}`} kind={kind} id={id} name={name} size="md" version={version} />
      <div>
        <strong>{kind === 'team' ? 'Club badge' : 'Player portrait'}</strong>
        <div><small>PNG, JPG or WebP · automatically resized · max 512 KB stored</small></div>
      </div>
    </div>
    <input key={version} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
      aria-label={`Choose image for ${name}`} onChange={event => {
        setFile(event.target.files?.[0] ?? null); setError(''); setMessage('')
      }} />
    <div className="image-upload__row">
      <button type="button" disabled={busy || !file} onClick={() => void execute('POST')}>Upload image</button>
      <button type="button" disabled={busy} onClick={() => void execute('DELETE')}>Remove image</button>
    </div>
    {error && <small role="alert" style={{ color: '#b42318' }}>{error}</small>}
    {message && <small role="status" style={{ color: '#16794a' }}>{message}</small>}
  </section>
}
