import React, { useState } from 'react';
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  Smartphone,
  Banknote,
  Building2,
  Upload,
  Check,
  Copy,
  AlertCircle,
} from 'lucide-react';
import type { CartItem } from './types';
import type { LandingConfig } from '../admin/landingConfig';

interface CartCheckoutViewProps {
  mode: 'cart' | 'checkout';
  cart: CartItem[];
  checkoutNotes: string;
  isAuthenticated: boolean;
  paymentConfig: Pick<
    LandingConfig,
    | 'yapeNumber'
    | 'yapeHolder'
    | 'yapeQrUrl'
    | 'bankName'
    | 'bankAccount'
    | 'bankCci'
    | 'bankHolder'
    | 'cashInstructions'
  >;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onNotesChange: (notes: string) => void;
  onNavigate: (view: 'catalog' | 'cart' | 'checkout') => void;
  onRequireAuth: () => void;
  onImageUpload: (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (url: string) => void
  ) => void;
  onSubmitOrder: (payload: {
    paymentMethod: 'yape' | 'cash' | 'transfer';
    voucherUrl?: string;
    operationCode?: string;
    extraNotes?: string;
  }) => Promise<void>;
}

const ITEM_TYPE_BADGE: Record<CartItem['type'], string> = {
  book_digital: 'Libro Digital',
  book_physical: 'Libro Físico',
  course: 'Curso / Capacitación',
};

export const CartCheckoutView: React.FC<CartCheckoutViewProps> = ({
  mode,
  cart,
  checkoutNotes,
  isAuthenticated,
  paymentConfig,
  onUpdateQuantity,
  onRemoveItem,
  onNotesChange,
  onNavigate,
  onRequireAuth,
  onImageUpload,
  onSubmitOrder,
}) => {
  const [selectedMethod, setSelectedMethod] = useState<'yape' | 'cash' | 'transfer'>('yape');
  const [yapeVoucher, setYapeVoucher] = useState('');
  const [yapeOpCode, setYapeOpCode] = useState('');
  const [transferVoucher, setTransferVoucher] = useState('');
  const [transferOpCode, setTransferOpCode] = useState('');
  const [cashPhone, setCashPhone] = useState('');
  const [cashAddress, setCashAddress] = useState('');
  const [cashChangeFor, setCashChangeFor] = useState('');
  const [copiedYape, setCopiedYape] = useState(false);
  const [copiedBcp, setCopiedBcp] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const hasPhysical = cart.some((item) => item.type === 'book_physical');

  const yapeNumberClean = (paymentConfig.yapeNumber || '987 654 321').trim();
  const yapeQrSrc =
    paymentConfig.yapeQrUrl ||
    `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
      `YAPE ${yapeNumberClean.replace(/\s+/g, '')} ${paymentConfig.yapeHolder || 'CRECIENDO JUNTOS'}`
    )}`;

  const handleCopyYape = () => {
    navigator.clipboard?.writeText(yapeNumberClean.replace(/\s+/g, ''));
    setCopiedYape(true);
    setTimeout(() => setCopiedYape(false), 2000);
  };

  const handleCopyBcp = () => {
    navigator.clipboard?.writeText((paymentConfig.bankAccount || '').trim());
    setCopiedBcp(true);
    setTimeout(() => setCopiedBcp(false), 2000);
  };

  const handleContinueToCheckout = () => {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    onNavigate('checkout');
  };

  const handleConfirmCheckout = async () => {
    setErrorMsg(null);
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (cart.length === 0) {
      setErrorMsg('Tu carrito está vacío.');
      return;
    }

    if (selectedMethod === 'yape' && !yapeVoucher && !yapeOpCode.trim()) {
      setErrorMsg('Adjunta la captura de tu Yape o ingresa el número de operación.');
      return;
    }

    if (selectedMethod === 'transfer' && !transferVoucher && !transferOpCode.trim()) {
      setErrorMsg('Adjunta el voucher de transferencia o ingresa el número de operación bancaria.');
      return;
    }

    if (selectedMethod === 'cash' && !cashPhone.trim()) {
      setErrorMsg('Ingresa un número de teléfono / WhatsApp para coordinar el pago en efectivo.');
      return;
    }

    let extraNotes = '';
    if (selectedMethod === 'cash') {
      const parts = [`Tel: ${cashPhone.trim()}`];
      if (cashAddress.trim()) parts.push(`Entrega/Sede: ${cashAddress.trim()}`);
      if (cashChangeFor.trim()) parts.push(`Paga con: S/. ${cashChangeFor.trim()}`);
      extraNotes = `[EFECTIVO] ${parts.join(' | ')}`;
    } else if (selectedMethod === 'yape' && yapeOpCode.trim()) {
      extraNotes = `[YAPE Op: ${yapeOpCode.trim()}]`;
    } else if (selectedMethod === 'transfer' && transferOpCode.trim()) {
      extraNotes = `[TRANSFERENCIA Op: ${transferOpCode.trim()}]`;
    }

    setIsSubmitting(true);
    try {
      await onSubmitOrder({
        paymentMethod: selectedMethod,
        voucherUrl:
          selectedMethod === 'yape'
            ? yapeVoucher || undefined
            : selectedMethod === 'transfer'
            ? transferVoucher || undefined
            : undefined,
        operationCode:
          selectedMethod === 'yape'
            ? yapeOpCode.trim() || undefined
            : selectedMethod === 'transfer'
            ? transferOpCode.trim() || undefined
            : undefined,
        extraNotes: extraNotes || undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mode === 'cart') {
    return (
      <div className="space-y-8 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-black text-gray-800">Su Carrito de Compras</h2>
            {cart.length > 0 && (
              <p className="text-sm text-gray-500 mt-1">
                {totalItems} {totalItems === 1 ? 'producto' : 'productos'} seleccionados
              </p>
            )}
          </div>
          {cart.length > 0 && (
            <button
              className="btn btn-secondary text-xs flex items-center gap-1.5"
              onClick={() => onNavigate('catalog')}
            >
              <ArrowLeft className="w-4 h-4" /> Seguir Comprando
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className="glass-panel text-center py-16 px-6 space-y-4">
            <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto" />
            <p className="text-gray-500 font-medium">Su carrito está vacío. ¡Explore nuestro catálogo!</p>
            <button className="btn btn-primary mt-2" onClick={() => onNavigate('catalog')}>
              Ir al Catálogo
            </button>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row gap-8">
            <div className="flex-1 space-y-4">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="glass-panel flex flex-col sm:flex-row gap-4 p-4 items-start sm:items-center justify-between"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <img
                      src={
                        item.cover_url ||
                        'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=200&auto=format&fit=crop'
                      }
                      alt={item.title}
                      className="w-16 h-16 object-cover rounded-lg border border-gray-100 shrink-0"
                    />
                    <div className="space-y-1">
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {ITEM_TYPE_BADGE[item.type]}
                      </span>
                      <h4 className="font-bold text-gray-800 text-sm">{item.title}</h4>
                      <span className="text-sm font-bold text-primary">
                        S/. {item.price.toFixed(2)} c/u
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    {item.type === 'book_physical' ? (
                      <div className="flex items-center border border-gray-200 rounded-lg bg-white overflow-hidden">
                        <button
                          type="button"
                          className="p-2 hover:bg-gray-100 text-gray-600 cursor-pointer"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          title="Disminuir cantidad"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-sm font-bold text-gray-800">{item.quantity}</span>
                        <button
                          type="button"
                          className="p-2 hover:bg-gray-100 text-gray-600 cursor-pointer"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          title="Aumentar cantidad"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400 font-semibold px-2">Cant: 1</span>
                    )}

                    <div className="text-right min-w-[78px]">
                      <span className="text-sm font-black text-gray-900">
                        S/. {(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="btn btn-secondary p-2 text-error hover:bg-error-light/30 border-none"
                      onClick={() => onRemoveItem(item.id)}
                      title="Quitar del carrito"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="w-full lg:w-96 glass-panel p-6 h-fit space-y-5">
              <h3 className="font-bold text-xl text-gray-800">Resumen del Pedido</h3>
              <div className="space-y-2 text-sm border-b border-gray-100 pb-4">
                <div className="flex justify-between text-gray-500">
                  <span>Productos ({totalItems}):</span>
                  <span>S/. {totalAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="font-bold text-gray-800">Total a Pagar:</span>
                  <span className="text-2xl font-black text-primary">
                    S/. {totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-600">
                  Notas del pedido {hasPhysical ? '(dirección de envío / referencia)' : '(opcional)'}
                </label>
                <textarea
                  placeholder={
                    hasPhysical
                      ? 'Ej. Enviar a Jr. Lima 450, Huancayo. Referencia...'
                      : 'Notas adicionales para tu pedido...'
                  }
                  className="form-control h-20 text-xs"
                  value={checkoutNotes}
                  onChange={(e) => onNotesChange(e.target.value)}
                />
              </div>

              {!isAuthenticated && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>Inicia sesión para completar tu compra y hacer seguimiento a tu pedido.</span>
                </div>
              )}

              <button
                type="button"
                className="btn btn-primary w-full py-3 font-bold"
                onClick={handleContinueToCheckout}
              >
                {isAuthenticated ? 'Continuar al Checkout' : 'Iniciar Sesión y Continuar'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // CHECKOUT VIEW
  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-black text-gray-800">Checkout & Método de Pago</h2>
          <p className="text-sm text-gray-500 mt-1">
            Elige pagar con Yape, en Efectivo o por Transferencia para completar tu pedido.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary text-xs flex items-center gap-1.5"
          onClick={() => onNavigate('cart')}
        >
          <ArrowLeft className="w-4 h-4" /> Volver al Carrito
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="glass-panel p-12 text-center space-y-4">
          <p className="text-gray-500">No hay productos en tu carrito para procesar.</p>
          <button className="btn btn-primary" onClick={() => onNavigate('catalog')}>
            Ir al Catálogo
          </button>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-8">
          <div className="flex-1 space-y-6">
            {/* Selector de método de pago */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedMethod('yape');
                  setErrorMsg(null);
                }}
                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${
                  selectedMethod === 'yape'
                    ? 'border-[#742284] bg-[#742284]/5 shadow-sm'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#742284] text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-gray-900">Yape</p>
                  <p className="text-[11px] text-gray-500">QR o Celular</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedMethod('cash');
                  setErrorMsg(null);
                }}
                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${
                  selectedMethod === 'cash'
                    ? 'border-emerald-600 bg-emerald-50/70 shadow-sm'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-gray-900">Efectivo</p>
                  <p className="text-[11px] text-gray-500">Contraentrega / Sede</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedMethod('transfer');
                  setErrorMsg(null);
                }}
                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center gap-3 ${
                  selectedMethod === 'transfer'
                    ? 'border-blue-600 bg-blue-50/70 shadow-sm'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-gray-900">Transferencia</p>
                  <p className="text-[11px] text-gray-500">BCP / Interbancario</p>
                </div>
              </button>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* YAPE PANEL */}
            {selectedMethod === 'yape' && (
              <div className="glass-panel p-6 space-y-5 bg-white rounded-2xl border border-purple-100">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#742284] text-white uppercase tracking-wider mb-1">
                      Pago con Yape
                    </span>
                    <h4 className="font-bold text-lg text-gray-800">
                      Yapea S/. {totalAmount.toFixed(2)} y adjunta tu comprobante
                    </h4>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-5 items-center bg-purple-50/50 p-4 rounded-xl border border-purple-100">
                  <div className="bg-white p-2.5 rounded-xl border border-purple-100 shadow-2xs shrink-0 text-center">
                    <img
                      src={yapeQrSrc}
                      alt="Código QR Yape"
                      className="w-32 h-32 object-contain mx-auto"
                    />
                    <span className="text-[10px] font-bold text-[#742284] mt-1 block">
                      Escanea con tu app Yape
                    </span>
                  </div>

                  <div className="flex-1 space-y-2 text-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-gray-900 text-base">YAPE: {yapeNumberClean}</span>
                      <button
                        type="button"
                        onClick={handleCopyYape}
                        className="text-xs px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-[#742284] font-bold hover:bg-purple-50 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedYape ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedYape ? 'Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <p className="text-xs text-gray-600">
                      <strong>Titular:</strong> {paymentConfig.yapeHolder || 'Colección Creciendo Juntos S.A.C.'}
                    </p>
                    <p className="text-xs text-gray-600">
                      <strong>{paymentConfig.bankName || 'BCP Soles'}:</strong> {paymentConfig.bankAccount || '191-1234567-0-89'}
                    </p>
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      El administrador verificará tu comprobante Yape y aprobará tu pedido para habilitar tus cursos o coordinar el envío.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      N° de Operación Yape (opcional si subes foto)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. 0849201"
                      className="form-control text-sm"
                      value={yapeOpCode}
                      onChange={(e) => setYapeOpCode(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      Captura del Comprobante (JPG / PNG)
                    </label>
                    <label className="btn btn-secondary text-xs cursor-pointer flex items-center gap-1.5 w-full justify-center py-2.5">
                      <Upload className="w-4 h-4" />
                      {yapeVoucher ? 'Cambiar Comprobante' : 'Subir Comprobante Yape'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => onImageUpload(e, (url) => setYapeVoucher(url))}
                      />
                    </label>
                  </div>
                </div>

                {yapeVoucher && (
                  <div className="flex items-center justify-between gap-4 border p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <img
                        src={yapeVoucher}
                        alt="Comprobante Yape"
                        className="h-20 w-20 object-cover rounded-lg border"
                      />
                      <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                        <Check className="w-4 h-4" /> Comprobante cargado y listo
                      </span>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-rose-600 font-bold hover:underline cursor-pointer"
                      onClick={() => setYapeVoucher('')}
                    >
                      Quitar
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isSubmitting}
                  className="btn w-full py-3 font-black text-white bg-[#742284] hover:bg-[#5c1a69] border-none disabled:opacity-60"
                  onClick={handleConfirmCheckout}
                >
                  {isSubmitting ? 'Registrando Pedido Yape...' : 'Confirmar Pedido con Yape'}
                </button>
              </div>
            )}

            {/* CASH PANEL */}
            {selectedMethod === 'cash' && (
              <div className="glass-panel p-6 space-y-5 bg-white rounded-2xl border border-emerald-100">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-600 text-white uppercase tracking-wider mb-1">
                    Pago en Efectivo
                  </span>
                  <h4 className="font-bold text-lg text-gray-800">
                    Paga S/. {totalAmount.toFixed(2)} en efectivo al recibir o en oficina
                  </h4>
                  <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                    {paymentConfig.cashInstructions ||
                      'Tu pedido quedará registrado como En Validación hasta que el administrador confirme la recepción del pago en efectivo.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      Teléfono / WhatsApp de Contacto *
                    </label>
                    <input
                      type="tel"
                      placeholder="Ej. 987 654 321"
                      className="form-control text-sm"
                      value={cashPhone}
                      onChange={(e) => setCashPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      ¿Con cuánto pagas? (opcional, para vuelto)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Billete de S/. 100 o monto exacto"
                      className="form-control text-sm"
                      value={cashChangeFor}
                      onChange={(e) => setCashChangeFor(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700">
                    Dirección de Entrega o Punto de Pago (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Recojo en oficina central / Av. Real 320..."
                    className="form-control text-sm"
                    value={cashAddress}
                    onChange={(e) => setCashAddress(e.target.value)}
                  />
                </div>

                <button
                  type="button"
                  disabled={isSubmitting}
                  className="btn w-full py-3 font-black text-white bg-emerald-600 hover:bg-emerald-700 border-none disabled:opacity-60"
                  onClick={handleConfirmCheckout}
                >
                  {isSubmitting ? 'Registrando Pedido...' : 'Confirmar Pedido en Efectivo'}
                </button>
              </div>
            )}

            {/* BANK TRANSFER PANEL */}
            {selectedMethod === 'transfer' && (
              <div className="glass-panel p-6 space-y-5 bg-white rounded-2xl border border-blue-100">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-600 text-white uppercase tracking-wider mb-1">
                    Transferencia Bancaria
                  </span>
                  <h4 className="font-bold text-lg text-gray-800">
                    Transfiere S/. {totalAmount.toFixed(2)} y adjunta tu constancia
                  </h4>
                </div>

                <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-black text-sm text-gray-900">
                      {paymentConfig.bankName || 'BCP Soles'}: {paymentConfig.bankAccount || '191-1234567-0-89'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyBcp}
                      className="text-xs px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-700 font-bold hover:bg-blue-50 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedBcp ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedBcp ? 'Copiado' : 'Copiar Cuenta'}
                    </button>
                  </div>
                  {paymentConfig.bankCci && (
                    <p className="text-gray-600">
                      <strong>CCI Interbancario:</strong> {paymentConfig.bankCci}
                    </p>
                  )}
                  <p className="text-gray-600">
                    <strong>Titular:</strong> {paymentConfig.bankHolder || 'Colección Creciendo Juntos S.A.C.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      N° de Operación Bancaria (opcional si subes foto)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. 48291045"
                      className="form-control text-sm"
                      value={transferOpCode}
                      onChange={(e) => setTransferOpCode(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-700">
                      Voucher de Transferencia (JPG / PNG)
                    </label>
                    <label className="btn btn-secondary text-xs cursor-pointer flex items-center gap-1.5 w-full justify-center py-2.5">
                      <Upload className="w-4 h-4" />
                      {transferVoucher ? 'Cambiar Voucher' : 'Subir Voucher'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => onImageUpload(e, (url) => setTransferVoucher(url))}
                      />
                    </label>
                  </div>
                </div>

                {transferVoucher && (
                  <div className="flex items-center justify-between gap-4 border p-3 bg-gray-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <img
                        src={transferVoucher}
                        alt="Voucher Transferencia"
                        className="h-20 w-20 object-cover rounded-lg border"
                      />
                      <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                        <Check className="w-4 h-4" /> Voucher cargado y listo
                      </span>
                    </div>
                    <button
                      type="button"
                      className="text-xs text-rose-600 font-bold hover:underline cursor-pointer"
                      onClick={() => setTransferVoucher('')}
                    >
                      Quitar
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isSubmitting}
                  className="btn w-full py-3 font-black text-white bg-blue-600 hover:bg-blue-700 border-none disabled:opacity-60"
                  onClick={handleConfirmCheckout}
                >
                  {isSubmitting ? 'Registrando Transferencia...' : 'Confirmar Pago por Transferencia'}
                </button>
              </div>
            )}
          </div>

          {/* RIGHT SUMMARY */}
          <div className="w-full lg:w-96 glass-panel p-6 h-fit space-y-4">
            <h3 className="font-bold text-xl text-gray-800">Detalle de Compra</h3>
            <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold text-gray-800">{item.title}</p>
                    <p className="text-gray-400">Cant: {item.quantity}</p>
                  </div>
                  <span className="font-bold text-gray-800 shrink-0">
                    S/. {(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-gray-100 pt-3 flex justify-between items-center text-xl font-black text-primary">
              <span>Total:</span>
              <span>S/. {totalAmount.toFixed(2)}</span>
            </div>

            {checkoutNotes && (
              <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-600 border border-gray-100">
                <strong className="block text-gray-700 mb-0.5">Notas:</strong>
                {checkoutNotes}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
