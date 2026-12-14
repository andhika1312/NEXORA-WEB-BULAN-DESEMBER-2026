import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

const STYLE = { success: ['bg-emerald-600', CheckCircle2], error: ['bg-rose-600', AlertCircle], info: ['bg-slate-800', Info] };

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const id = useRef(0);
  const remove = (i) => setItems((x) => x.filter((t) => t.id !== i));
  const toast = useCallback((msg, type = 'success', action) => {
    const i = ++id.current;
    setItems((x) => [...x.slice(-3), { id: i, msg, type, action }]);
    if (!action) setTimeout(() => remove(i), type === 'error' ? 6000 : 3200);
  }, []);
  return (
    <Ctx.Provider value={toast}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 p-3 safe-t" aria-live="polite">
        {items.map((t) => {
          const [bg, I] = STYLE[t.type] || STYLE.info;
          return (
            <div key={t.id} className={`pointer-events-auto flex max-w-md animate-toastIn items-center gap-2.5 rounded-xl ${bg} px-4 py-3 text-sm font-medium text-white shadow-lg`}>
              <I size={16} className="shrink-0" /><span className="flex-1">{t.msg}</span>
              {t.action && <button onClick={() => { t.action.run(); remove(t.id); }} className="rounded-md bg-white/20 px-2.5 py-1 text-xs font-bold">{t.action.label}</button>}
              <button onClick={() => remove(t.id)} aria-label="Tutup" className="opacity-70"><X size={14} /></button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
