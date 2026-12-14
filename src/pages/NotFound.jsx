import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <div className="wrap empty">
      <h1>Halaman tidak ditemukan</h1>
      <p>Link yang Anda buka tidak ada atau produknya sudah dihapus.</p>
      <Link className="btn primary" to="/">Kembali ke beranda</Link>
    </div>
  )
}
