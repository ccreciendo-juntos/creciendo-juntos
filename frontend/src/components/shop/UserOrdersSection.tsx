import React, { useState } from 'react';
import { RefreshCw, ShoppingBag, Upload, AlertCircle, Check } from 'lucide-react';
import {
  type OrderRecord,
  PAYMENT_STATUS_META,
  PAYMENT_METHOD_LABEL,
  DELIVERY_STATUS_LABEL,
} from './types';
import { request } from '../../services/api';
import { uiDialog } from '../ui/DialogProvider';

interface UserOrdersSectionProps {
  orders: OrderRecord[];
  onRefresh: () => Promise<void> | void;
  onImageUpload: (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (url: string) => void
  ) => void;
}

export const UserOrdersSection: React.FC<UserOrdersSectionProps> = ({
  orders,
  onRefresh,
  onImageUpload,
}) => {
  const [retryingOrder, setRetryingOrder] = useState<OrderRecord | null>(null);
  const [retryVoucher, setRetryVoucher] = useState('');
  const [retryOpCode, setRetryOpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleResubmitYape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retryingOrder) return;
    if (!retryVoucher && !retryOpCode.trim()) {
      uiDialog.alert({ title: 'Falta comprobante', message: 'Adjunta una imagen de comprobante o ingresa el código de operación.', variant: 'warning' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await request('/payments/manual', 'POST', {
        orderId: retryingOrder.id,
        method: 'yape',
        voucherUrl: retryVoucher || undefined,
        operationCode: retryOpCode.trim() || undefined,
      });
      if (res.success) {
        uiDialog.alert({ title: '¡Comprobante Reenviado!', message: 'Comprobante reenviado con éxito. En espera de validación del administrador.', variant: 'success' });
        setRetryingOrder(null);
        setRetryVoucher('');
        setRetryOpCode('');
        await onRefresh();
      } else {
        uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al reenviar comprobante.', variant: 'error' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-xl text-gray-800 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-primary" /> Mis Pedidos y Comprobantes
          </h3>
          <p className="text-xs text-gray-500">
            Revisa el estado de tus compras por Yape, Efectivo o Tarjeta.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary text-xs flex items-center gap-1"
          onClick={() => onRefresh()}
        >
          <RefreshCw className="w-3.5 h-3.5" /> Actualizar
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="glass-panel p-8 text-center text-sm text-gray-400">
          Aún no has realizado pedidos en la plataforma.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orders.map((o) => {
            const meta = PAYMENT_STATUS_META[o.payment_status] || PAYMENT_STATUS_META.pending;
            return (
              <div key={o.id} className="glass-panel p-4 space-y-3 border border-gray-150">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-sm text-gray-900">{o.order_code}</p>
                    <p className="text-[11px] text-gray-400">
                      {new Date(o.created_at).toLocaleString('es-PE', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                    {meta.label}
                  </span>
                </div>

                <p className="text-xs text-gray-700 font-medium">
                  {o.items_summary || `${o.item_count || 1} producto(s)`}
                </p>

                <div className="flex flex-wrap items-center justify-between text-xs border-t border-gray-100 pt-2.5 gap-2">
                  <div className="space-x-2">
                    <span className="font-semibold text-gray-500">
                      Método:{' '}
                      <strong className="text-gray-800">
                        {PAYMENT_METHOD_LABEL[o.payment_method || 'cash'] || 'Efectivo'}
                      </strong>
                    </span>
                    {o.delivery_status !== 'not_apply' && (
                      <span className="text-gray-500">
                        • Entrega: <strong>{DELIVERY_STATUS_LABEL[o.delivery_status]}</strong>
                      </span>
                    )}
                  </div>
                  <span className="font-black text-base text-primary">
                    S/. {Number(o.total || 0).toFixed(2)}
                  </span>
                </div>

                {o.payment_status === 'rejected' && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 space-y-2">
                    <div className="flex items-start gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        <strong>Motivo:</strong> {o.rejection_reason || 'Pago rechazado por el administrador.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary text-[11px] px-2.5 py-1"
                      onClick={() => {
                        setRetryingOrder(o);
                        setRetryVoucher('');
                        setRetryOpCode('');
                      }}
                    >
                      Reenviar comprobante Yape
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {retryingOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-center items-center z-50 p-4">
          <form
            className="glass-panel w-full max-w-md bg-white p-6 rounded-2xl space-y-4"
            onSubmit={handleResubmitYape}
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="font-bold text-gray-800">
                Reenviar Comprobante ({retryingOrder.order_code})
              </h4>
              <button
                type="button"
                className="text-xl cursor-pointer"
                onClick={() => setRetryingOrder(null)}
              >
                ×
              </button>
            </div>
            <input
              type="text"
              placeholder="N° de operación Yape (opcional si subes captura)"
              className="form-control text-xs"
              value={retryOpCode}
              onChange={(e) => setRetryOpCode(e.target.value)}
            />
            <label className="btn btn-secondary text-xs cursor-pointer flex items-center gap-1.5 justify-center">
              <Upload className="w-4 h-4" /> Subir Nueva Captura Yape
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => onImageUpload(e, (url) => setRetryVoucher(url))}
              />
            </label>
            {retryVoucher && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 font-bold">
                <Check className="w-4 h-4" /> Captura cargada
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary w-full text-xs font-bold"
            >
              {submitting ? 'Enviando...' : 'Enviar Comprobante'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
