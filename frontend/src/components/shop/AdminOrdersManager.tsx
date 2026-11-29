import React, { useState, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Eye,
  Smartphone,
  Banknote,
  CreditCard,
  Package,
  Clock,
} from 'lucide-react';
import {
  type OrderRecord,
  PAYMENT_STATUS_META,
  PAYMENT_METHOD_LABEL,
  DELIVERY_STATUS_LABEL,
} from './types';
import { request } from '../../services/api';

interface AdminOrdersManagerProps {
  orders: OrderRecord[];
  onRefresh: () => Promise<void> | void;
  onMetricsRefresh: () => Promise<void> | void;
}

const REJECTION_PRESETS = [
  'Comprobante ilegible o incompleto',
  'Monto transferido no coincide',
  'Código de operación ya utilizado',
  'Pago en efectivo no confirmado',
];

export const AdminOrdersManager: React.FC<AdminOrdersManagerProps> = ({
  orders,
  onRefresh,
  onMetricsRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);

  const [reviewOrder, setReviewOrder] = useState<OrderRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const stats = useMemo(() => {
    const validating = orders.filter((o) => o.payment_status === 'validating' || o.payment_status === 'pending').length;
    const paidOrders = orders.filter((o) => o.payment_status === 'paid');
    const totalRevenue = paidOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const rejected = orders.filter((o) => o.payment_status === 'rejected').length;
    return {
      total: orders.length,
      validating,
      paidCount: paidOrders.length,
      totalRevenue,
      rejected,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.payment_status !== statusFilter) return false;
      if (methodFilter !== 'all' && (o.payment_method || 'cash') !== methodFilter) return false;
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        (o.user_name || '').toLowerCase().includes(q) ||
        (o.user_email || '').toLowerCase().includes(q) ||
        (o.items_summary || '').toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter, methodFilter]);

  const handleRefreshClick = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleApprove = async (order: OrderRecord) => {
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await request('/admin/payments/approve', 'PUT', {
        paymentId: order.payment_id || undefined,
        orderId: order.id,
      });
      if (res.success) {
        setFeedback({ type: 'ok', text: `Pedido ${order.order_code} aprobado y recursos habilitados.` });
        setReviewOrder(null);
        await onRefresh();
        await onMetricsRefresh();
      } else {
        setFeedback({ type: 'err', text: res.error?.message || 'No se pudo aprobar el pago.' });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrder) return;
    if (!rejectionReason.trim()) {
      setFeedback({ type: 'err', text: 'Debe ingresar un motivo de rechazo.' });
      return;
    }
    setActionLoading(true);
    setFeedback(null);
    try {
      const res = await request('/admin/payments/reject', 'PUT', {
        paymentId: reviewOrder.payment_id || undefined,
        orderId: reviewOrder.id,
        reason: rejectionReason.trim(),
      });
      if (res.success) {
        setFeedback({ type: 'ok', text: `Pedido ${reviewOrder.order_code} rechazado.` });
        setReviewOrder(null);
        setRejectionReason('');
        await onRefresh();
        await onMetricsRefresh();
      } else {
        setFeedback({ type: 'err', text: res.error?.message || 'Error al rechazar el pago.' });
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeliveryChange = async (orderId: string, delivery_status: string) => {
    const res = await request(`/admin/orders/${orderId}/delivery`, 'PUT', { delivery_status });
    if (res.success) {
      setFeedback({ type: 'ok', text: 'Estado de entrega actualizado.' });
      await onRefresh();
    } else {
      setFeedback({ type: 'err', text: res.error?.message || 'Error actualizando entrega.' });
    }
  };

  const renderMethodBadge = (method?: string) => {
    if (method === 'yape') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-[#742284]">
          <Smartphone className="w-3 h-3" /> Yape
        </span>
      );
    }
    if (method === 'transfer') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
          <CreditCard className="w-3 h-3" /> Transferencia
        </span>
      );
    }
    if (method === 'card') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-800">
          <CreditCard className="w-3 h-3" /> Tarjeta
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
        <Banknote className="w-3 h-3" /> {PAYMENT_METHOD_LABEL[method || 'cash'] || 'Efectivo'}
      </span>
    );
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-xl text-gray-800">Pedidos y Aprobación de Comprobantes</h3>
          <p className="text-xs text-gray-500">
            Gestiona pedidos por Yape, Efectivo y Tarjeta. Aprueba o rechaza pagos y actualiza entregas.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary text-xs flex items-center gap-1.5"
          onClick={handleRefreshClick}
          disabled={refreshing}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-4">
          <p className="text-[11px] font-bold text-gray-400 uppercase">Total Pedidos</p>
          <p className="text-2xl font-black text-gray-800 mt-1">{stats.total}</p>
        </div>
        <div className="glass-panel p-4 border-l-4 border-amber-400">
          <p className="text-[11px] font-bold text-amber-600 uppercase flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" /> Por Validar / Pendientes
          </p>
          <p className="text-2xl font-black text-amber-700 mt-1">{stats.validating}</p>
        </div>
        <div className="glass-panel p-4 border-l-4 border-emerald-500">
          <p className="text-[11px] font-bold text-emerald-600 uppercase">Pagados ({stats.paidCount})</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">
            S/. {stats.totalRevenue.toFixed(2)}
          </p>
        </div>
        <div className="glass-panel p-4 border-l-4 border-rose-400">
          <p className="text-[11px] font-bold text-rose-600 uppercase">Rechazados</p>
          <p className="text-2xl font-black text-rose-700 mt-1">{stats.rejected}</p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" className="font-bold ml-3 cursor-pointer" onClick={() => setFeedback(null)}>
            ×
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="glass-panel p-3 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por código, cliente, correo o producto..."
            className="form-control pl-9 text-xs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="form-control md:w-44 text-xs"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">Todos los estados</option>
          <option value="validating">En validación</option>
          <option value="pending">Pendiente</option>
          <option value="paid">Pagado</option>
          <option value="rejected">Rechazado</option>
        </select>
        <select
          className="form-control md:w-40 text-xs"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value)}
        >
          <option value="all">Todos los métodos</option>
          <option value="yape">Yape</option>
          <option value="cash">Efectivo</option>
          <option value="transfer">Transferencia</option>
        </select>
      </div>

      {/* Table */}
      <div className="glass-panel overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-primary-light border-b border-gray-200 text-xs font-bold text-gray-700 uppercase">
              <th className="p-3.5">Código / Fecha</th>
              <th className="p-3.5">Cliente</th>
              <th className="p-3.5">Productos</th>
              <th className="p-3.5">Método</th>
              <th className="p-3.5">Monto</th>
              <th className="p-3.5">Estado Pago</th>
              <th className="p-3.5">Entrega</th>
              <th className="p-3.5">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-sm text-gray-400">
                  No se encontraron pedidos con los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filteredOrders.map((o) => {
                const statusMeta = PAYMENT_STATUS_META[o.payment_status] || PAYMENT_STATUS_META.pending;
                const canReview = o.payment_status === 'validating' || o.payment_status === 'pending';

                return (
                  <tr key={o.id} className="border-b border-gray-150 text-xs hover:bg-gray-50/70">
                    <td className="p-3.5 align-top">
                      <p className="font-black text-gray-900">{o.order_code}</p>
                      <p className="text-[11px] text-gray-400">
                        {new Date(o.created_at).toLocaleString('es-PE', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </p>
                    </td>
                    <td className="p-3.5 align-top">
                      <p className="font-bold text-gray-800">{o.user_name || 'Usuario'}</p>
                      <p className="text-[11px] text-gray-500">{o.user_email}</p>
                    </td>
                    <td className="p-3.5 align-top max-w-[220px]">
                      <p className="text-gray-700 font-medium line-clamp-2">
                        {o.items_summary || `${o.item_count || 1} ítem(s)`}
                      </p>
                      {o.notes && (
                        <p className="text-[11px] text-gray-400 mt-0.5 line-clamp-1" title={o.notes}>
                          Nota: {o.notes}
                        </p>
                      )}
                    </td>
                    <td className="p-3.5 align-top">
                      {renderMethodBadge(o.payment_method)}
                      {o.transaction_id && (
                        <p className="text-[10px] text-gray-400 mt-1">Ref: {o.transaction_id}</p>
                      )}
                    </td>
                    <td className="p-3.5 align-top font-black text-gray-900">
                      S/. {Number(o.total || 0).toFixed(2)}
                    </td>
                    <td className="p-3.5 align-top">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusMeta.badgeClass}`}>
                        {statusMeta.label}
                      </span>
                      {o.payment_status === 'rejected' && o.rejection_reason && (
                        <p className="text-[10px] text-rose-600 mt-1 max-w-[140px]" title={o.rejection_reason}>
                          {o.rejection_reason}
                        </p>
                      )}
                    </td>
                    <td className="p-3.5 align-top">
                      {o.delivery_status === 'not_apply' ? (
                        <span className="text-[11px] text-gray-400">Digital</span>
                      ) : (
                        <select
                          className="form-control text-[11px] py-1 px-2 min-w-[115px]"
                          value={o.delivery_status}
                          onChange={(e) => handleDeliveryChange(o.id, e.target.value)}
                        >
                          <option value="pending">{DELIVERY_STATUS_LABEL.pending}</option>
                          <option value="prepared">{DELIVERY_STATUS_LABEL.prepared}</option>
                          <option value="shipped">{DELIVERY_STATUS_LABEL.shipped}</option>
                          <option value="delivered">{DELIVERY_STATUS_LABEL.delivered}</option>
                        </select>
                      )}
                    </td>
                    <td className="p-3.5 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          className="btn btn-secondary text-[11px] px-2.5 py-1 flex items-center gap-1"
                          onClick={() => {
                            setReviewOrder(o);
                            setRejectionReason(o.rejection_reason || '');
                          }}
                          title="Ver detalle y comprobante"
                        >
                          <Eye className="w-3.5 h-3.5" /> Ver
                        </button>
                        {canReview && (
                          <>
                            <button
                              type="button"
                              disabled={actionLoading}
                              className="btn bg-emerald-600 hover:bg-emerald-700 text-white border-none text-[11px] px-2.5 py-1 flex items-center gap-1"
                              onClick={() => handleApprove(o)}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Aprobar
                            </button>
                            <button
                              type="button"
                              disabled={actionLoading}
                              className="btn bg-rose-600 hover:bg-rose-700 text-white border-none text-[11px] px-2.5 py-1 flex items-center gap-1"
                              onClick={() => {
                                setReviewOrder(o);
                                setRejectionReason('');
                              }}
                            >
                              <XCircle className="w-3.5 h-3.5" /> Rechazar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ORDER & PAYMENT REVIEW MODAL */}
      {reviewOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form
            className="glass-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up"
            onSubmit={handleReject}
          >
            <div className="flex justify-between items-center pb-2 border-b border-gray-100">
              <div>
                <h3 className="font-extrabold text-lg text-gray-800">
                  Pedido {reviewOrder.order_code}
                </h3>
                <p className="text-xs text-gray-500">
                  {reviewOrder.user_name} ({reviewOrder.user_email})
                </p>
              </div>
              <button
                type="button"
                className="text-2xl font-light hover:text-gray-500 cursor-pointer"
                onClick={() => setReviewOrder(null)}
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-gray-50 p-3.5 rounded-xl border border-gray-100 text-xs">
              <div>
                <span className="text-gray-400 block">Monto Total</span>
                <strong className="text-base text-primary">
                  S/. {Number(reviewOrder.total || 0).toFixed(2)}
                </strong>
              </div>
              <div>
                <span className="text-gray-400 block">Método de Pago</span>
                <div className="mt-0.5">{renderMethodBadge(reviewOrder.payment_method)}</div>
              </div>
              <div className="col-span-2">
                <span className="text-gray-400 block">Productos</span>
                <p className="font-semibold text-gray-800">
                  {reviewOrder.items_summary || `${reviewOrder.item_count || 1} ítem(s)`}
                </p>
              </div>
              {reviewOrder.notes && (
                <div className="col-span-2">
                  <span className="text-gray-400 block">Notas / Envío</span>
                  <p className="text-gray-700">{reviewOrder.notes}</p>
                </div>
              )}
              {reviewOrder.transaction_id && (
                <div className="col-span-2">
                  <span className="text-gray-400 block">Referencia / N° Operación</span>
                  <p className="font-mono font-bold text-gray-800">{reviewOrder.transaction_id}</p>
                </div>
              )}
            </div>

            {reviewOrder.voucher_url ? (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-gray-600 block">Comprobante Adjunto</span>
                <div className="p-3 bg-gray-50 rounded-xl border flex justify-center max-h-64 overflow-hidden">
                  <img
                    src={reviewOrder.voucher_url}
                    alt="Comprobante de pago"
                    className="h-56 object-contain rounded border"
                  />
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                <Package className="w-4 h-4 shrink-0" />
                <span>
                  {reviewOrder.payment_method === 'cash'
                    ? 'Pago en efectivo (sin comprobante digital).'
                    : 'No se adjuntó imagen de comprobante.'}
                </span>
              </div>
            )}

            {(reviewOrder.payment_status === 'validating' ||
              reviewOrder.payment_status === 'pending') && (
              <>
                <div className="space-y-2 pt-1">
                  <label className="form-label text-xs font-bold text-rose-700">
                    Motivo de Rechazo (obligatorio si rechaza)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {REJECTION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setRejectionReason(preset)}
                        className="text-[10px] px-2 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    className="form-control border-rose-300 text-xs"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Escriba el motivo del rechazo..."
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    disabled={actionLoading}
                    className="btn bg-emerald-600 hover:bg-emerald-700 text-white border-none text-xs font-bold py-2.5"
                    onClick={() => handleApprove(reviewOrder)}
                  >
                    {actionLoading ? 'Procesando...' : 'Aprobar Pago'}
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="btn bg-rose-600 hover:bg-rose-700 text-white border-none text-xs font-bold py-2.5"
                  >
                    {actionLoading ? 'Procesando...' : 'Rechazar Pago'}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
};
