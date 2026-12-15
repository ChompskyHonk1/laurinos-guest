import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CircleAlert, Check } from 'lucide-react';

type ToastTone = 'default' | 'alert';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TOAST_DURATION_MS = 2600;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = 'default') => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setToast({ id: Date.now(), message, tone });
    timerRef.current = window.setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-[calc(148px+env(safe-area-inset-bottom))] z-[70] mx-auto flex w-full max-w-[480px] justify-center px-5"
        aria-live="polite"
        aria-atomic="true"
      >
        {toast && (
          <div
            key={toast.id}
            role="status"
            className={[
              'toast-enter flex max-w-full items-center gap-2.5 rounded-full px-4 py-3 text-sm font-bold shadow-[0_16px_36px_-18px_rgba(23,49,63,0.7)]',
              toast.tone === 'alert'
                ? 'border border-coral/40 bg-peach text-ink'
                : 'border border-teal/30 bg-gradient-to-r from-navy to-teal text-cream',
            ].join(' ')}
          >
            {toast.tone === 'alert' ? (
              <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-coral" strokeWidth={2.2} />
            ) : (
              <Check aria-hidden="true" className="size-4 shrink-0 text-sunshine" strokeWidth={2.5} />
            )}
            <span className="leading-snug">{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
