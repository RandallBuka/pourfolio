import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { NavBar } from '../components/NavBar'
import { ShareQr } from '../components/ShareQr'
import { useApp } from '../context/AppContext'
import { useCatalogReady } from '../data/catalogStore'
import { decodeSharedShelf, resolveSharedShelfItems } from '../lib/shelfShare'

export function SharedShelfPage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { ingredientMap } = useApp()
  const catalogReady = useCatalogReady()

  const data = useMemo(() => {
    if (!token) return null
    return decodeSharedShelf(token)
  }, [token, catalogReady])

  const items = useMemo(() => {
    if (!data) return []
    if ((data.v === 2 || data.v === 3) && !catalogReady) return data.items
    return resolveSharedShelfItems(data, ingredientMap)
  }, [catalogReady, data, ingredientMap])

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

  const shareUrl = window.location.href
  const waitingOnCatalog = (data.v === 2 || data.v === 3) && !catalogReady
  const bottleCount = waitingOnCatalog
    ? (data.ids?.length ?? 0) + data.items.length
    : items.length

  return (
    <div className="page">
      <NavBar title="Shared Shelf" onBack={() => navigate('/')} />

      <div className="shared-shelf-hero">
        <h2>{data.name}</h2>
        <p className="text-muted">{bottleCount} bottles · read-only view</p>
        <ShareQr url={shareUrl} />
        <p className="modal-hint">Scan to open this shelf on another phone, or copy the link</p>
      </div>

      <div className="section-header">On the shelf</div>
      {waitingOnCatalog ? (
        <p className="modal-hint" style={{ padding: '12px 16px' }}>Loading catalog…</p>
      ) : (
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
      )}

      <div className="detail-actions">
        <Link to="/" className="btn btn-primary" style={{ textAlign: 'center', textDecoration: 'none' }}>
          Open Pourfolio
        </Link>
      </div>
    </div>
  )
}
