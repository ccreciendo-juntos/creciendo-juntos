import React, { useState } from 'react';
import { ExternalLink, FileText, Sparkles, Video, Image as ImageIcon, Download } from 'lucide-react';

export interface LessonViewItem {
  id: string;
  title: string;
  description?: string;
  content_type: string;
  content_url?: string;
  content_body?: string;
}

const getYouTubeEmbedUrl = (url: string): string | null => {
  try {
    if (url.includes('youtube.com/embed/')) return url;
    if (url.includes('youtu.be/')) {
      const id = url.split('youtu.be/')[1]?.split(/[?&]/)[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (url.includes('youtube.com/shorts/')) {
      const id = url.split('youtube.com/shorts/')[1]?.split(/[?&]/)[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (url.includes('youtube.com')) {
      const id = new URL(url).searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
};

const isOfficeFile = (url: string, type: string): boolean => {
  const lower = url.toLowerCase();
  return (
    ['word', 'ppt', 'excel'].includes(type) ||
    /\.(doc|docx|ppt|pptx|xls|xlsx)(\?|$)/i.test(lower)
  );
};

export const CourseUniversalViewer: React.FC<{ lesson: LessonViewItem }> = ({ lesson }) => {
  const [officeEngine, setOfficeEngine] = useState<'office' | 'google'>('office');
  const url = lesson.content_url?.trim() || '';
  const type = (lesson.content_type || 'text').toLowerCase();

  const ytUrl = url ? getYouTubeEmbedUrl(url) : null;

  return (
    <div className="space-y-4">
      <div className="w-full bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 min-h-[280px] flex flex-col justify-center items-center p-2 sm:p-4">
        {ytUrl ? (
          <iframe
            className="w-full aspect-video max-h-[480px] rounded-xl border-none"
            src={ytUrl}
            title={lesson.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : type === 'video' && url ? (
          <video controls className="w-full aspect-video max-h-[480px] rounded-xl" src={url} />
        ) : (type === 'pdf' || url.toLowerCase().endsWith('.pdf')) && url ? (
          <div className="w-full space-y-2">
            <iframe
              src={url}
              className="w-full h-[520px] rounded-xl bg-white border-none"
              title={lesson.title}
            />
            <div className="flex justify-end">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-amber-300 hover:underline inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Abrir / Descargar PDF
              </a>
            </div>
          </div>
        ) : url && isOfficeFile(url, type) ? (
          <div className="w-full space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-slate-300">
              <span>Visor de Documento ({type.toUpperCase()})</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOfficeEngine((prev) => (prev === 'office' ? 'google' : 'office'))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold cursor-pointer"
                >
                  Cambiar visor ({officeEngine === 'office' ? 'Google Docs' : 'MS Office'})
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-900 text-[11px] font-black inline-flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Descargar
                </a>
              </div>
            </div>
            {url.startsWith('data:') ? (
              <div className="p-8 text-center text-slate-300 text-xs space-y-3 bg-slate-900 rounded-xl">
                <FileText className="w-10 h-10 text-amber-400 mx-auto" />
                <p>Archivo adjunto listo para descargar y abrir en tu dispositivo.</p>
                <a
                  href={url}
                  download={lesson.title}
                  className="btn btn-accent text-xs inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> Descargar Archivo
                </a>
              </div>
            ) : (
              <iframe
                src={
                  officeEngine === 'office'
                    ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
                    : `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`
                }
                className="w-full h-[520px] rounded-xl bg-white border-none"
                title={lesson.title}
              />
            )}
          </div>
        ) : url && (type === 'image' || /\.(jpeg|jpg|gif|png|webp)(\?|$)/i.test(url) || url.startsWith('data:image/')) ? (
          <img
            src={url}
            alt={lesson.title}
            className="max-w-full max-h-[500px] object-contain rounded-xl shadow-lg"
          />
        ) : type === 'link' && url ? (
          <div className="p-8 text-center space-y-4">
            <ExternalLink className="w-10 h-10 text-amber-400 mx-auto" />
            <p className="text-sm text-slate-200 max-w-md">
              Este módulo integra una herramienta externa interactiva (Canva, Genially, Padlet, Drive o videoconferencia).
            </p>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-accent inline-flex items-center gap-1.5 px-6 font-bold py-2.5"
            >
              Abrir Recurso / Herramienta <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        ) : type === 'scenario' ? (
          <div className="w-full p-6 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 rounded-xl text-left space-y-3 border border-indigo-500/30">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300">
              <Sparkles className="w-3.5 h-3.5" /> Escenario Metodológico Interactivo
            </span>
            <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-line">
              {lesson.content_body || lesson.description || 'Analiza la situación significativa propuesta y comparte tu reflexión.'}
            </p>
          </div>
        ) : (
          <div className="w-full p-6 text-slate-100 text-sm leading-relaxed bg-slate-900 rounded-xl max-h-[460px] overflow-y-auto whitespace-pre-line">
            {lesson.content_body || lesson.description || 'Contenido de lectura metodológica.'}
          </div>
        )}
      </div>

      {lesson.content_body && type !== 'text' && type !== 'scenario' && (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
          <strong className="block text-slate-900 mb-1">Orientaciones Metodológicas:</strong>
          {lesson.content_body}
        </div>
      )}
    </div>
  );
};

export const LESSON_TYPE_META: Record<string, { label: string; Icon: React.FC<{ className?: string }> }> = {
  video: { label: 'Video / YouTube', Icon: Video },
  pdf: { label: 'Documento PDF', Icon: FileText },
  ppt: { label: 'Presentación PPT', Icon: FileText },
  word: { label: 'Documento Word', Icon: FileText },
  excel: { label: 'Hoja Excel', Icon: FileText },
  image: { label: 'Imagen / Infografía', Icon: ImageIcon },
  scenario: { label: 'Escenario Dinámico', Icon: Sparkles },
  link: { label: 'Herramienta Externa', Icon: ExternalLink },
  text: { label: 'Lectura Metodológica', Icon: FileText },
};
