import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { API_URL } from './config'
import AdminMatchPage from './AdminMatchPage'

type PermissionState = 'loading' | 'allowed' | 'denied' | 'failed'

export default function AdminMatchGate() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState<PermissionState>('loading')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const token = localStorage.getItem('accessToken')
    if (!token) {
      navigate('/admin/login', { replace: true })
      return
    }
    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      void fetch(API_URL + '/auth/admin-context', {
        headers: { Authorization: 'Bearer ' + token },
        signal: controller.signal,
      }).then(async response => {
        if (!active) return
        if (response.status === 401) {
          localStorage.removeItem('accessToken')
          navigate('/admin/login', { replace: true })
          return
        }
        if (!response.ok) throw new Error('Could not verify match permissions')
        const context = await response.json() as { matchIds: number[] }
        if (active) setState(context.matchIds.includes(Number(id)) ? 'allowed' : 'denied')
      }).catch(e => {
        if (!active || controller.signal.aborted) return
        setError(e instanceof Error ? e.message : 'Permission check failed')
        setState('failed')
      })
    }, 0)
    return () => { active = false; controller.abort(); window.clearTimeout(timeout) }
  }, [id, navigate])

  if (state === 'allowed') return <AdminMatchPage />
  return <main className="main"><section className="matches-section">
    {state === 'loading' ? <h1>Checking permissions...</h1> :
      state === 'denied' ? <>
        <h1>Access denied</h1>
        <p>You do not have permission to administer this match.</p>
      </> : <>
        <h1>Unable to verify permission</h1>
        <p role="alert">{error}</p>
      </>}
    <Link to="/admin/matches">Back to permitted matches</Link>
  </section></main>
}
