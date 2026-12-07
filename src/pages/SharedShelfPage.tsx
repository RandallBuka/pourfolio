import { useEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { NavBar } from '../components/NavBar'
import { useApp } from '../context/AppContext'
import { useCatalogReady } from '../data/catalogStore'
import { decodeSharedShelf, resolveSharedShelfItems } from '../lib/shelfShare'

export function SharedShelfPage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const preview = Boolean((location.state as { preview?: boolean } | null)?.preview)
  const { ingredientMap, importSharedShelf } = useApp()
  const catalogReady = useCatalogReady()
  const imported = useRef(false)

  const data = useMemo(() => {
    if (!token) return null
    return decodeSharedShelf(token)
  }, [token, catalogReady])

  const items = useMemo(() => {
    if (!data) return []
    if ((data.v === 2 || data.v === 3) && !catalogReady) return data.items
    return resolveSharedShelfItems(data, ingredientMap)
  }, [catalogReady, data, ingredientMap])

  const waitingOnCatalog = (data?.v === 2 || data?.v === 3) && !catalogReady

  useEffect(() => {
    if (preview || !token || !data || waitingOnCatalog || imported.current) return
    imported.current = true
    importSharedShelf(data, token)
    navigate('/', { replace: true })
  }, [data, importSharedShelf, navigate, preview, token, waitingOnCatalog])

  if (!data) {
    return (
      <div className="page">
        <NavBar title="Shared Shelf" onBack={() => navigate('/')} />
        <div className="empty-state">
          <h3>Invalid or expired link</h3>
          <p>This shelf share link could not be read.</p>
        </div>
      </div>
    )
  }

  if (!preview) {
    return (
      <div className="page">
        <NavBar title="Shared Shelf" onBack={() => navigate('/')} />
        <div className="empty-state">
          <h3>Adding {data.name}</h3>
          <p>This shelf will be a new bar on this phone. The original bar is not changed.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <NavBar title="Shared Shelf" onBack={() => navigate('/more/advanced')} />

      <div className="shared-shelf-hero">
        <h2>{data.name}</h2>
        <p className="text-muted">{items.length} bottles · preview</p>
        <p className="modal-hint">
          On another phone, this link adds a copy as a new bar. Your bar stays as it is.
        </p>
      </div>

      <div className="section-header">On the shelf</div>
      <div className="list-container">
        {items.map((item, idx) => (
          <div key={`${item.name}-${idx}`} className="list-item">
            <div className="item-info">
              <div className="item-name">{item.name}</div>
              <div className="item-subtitle">{item.company ?? item.genericName}</div>
              <div className="item-meta">{item.genericName}{item.category ? ` · ${item.category}` : ''}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="detail-actions">
        <Link to="/" className="btn btn-primary" style={{ textAlign: 'center', textDecoration: 'none' }}>
          Back to my bar
        </Link>
      </div>
    </div>
  )
}
