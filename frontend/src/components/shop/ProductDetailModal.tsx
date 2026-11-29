import React, { useState } from 'react';
import {
  X,
  BookOpen,
  ShoppingCart,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Truck,
  FileText,
  Plus,
  Minus,
} from 'lucide-react';

export interface BookDetailItem {
  kind: 'book';
  id: string;
  title: string;
  subtitle?: string;
  grade: number;
  description?: string;
  author?: string;
  isbn?: string;
  digital_price: number;
  physical_price: number;
  stock?: number;
  cover_url?: string;
}

export interface CourseDetailItem {
  kind: 'course';
  id: string;
  title: string;
  description?: string;
  price: number;
  duration_hours: number;
  cover_url?: string;
  badge?: string;
  minimum_score?: number;
}

export type DetailModalProduct = BookDetailItem | CourseDetailItem;

interface ProductDetailModalProps {
  product: DetailModalProduct | null;
  onClose: () => void;
  onAddBook: (book: BookDetailItem, format: 'digital' | 'physical', quantity: number, goToCart?: boolean) => void;
  onAddCourse: (course: CourseDetailItem, goToCart?: boolean) => void;
}

const FALLBACK_BOOK_COVER =
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=400&auto=format&fit=crop';
const FALLBACK_COURSE_COVER =
  'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=400&auto=format&fit=crop';

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddBook,
  onAddCourse,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<'digital' | 'physical'>('digital');
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  if (product.kind === 'book') {
    const activePrice =
      selectedFormat === 'digital' ? product.digital_price : product.physical_price;
    const activeQty = selectedFormat === 'digital' ? 1 : quantity;

    return (
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in"
        onClick={onClose}
      >
        <div
          className="glass-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-premium relative animate-slide-up"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-gray-100 text-gray-600 flex items-center justify-center shadow-sm cursor-pointer"
            aria-label="Cerrar detalle"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-1 md:grid-cols-5">
            <div className="md:col-span-2 bg-slate-100 relative min-h-[220px]">
              <span className="absolute top-3 left-3 z-10 bg-slate-900/90 text-white text-[10px] font-black px-2.5 py-1 rounded-full">
                {product.grade}° de Secundaria
              </span>
              <img
                src={product.cover_url || FALLBACK_BOOK_COVER}
                alt={product.title}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = FALLBACK_BOOK_COVER;
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="md:col-span-3 p-6 space-y-4">
              <div className="space-y-1 pr-6">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E11D48] uppercase tracking-wider">
                  <BookOpen className="w-3.5 h-3.5" /> Cuaderno de Trabajo
                </span>
                <h3 className="text-xl font-black text-slate-900 leading-snug">{product.title}</h3>
                {product.subtitle && (
                  <p className="text-xs italic font-semibold text-amber-700">{product.subtitle}</p>
                )}
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {product.description ||
                  'Material pedagógico oficial de la Colección Creciendo Juntos, alineado al Currículo Nacional de Educación Básica (CNEB - MINEDU) con actividades prácticas, doctrina y autoevaluación.'}
              </p>

              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 border-y border-slate-100 py-2.5">
                <span>
                  <strong>Autor:</strong> {product.author || 'Equipo Editorial Creciendo Juntos'}
                </span>
                {product.isbn && (
                  <span>
                    <strong>ISBN:</strong> {product.isbn}
                  </span>
                )}
                {typeof product.stock === 'number' && (
                  <span>
                    <strong>Stock Físico:</strong> {product.stock > 0 ? `${product.stock} und.` : 'Bajo pedido'}
                  </span>
                )}
              </div>

              {/* Format Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 block">Elige el formato:</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFormat('digital');
                      setQuantity(1);
                    }}
                    className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      selectedFormat === 'digital'
                        ? 'border-[#E11D48] bg-rose-50/50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <FileText className="w-3.5 h-3.5 text-[#E11D48]" /> Digital
                    </div>
                    <p className="text-sm font-black text-[#E11D48] mt-1">
                      S/. {product.digital_price.toFixed(2)}
                    </p>
                    <p className="text-[10px] text-slate-500">Acceso inmediato</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedFormat('physical')}
                    className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                      selectedFormat === 'physical'
                        ? 'border-amber-500 bg-amber-50/60'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Truck className="w-3.5 h-3.5 text-amber-600" /> Físico
                    </div>
                    <p className="text-sm font-black text-slate-900 mt-1">
                      S/. {product.physical_price.toFixed(2)}
                    </p>
                    <p className="text-[10px] text-emerald-700 font-semibold">Delivery Gratis</p>
                  </button>
                </div>
              </div>

              {selectedFormat === 'physical' && (
                <div className="flex items-center justify-between bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                  <span className="text-xs font-bold text-slate-700">Cantidad:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-black text-sm w-6 text-center">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onAddBook(product, selectedFormat, activeQty, false);
                    onClose();
                  }}
                  className="btn btn-secondary text-xs font-bold py-2.5 flex items-center justify-center gap-1.5"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Agregar (S/. {(activePrice * activeQty).toFixed(2)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAddBook(product, selectedFormat, activeQty, true);
                    onClose();
                  }}
                  className="btn btn-primary text-xs font-black py-2.5"
                >
                  Comprar Ahora
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // COURSE DETAIL VIEW
  return (
    <div
      className="fixed inset-0 bg-black/55 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-premium relative animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-gray-100 text-gray-600 flex items-center justify-center shadow-sm cursor-pointer"
          aria-label="Cerrar detalle"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="h-52 w-full bg-slate-100 relative overflow-hidden">
          {product.badge && (
            <span className="absolute top-4 left-4 z-10 bg-slate-900/90 text-white text-[10px] font-black px-3 py-1 rounded-full uppercase">
              {product.badge}
            </span>
          )}
          <img
            src={product.cover_url || FALLBACK_COURSE_COVER}
            alt={product.title}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = FALLBACK_COURSE_COVER;
            }}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-6 right-6 text-white">
            <h3 className="text-xl sm:text-2xl font-black leading-snug">{product.title}</h3>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5 bg-teal-50 text-teal-800 px-3 py-1 rounded-full">
              <Clock className="w-3.5 h-3.5" /> {product.duration_hours} Horas Pedagógicas
            </span>
            <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> Certificado QR Verificable
            </span>
            {product.minimum_score && (
              <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-800 px-3 py-1 rounded-full">
                Nota mínima: {product.minimum_score}
              </span>
            )}
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            {product.description ||
              'Programa especializado para docentes de Educación Religiosa, con sesiones prácticas, materiales descargables, evaluaciones en línea y certificación oficial.'}
          </p>

          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2">
            <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              ¿Qué incluye tu inscripción?
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Acceso al Aula Virtual 24/7
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Materiales y fichas descargables
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Evaluaciones y simulacros en línea
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                Certificado digital con código QR
              </li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div>
              <span className="text-xs text-slate-400 block">Inversión total</span>
              <span className="text-2xl font-black text-[#E11D48]">
                S/. {product.price.toFixed(2)}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onAddCourse(product, false);
                  onClose();
                }}
                className="btn btn-secondary text-xs font-bold py-2.5 px-4 flex items-center gap-1.5"
              >
                <ShoppingCart className="w-4 h-4" /> Agregar al Carrito
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddCourse(product, true);
                  onClose();
                }}
                className="btn btn-primary text-xs font-black py-2.5 px-5"
              >
                Inscribirme Ahora
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
