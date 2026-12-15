import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from 'react';
import { CircleAlert } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  busyLabel?: string;
  tone?: 'default' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

/** Accessible native <dialog> confirmation used for destructive account deletion. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  busy = false,
  busyLabel = 'Working…',
  tone = 'default',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (event: Event) => {
      event.preventDefault();
      if (!busy) onCancel();
    };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [busy, onCancel]);

  function handleBackdropClick(event: ReactMouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current && !busy) onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
      onClick={handleBackdropClick}
      className="m-auto w-[calc(100%-2.25rem)] max-w-[400px] rounded-[28px] border border-gold/55 bg-cream p-0 text-navy shadow-[0_30px_70px_-24px_rgba(58,86,102,0.65)] backdrop:bg-navy/45 backdrop:backdrop-blur-[2px]"
    >
      {open && (
        <div className="p-6">
          {tone === 'danger' && (
            <div className="mb-4 flex size-11 items-center justify-center rounded-full border border-burnt/45 bg-burnt/[0.07] text-burnt">
              <CircleAlert aria-hidden="true" className="size-5" strokeWidth={2.1} />
            </div>
          )}
          <h2
            id="confirm-dialog-title"
            className="font-display text-[25px] font-semibold leading-tight text-navy"
          >
            {title}
          </h2>
          <p
            id="confirm-dialog-description"
            className="mt-2.5 text-[14px] leading-relaxed text-navy/85"
          >
            {description}
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              autoFocus
              className="btn-outline w-full"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={
                tone === 'danger'
                  ? 'inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full border border-burnt bg-burnt px-6 text-[19px] font-black text-cream transition-[transform,filter] duration-150 hover:brightness-[0.96] active:scale-[0.985] disabled:opacity-60 disabled:active:scale-100'
                  : 'btn-primary w-full'
              }
            >
              {busy ? busyLabel : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
