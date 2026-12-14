import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { useToast } from './components/Toast';

const Ctx = createContext({ canInstall: false, installed: false, isIOS: false, install: () => {} });
export const usePwa = () => useContext(Ctx);

const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const ios = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

export function PwaProvider({ children }) {
  const toast = useToast();
  const prompt = useRef(null);
  const [canInstall, setCan] = useState(false);
  const [installed, setInstalled] = useState(() => standalone());
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); prompt.current = e; setCan(true); };
    const onInstalled = () => { prompt.current = null; setCan(false); setInstalled(true); toast('NEXORA STORE berhasil dipasang', 'success'); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, [toast]);

  // Service worker: hanya di produksi. Versi baru → tawarkan muat ulang (tidak memaksa agar form pembeli tidak hilang).
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) return; reloading = true; location.reload(); });
    const offer = (reg) => toast('Versi baru NEXORA STORE tersedia', 'info', { label: 'Perbarui', run: () => reg.waiting?.postMessage('SKIP_WAITING') });
    navigator.serviceWorker.register('/sw.js').then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(reg); });
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
  }, [toast]);

  const install = async () => {
    if (prompt.current) { prompt.current.prompt(); await prompt.current.userChoice.catch(() => {}); prompt.current = null; setCan(false); }
    else if (ios()) setHelp(true);
  };
  const value = { canInstall: !installed && (canInstall || ios()), installed, isIOS: ios(), install };
  return (
    <Ctx.Provider value={value}>
      {children}
      {help && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/40 sm:items-center" onClick={() => setHelp(false)}>
          <div className="w-full max-w-sm animate-sheetUp rounded-t-3xl bg-white p-5 pb-8 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h3 className="font-bold">Pasang NEXORA STORE di iPhone</h3><button onClick={() => setHelp(false)} aria-label="Tutup"><X size={18} /></button></div>
            <ol className="mt-4 space-y-3 text-sm text-slate-600">
              <li className="flex items-center gap-3"><Share size={18} className="shrink-0 text-primary-600" /> Buka di <b>Safari</b>, ketuk tombol <b>Bagikan</b>.</li>
              <li className="flex items-center gap-3"><SquarePlus size={18} className="shrink-0 text-primary-600" /> Pilih <b>Tambah ke Layar Utama</b>.</li>
              <li className="flex items-center gap-3"><Download size={18} className="shrink-0 text-primary-600" /> Ketuk <b>Tambah</b>. Ikon NEXORA muncul di layar utama.</li>
            </ol>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function InstallButton({ className = '', label = 'Pasang aplikasi' }) {
  const { canInstall, install } = usePwa();
  if (!canInstall) return null;
  return <button onClick={install} className={className}><Download size={14} /> {label}</button>;
}
