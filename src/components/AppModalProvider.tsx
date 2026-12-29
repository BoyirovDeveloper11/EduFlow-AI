import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useLocale } from '../i18n';

export interface ConfirmModalOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'warning' | 'info';
}

type ConfirmFunction = (options: ConfirmModalOptions | string) => Promise<boolean>;
let activeModalRequest: ConfirmFunction | null = null;

export function confirmModal(options: ConfirmModalOptions | string): Promise<boolean> {
  return activeModalRequest ? activeModalRequest(options) : Promise.resolve(false);
}

export const AppModalProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { t } = useLocale();
  const [dialog, setDialog] = useState<ConfirmModalOptions | null>(null);
  const resolver = useRef<((result: boolean) => void) | null>(null);
  const confirm = useCallback<ConfirmFunction>((options) => new Promise((resolve) => {
    if (resolver.current) resolver.current(false);
    resolver.current = resolve;
    setDialog(typeof options === 'string' ? { message: options } : options);
  }), []);

  useEffect(() => {
    activeModalRequest = confirm;
    return () => { if (activeModalRequest === confirm) activeModalRequest = null; };
  }, [confirm]);

  const settle = (result: boolean) => {
    resolver.current?.(result);
    resolver.current = null;
    setDialog(null);
  };

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') settle(false); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [dialog]);

  const tone = dialog?.tone ?? 'warning';
  const Icon = tone === 'danger' ? AlertTriangle : tone === 'info' ? Info : CheckCircle2;

  return (
    <>
      {children}
      {dialog && (
        <div className="eduflow-modal-backdrop fixed inset-0 z-[200] flex items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) settle(false); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="eduflow-confirm-title" aria-describedby="eduflow-confirm-message" className="eduflow-modal-panel w-full max-w-md overflow-hidden rounded-2xl border shadow-2xl">
            <div className="flex items-start gap-3 p-5 sm:p-6">
              <div className={`eduflow-modal-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone === 'danger' ? 'is-danger' : tone === 'info' ? 'is-info' : 'is-warning'}`}><Icon className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="eduflow-confirm-title" className="text-base font-bold">{t(dialog.title ?? 'Tasdiqlash')}</h2>
                  <button type="button" onClick={() => settle(false)} aria-label={t('Yopish')} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"><X className="h-4 w-4" /></button>
                </div>
                <p id="eduflow-confirm-message" className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">{t(dialog.message)}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200/80 p-4 dark:border-white/10">
              <button type="button" onClick={() => settle(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5">{t(dialog.cancelText ?? 'Bekor qilish')}</button>
              <button autoFocus type="button" onClick={() => settle(true)} className={`rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition ${tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#1E3A8A] hover:bg-[#172E6E]'}`}>{t(dialog.confirmText ?? 'Tasdiqlash')}</button>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
