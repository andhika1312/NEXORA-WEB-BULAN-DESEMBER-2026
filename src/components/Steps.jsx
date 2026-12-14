import { Check } from 'lucide-react';
export default function Steps({ steps, current }) {
  return (
    <div className="flex items-center gap-3 overflow-x-auto rounded-2xl bg-white p-4">
      {steps.map((s, i) => (
        <div key={s} className="flex flex-1 items-center gap-2 whitespace-nowrap text-[11px] font-semibold">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] ${i < current ? 'bg-primary-600 text-white' : i === current ? 'bg-primary-600 text-white ring-4 ring-primary-100' : 'bg-primary-50 text-slate-400'}`}>
            {i < current ? <Check size={11} /> : i + 1}
          </span>
          <span className={i <= current ? 'text-ink' : 'text-slate-400'}>{s}</span>
          {i < steps.length - 1 && <span className="ml-1 h-px flex-1 bg-slate-200" />}
        </div>
      ))}
    </div>
  );
}
export const REG_STEPS = ['Data pembeli', 'Pembayaran', 'Invoice'];
export const FILE_STEPS = ['Data diri', 'Pembayaran', 'Unduh file'];
