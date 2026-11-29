import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';

export type DialogVariant = 'success' | 'error' | 'warning' | 'info';

export interface AlertOptions {
  title?: string;
  message: string;
  variant?: DialogVariant;
  confirmLabel?: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface DialogContextValue {
  showAlert: (opts: AlertOptions | string, variant?: DialogVariant) => Promise<void>;
  showConfirm: (opts: ConfirmOptions | string) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

const DEFAULT_TITLES: Record<DialogVariant, string> = {
  success: '¡Operación Exitosa!',
  error: 'Ocurrió un problema',
  warning: 'Atención',
  info: 'Información',
};

const VARIANT_STYLES: Record<
  DialogVariant,
  { iconBg: string; iconColor: string; btnClass: string; Icon: React.FC<{ className?: string }> }
> = {
  success: {
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-600',
    btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    Icon: CheckCircle2,
  },
  error: {
    iconBg: 'bg-rose-100',
    iconColor: 'text-rose-600',
    btnClass: 'bg-rose-600 hover:bg-rose-700 text-white',
    Icon: AlertCircle,
  },
  warning: {
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-600',
    btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
    Icon: AlertTriangle,
  },
  info: {
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
    btnClass: 'bg-[#E11D48] hover:bg-[#BE123C] text-white',
    Icon: Info,
  },
};

// Imperative bridge so non-context helpers can trigger styled dialogs cleanly
export const uiDialog = {
  alert: (_opts: AlertOptions | string, _variant?: DialogVariant): Promise<void> => Promise.resolve(),
  confirm: (_opts: ConfirmOptions | string): Promise<boolean> => Promise.resolve(false),
};

export const DialogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alertState, setAlertState] = useState<{
    title: string;
    message: string;
    variant: DialogVariant;
    confirmLabel: string;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    danger: boolean;
  } | null>(null);

  const alertResolveRef = useRef<(() => void) | null>(null);
  const confirmResolveRef = useRef<((val: boolean) => void) | null>(null);

  const inferVariant = (msg: string): DialogVariant => {
    const lower = msg.toLowerCase();
    if (lower.includes('error') || lower.includes('inválid') || lower.includes('no se pudo') || lower.includes('superar')) {
      return 'error';
    }
    if (lower.includes('éxito') || lower.includes('exitoso') || lower.includes('aprobado') || lower.includes('registrado') || lower.includes('completada')) {
      return 'success';
    }
    return 'info';
  };

  const showAlert = useCallback(
    (opts: AlertOptions | string, explicitVariant?: DialogVariant): Promise<void> => {
      const normalized: AlertOptions =
        typeof opts === 'string'
          ? { message: opts, variant: explicitVariant || inferVariant(opts) }
          : opts;
      const variant = normalized.variant || inferVariant(normalized.message);
      setAlertState({
        title: normalized.title || DEFAULT_TITLES[variant],
        message: normalized.message,
        variant,
        confirmLabel: normalized.confirmLabel || 'Aceptar',
      });
      return new Promise((resolve) => {
        alertResolveRef.current = resolve;
      });
    },
    []
  );

  const showConfirm = useCallback((opts: ConfirmOptions | string): Promise<boolean> => {
    const normalized: ConfirmOptions =
      typeof opts === 'string' ? { message: opts, danger: true } : opts;
    setConfirmState({
      title: normalized.title || 'Confirmar acción',
      message: normalized.message,
      confirmLabel: normalized.confirmLabel || 'Confirmar',
      cancelLabel: normalized.cancelLabel || 'Cancelar',
      danger: normalized.danger ?? true,
    });
    return new Promise((resolve) => {
      confirmResolveRef.current = resolve;
    });
  }, []);

  uiDialog.alert = showAlert;
  uiDialog.confirm = showConfirm;

  const closeAlert = () => {
    setAlertState(null);
    alertResolveRef.current?.();
    alertResolveRef.current = null;
  };

  const closeConfirm = (result: boolean) => {
    setConfirmState(null);
    confirmResolveRef.current?.(result);
    confirmResolveRef.current = null;
  };

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      {/* STYLED ALERT / CONFIRMATION MODAL */}
      {alertState && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-center items-center z-[100] p-4 animate-fade-in"
          onClick={closeAlert}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-5 animate-slide-up relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeAlert}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-4">
              {(() => {
                const style = VARIANT_STYLES[alertState.variant];
                const IconComp = style.Icon;
                return (
                  <div className={`w-12 h-12 rounded-2xl ${style.iconBg} ${style.iconColor} flex items-center justify-center shrink-0`}>
                    <IconComp className="w-6 h-6" />
                  </div>
                );
              })()}
              <div className="space-y-1.5 pr-4">
                <h3 className="font-black text-lg text-slate-900 leading-snug">
                  {alertState.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {alertState.message}
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={closeAlert}
                className={`px-6 py-2.5 rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer ${VARIANT_STYLES[alertState.variant].btnClass}`}
              >
                {alertState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STYLED CONFIRMATION DIALOG (YES / CANCEL) */}
      {confirmState && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-center items-center z-[100] p-4 animate-fade-in"
          onClick={() => closeConfirm(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 p-6 space-y-5 animate-slide-up relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => closeConfirm(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                  confirmState.danger ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
                }`}
              >
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5 pr-4">
                <h3 className="font-black text-lg text-slate-900 leading-snug">
                  {confirmState.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                {confirmState.cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => closeConfirm(true)}
                className={`px-5 py-2.5 rounded-xl text-xs font-black text-white shadow-sm transition-colors cursor-pointer ${
                  confirmState.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#E11D48] hover:bg-[#BE123C]'
                }`}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
};

export const useDialog = (): DialogContextValue => {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    return { showAlert: uiDialog.alert, showConfirm: uiDialog.confirm };
  }
  return ctx;
};
