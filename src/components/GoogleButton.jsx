import { useEffect, useRef } from 'react'

// "Sign in with Google" using Google Identity Services. Renders nothing if no client ID is configured.
let loading
function loadGis() {
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = resolve
    s.onerror = () => reject(new Error('Could not load Google sign-in.'))
    document.head.appendChild(s)
  })
  return loading
}

export default function GoogleButton({ clientId, onCredential, onError, text = 'signin_with' }) {
  const box = useRef(null)
  const cb = useRef(onCredential)
  const err = useRef(onError)
  useEffect(() => {
    cb.current = onCredential
    err.current = onError
  })

  useEffect(() => {
    if (!clientId) return
    let cancelled = false
    loadGis()
      .then(() => {
        if (cancelled || !box.current) return
        window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => cb.current(r.credential) })
        window.google.accounts.id.renderButton(box.current, { theme: 'outline', size: 'large', text, width: 320 })
      })
      .catch((e) => err.current?.(e.message))
    return () => {
      cancelled = true
    }
  }, [clientId, text])

  if (!clientId) return null
  return (
    <>
      <div className="or">
        <span>or</span>
      </div>
      <div ref={box} className="gbtn" />
    </>
  )
}
