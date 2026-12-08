import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

export default function EscanerQR({ onDetectar }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const animacionRef = useRef(null)
  const [error, setError] = useState('')

  useEffect(() => {
    iniciarCamara()
    return () => detenerCamara()
  }, [])

  async function iniciarCamara() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      animacionRef.current = requestAnimationFrame(escanearCuadro)
    } catch (err) {
      setError('No se pudo acceder a la cámara. Revisa los permisos del navegador.')
    }
  }

  function detenerCamara() {
    if (animacionRef.current) cancelAnimationFrame(animacionRef.current)
    if (streamRef.current) streamRef.current.getTracks().forEach((track) => track.stop())
  }

  function escanearCuadro() {
    const video = videoRef.current
    const canvas = canvasRef.current

    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const contexto = canvas.getContext('2d')
      contexto.drawImage(video, 0, 0, canvas.width, canvas.height)
      const imagen = contexto.getImageData(0, 0, canvas.width, canvas.height)
      const resultado = jsQR(imagen.data, imagen.width, imagen.height)

      if (resultado?.data) {
        detenerCamara()
        onDetectar(resultado.data)
        return
      }
    }

    animacionRef.current = requestAnimationFrame(escanearCuadro)
  }

  if (error) return <p className="error">{error}</p>

  return (
    <div className="escaner-qr">
      <video ref={videoRef} className="escaner-video" playsInline muted />
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <div className="escaner-marco" />
      <p className="nota-gps texto-centrado">Apunta la cámara al código QR</p>
    </div>
  )
}
