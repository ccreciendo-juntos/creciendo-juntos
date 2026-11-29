export interface CartItem {
  id: string;
  productId: string;
  title: string;
  type: 'book_digital' | 'book_physical' | 'course';
  price: number;
  quantity: number;
  cover_url: string;
}

export interface OrderRecord {
  id: string;
  order_code: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  user_phone?: string;
  subtotal: number;
  discount: number;
  total: number;
  payment_status: 'pending' | 'validating' | 'paid' | 'rejected';
  delivery_status: 'not_apply' | 'pending' | 'prepared' | 'shipped' | 'delivered';
  notes?: string;
  created_at: string;
  updated_at: string;
  item_count?: number;
  items_summary?: string;
  payment_id?: string;
  payment_method?: 'yape' | 'cash' | 'transfer' | 'card';
  payment_record_status?: string;
  voucher_url?: string;
  transaction_id?: string;
  rejection_reason?: string;
  reviewed_at?: string;
}

export const PAYMENT_STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  paid: {
    label: 'PAGADO',
    badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
  },
  validating: {
    label: 'EN VALIDACIÓN',
    badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200',
  },
  pending: {
    label: 'PENDIENTE',
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
  rejected: {
    label: 'RECHAZADO',
    badgeClass: 'bg-rose-100 text-rose-800 border border-rose-200',
  },
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  yape: 'Yape',
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
};

export const DELIVERY_STATUS_LABEL: Record<string, string> = {
  not_apply: 'Digital / No aplica',
  pending: 'Por preparar',
  prepared: 'Preparado',
  shipped: 'Enviado',
  delivered: 'Entregado',
};
