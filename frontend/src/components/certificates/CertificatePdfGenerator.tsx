/**
 * CertificatePdfGenerator.tsx
 * Genera certificados PDF A4 horizontal (297x210mm) listos para imprimir usando jsPDF
 * y un canvas de alta resolución para renderizar el nombre del participante en fuente cursiva
 * ("Dancing Script" / "Great Vibes") igual al estilo de la imagen de referencia.
 */

import React from 'react';
import { jsPDF } from 'jspdf';
import { FileDown, Printer, Award, CheckCircle } from 'lucide-react';

export interface CertTemplate {
  borderColor: string;
  primaryColor: string;
  accentColor: string;
  titleText: string;
  footerText: string;
  institutionName?: string;
  city?: string;
  signerName?: string;
  signerTitle?: string;
  secondSignerName?: string;
  secondSignerTitle?: string;
}

export interface CertData {
  certificate_code: string;
  student_name: string;
  student_dni?: string;
  course_title: string;
  hours: number;
  score?: number;
  issued_at: string;
  status: string;
  qr_url?: string;
}

export const DEFAULT_CERT_TEMPLATE: CertTemplate = {
  borderColor: '#0f294a',
  primaryColor: '#dc2626',
  accentColor: '#c8960c',
  titleText: 'CERTIFICADO',
  footerText: 'Validado en tiempo real en la plataforma oficial Creciendo Juntos.',
  institutionName: 'Colección Creciendo Juntos - Educación Religiosa Secundaria',
  city: 'Lima',
  signerName: 'Dirección General',
  signerTitle: 'Colección Creciendo Juntos',
  secondSignerName: 'Coordinación Académica',
  secondSignerTitle: 'Área de Capacitación Docente',
};

function hexToRgb(hex: string, fallback: [number, number, number] = [15, 41, 74]): [number, number, number] {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? fallback : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? fallback : [r, g, b];
  }
  return fallback;
}

/**
 * Asegura que la fuente cursiva "Dancing Script" esté cargada en el navegador
 * y renderiza el nombre del participante en alta resolución sobre un canvas transparente.
 */
async function renderCursiveNamePng(
  name: string,
  colorHex: string
): Promise<{ dataUrl: string; widthMm: number; heightMm: number }> {
  if (!document.querySelector('#dancing-script-font')) {
    const link = document.createElement('link');
    link.id = 'dancing-script-font';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&display=swap';
    document.head.appendChild(link);
  }

  try {
    await document.fonts.load('700 120px "Dancing Script"');
    await document.fonts.ready;
  } catch {
    // Fallback silencioso a fuentes cursivas del sistema
  }

  const canvas = document.createElement('canvas');
  canvas.width = 2000;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', widthMm: 160, heightMm: 22 };
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let fontSize = 135;
  const fontStack = '"Dancing Script", "Brush Script MT", "Segoe Script", cursive';
  ctx.font = `700 ${fontSize}px ${fontStack}`;
  while (ctx.measureText(name).width > 1860 && fontSize > 68) {
    fontSize -= 6;
    ctx.font = `700 ${fontSize}px ${fontStack}`;
  }

  ctx.fillStyle = colorHex || '#c8960c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, canvas.width / 2, canvas.height / 2);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    widthMm: 185,
    heightMm: 26,
  };
}

export async function downloadCertificatePdf(
  cert: CertData,
  template: Partial<CertTemplate> = {}
) {
  const t: CertTemplate = { ...DEFAULT_CERT_TEMPLATE, ...template };
  const borderRgb = hexToRgb(t.borderColor, [15, 41, 74]);
  const primaryRgb = hexToRgb(t.primaryColor, [220, 38, 38]);
  const accentRgb = hexToRgb(t.accentColor, [200, 150, 12]);

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  // Fondo blanco puro listo para impresión A4 horizontal
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, 297, 210, 'F');

  // --- Decoración superior ---
  doc.setFillColor(...borderRgb);
  doc.triangle(0, 0, 145, 0, 0, 34, 'F');
  doc.rect(0, 0, 95, 16, 'F');

  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.5);
  for (let x = 10; x <= 34; x += 4) {
    doc.line(x, 0, x, 24);
  }
  doc.setFillColor(...primaryRgb);
  doc.circle(55, 11, 5.5, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.5);
  doc.circle(78, 12, 2.5, 'S');

  doc.setFillColor(...primaryRgb);
  doc.triangle(135, 0, 297, 0, 297, 22, 'F');

  // --- Decoración inferior ---
  doc.setDrawColor(...primaryRgb);
  doc.setLineWidth(1.2);
  for (let y = 172; y <= 204; y += 4.5) {
    doc.line(0, y, 36, y);
  }

  doc.setFillColor(...borderRgb);
  doc.triangle(182, 210, 297, 210, 255, 186, 'F');
  doc.setFillColor(...primaryRgb);
  doc.triangle(242, 210, 297, 210, 297, 174, 'F');
  doc.setFillColor(...borderRgb);
  doc.circle(285, 188, 5, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.5);
  doc.circle(282, 198, 2.2, 'S');

  // Marco fino interior dorado/acento
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(0.45);
  doc.rect(8, 8, 281, 194, 'S');

  // --- Encabezado institucional ---
  const instName = t.institutionName || DEFAULT_CERT_TEMPLATE.institutionName!;
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...borderRgb);
  doc.text(instName.toUpperCase(), 148.5, 25, { align: 'center' });

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(55, 65, 81);
  doc.text('Tiene el honor de otorgar el presente', 148.5, 34, { align: 'center' });

  // --- Título Principal ---
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(...primaryRgb);
  doc.text((t.titleText || 'CERTIFICADO').toUpperCase(), 148.5, 51, {
    align: 'center',
    charSpace: 2,
  });

  // --- "a:" + Nombre en Cursiva Elegante ---
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(55, 65, 81);
  doc.text('a:', 38, 74);

  const displayName = cert.student_name || 'Participante';
  const cursivePng = await renderCursiveNamePng(displayName, t.accentColor || '#c8960c');
  if (cursivePng.dataUrl) {
    doc.addImage(
      cursivePng.dataUrl,
      'PNG',
      148.5 - cursivePng.widthMm / 2,
      58,
      cursivePng.widthMm,
      cursivePng.heightMm
    );
  } else {
    doc.setFont('times', 'italic');
    doc.setFontSize(32);
    doc.setTextColor(...accentRgb);
    doc.text(displayName, 148.5, 74, { align: 'center' });
  }

  // Línea elegante debajo del nombre con ornamento central
  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(0.6);
  doc.line(48, 84, 141, 84);
  doc.line(156, 84, 249, 84);
  doc.setFillColor(...accentRgb);
  doc.circle(144, 84, 0.9, 'F');
  doc.circle(153, 84, 0.9, 'F');
  doc.triangle(148.5, 82.2, 146.7, 84, 150.3, 84, 'F');
  doc.triangle(148.5, 85.8, 146.7, 84, 150.3, 84, 'F');

  // --- Descripción del Curso / Capacitación ---
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(55, 65, 81);
  doc.text('Por haber culminado satisfactoriamente el curso de capacitación y actualización:', 148.5, 95, {
    align: 'center',
  });

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(17.5);
  doc.setTextColor(...borderRgb);
  const courseLines = doc.splitTextToSize((cert.course_title || 'CAPACITACIÓN DOCENTE').toUpperCase(), 220);
  doc.text(courseLines, 148.5, 105, { align: 'center' });

  const afterTitleY = 105 + (courseLines.length - 1) * 7 + 9;
  const hours = cert.hours || 40;
  const dniFragment = cert.student_dni ? ` — DNI N.° ${cert.student_dni}` : '';
  const scoreFragment = cert.score && cert.score > 0 ? ` con calificación aprobatoria de ${cert.score}` : '';

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(75, 85, 99);
  doc.text(
    `Desarrollado con una duración de ${hours} horas académicas${scoreFragment}${dniFragment},`,
    148.5,
    afterTitleY,
    { align: 'center' }
  );
  doc.text(
    'a través del Aula Virtual Interactiva de la Plataforma Creciendo Juntos.',
    148.5,
    afterTitleY + 5.5,
    { align: 'center' }
  );

  // --- Ciudad y Fecha ---
  const issuedDate = cert.issued_at
    ? new Date(cert.issued_at).toLocaleDateString('es-PE', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
  const city = t.city || 'Lima';
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(55, 65, 81);
  doc.text(`${city}, ${issuedDate}.`, 245, 140, { align: 'right' });

  // --- Firmas y Código QR ---
  doc.setDrawColor(75, 85, 99);
  doc.setLineWidth(0.4);

  // Firma izquierda
  doc.line(42, 174, 104, 174);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(31, 41, 55);
  doc.text(t.signerName || DEFAULT_CERT_TEMPLATE.signerName!, 73, 179, { align: 'center' });
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text(t.signerTitle || DEFAULT_CERT_TEMPLATE.signerTitle!, 73, 183.5, { align: 'center' });

  // Firma derecha
  doc.line(193, 174, 255, 174);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(31, 41, 55);
  doc.text(t.secondSignerName || DEFAULT_CERT_TEMPLATE.secondSignerName!, 224, 179, { align: 'center' });
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text(t.secondSignerTitle || DEFAULT_CERT_TEMPLATE.secondSignerTitle!, 224, 183.5, { align: 'center' });

  // QR Central
  const code = cert.certificate_code || `CERT-${Date.now().toString().slice(-6)}`;
  const verifyUrl = `${window.location.origin}/?verify=${encodeURIComponent(code)}`;

  try {
    const qrDataUrl = await new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = 180;
        c.height = 180;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 180, 180);
          ctx.drawImage(img, 0, 0, 180, 180);
          resolve(c.toDataURL('image/jpeg', 0.95));
        } else {
          reject(new Error('Canvas context error'));
        }
      };
      img.onerror = () => reject(new Error('QR Load error'));
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(verifyUrl)}`;
    });
    doc.addImage(qrDataUrl, 'JPEG', 136.5, 154, 24, 24);
  } catch {
    doc.setDrawColor(...borderRgb);
    doc.rect(136.5, 154, 24, 24);
    doc.setFontSize(6.5);
    doc.text('QR', 148.5, 167, { align: 'center' });
  }

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...borderRgb);
  doc.text(`Código: ${code}`, 148.5, 182.5, { align: 'center' });

  // Pie informativo
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(156, 163, 175);
  doc.text(t.footerText || DEFAULT_CERT_TEMPLATE.footerText, 148.5, 197, { align: 'center' });

  const safeName = (cert.student_name || 'Participante').replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]+/g, '_');
  doc.save(`Certificado_${safeName}_${code}.pdf`);
}

interface CertificateCardProps {
  cert: CertData;
  template?: Partial<CertTemplate>;
}

export const CertificateCard: React.FC<CertificateCardProps> = ({ cert, template }) => {
  const t: CertTemplate = { ...DEFAULT_CERT_TEMPLATE, ...template };
  const [downloading, setDownloading] = React.useState(false);

  React.useEffect(() => {
    if (!document.querySelector('#dancing-script-font')) {
      const link = document.createElement('link');
      link.id = 'dancing-script-font';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCertificatePdf(cert, t);
    } finally {
      setDownloading(false);
    }
  };

  const issuedDate = cert.issued_at
    ? new Date(cert.issued_at).toLocaleDateString('es-PE', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Reciente';

  return (
    <div
      className="glass-panel p-6 space-y-4 animate-fade-in border-l-4 bg-white text-left"
      style={{ borderLeftColor: t.borderColor }}
    >
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${t.borderColor}15` }}
          >
            <Award className="w-6 h-6" style={{ color: t.borderColor }} />
          </div>
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: t.primaryColor }}>
              {t.titleText}
            </div>
            <div className="text-xs font-mono text-gray-500">Código: {cert.certificate_code}</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
          <CheckCircle className="w-3.5 h-3.5" /> {(cert.status || 'ISSUED').toUpperCase()}
        </span>
      </div>

      <div className="space-y-2 border-y border-gray-100 py-3">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block">Participante</span>
          <div
            className="text-3xl font-bold leading-tight"
            style={{ fontFamily: "'Dancing Script', cursive", color: t.accentColor }}
          >
            {cert.student_name}
          </div>
          {cert.student_dni && (
            <span className="text-xs text-gray-500">DNI: {cert.student_dni}</span>
          )}
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-bold block">Capacitación / Curso</span>
          <div className="text-sm font-extrabold text-gray-800 uppercase">{cert.course_title}</div>
        </div>
        <div className="flex flex-wrap gap-4 text-xs text-gray-600 pt-1">
          <span><strong>{cert.hours || 40}</strong> horas académicas</span>
          <span>Emitido: <strong>{issuedDate}</strong></span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary text-xs font-bold px-4 py-2 flex items-center gap-1.5"
          onClick={handleDownload}
          disabled={downloading}
        >
          <FileDown className="w-4 h-4" />
          {downloading ? 'Generando PDF A4...' : 'Descargar PDF (A4 Horizontal)'}
        </button>
        <button
          type="button"
          className="btn btn-secondary text-xs font-semibold px-3 py-2 flex items-center gap-1.5"
          onClick={handleDownload}
          disabled={downloading}
          title="Descargar PDF listo para imprimir en A4 horizontal"
        >
          <Printer className="w-4 h-4" /> Listo para Imprimir A4
        </button>
      </div>
    </div>
  );
};
