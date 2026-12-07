import { useEffect, useState } from 'react'
import { shareUrlFitsQr } from '../lib/shelfShare'

const TOO_LARGE = 'This shelf is too large for a QR code. Copy the link instead.'

interface ShareQrProps {
  url: string
  alt?: string
}

export function ShareQr({ url, alt = 'QR code for this shelf' }: ShareQrProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setSrc(null)
    setError(null)
    if (!url) return

    if (!shareUrlFitsQr(url)) {
      setError(TOO_LARGE)
      return
    }

    void (async () => {
      try {
        const mod = await import('qrcode')
        const QRCode = (mod.default ?? mod)
        const dataUrl = await QRCode.toDataURL(url, {
          errorCorrectionLevel: 'L',
          margin: 1,
          width: 240,
        })
        if (!cancelled) setSrc(dataUrl)
      } catch {
        if (!cancelled) setError(TOO_LARGE)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [url])

  if (error) {
    return <p className="shared-shelf-qr-fallback" role="status">{error}</p>
  }
  if (!src) {
    return <p className="modal-hint">Making QR code…</p>
  }
  return <img src={src} alt={alt} className="shared-shelf-qr" />
}
