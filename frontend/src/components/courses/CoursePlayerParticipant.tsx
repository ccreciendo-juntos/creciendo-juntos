import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  Award,
  Send,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { request } from '../../services/api';
import { uiDialog } from '../ui/DialogProvider';
import { CourseUniversalViewer, LESSON_TYPE_META } from './CourseUniversalViewer';

interface CoursePlayerParticipantProps {
  course: any;
  onClose: () => void;
  onProgressUpdated: (nextProgress: number) => void;
  onGenerateCertificate: (enrollmentId: string) => Promise<void> | void;
}

export const CoursePlayerParticipant: React.FC<CoursePlayerParticipantProps> = ({
  course,
  onClose,
  onProgressUpdated,
  onGenerateCertificate,
}) => {
  const [playerTab, setPlayerTab] = useState<'lessons' | 'activities' | 'chat' | 'certificate'>('lessons');
  const [completedIds, setCompletedIds] = useState<string[]>(course.completedLessonIds || []);
  const [progress, setProgress] = useState<number>(course.progress ?? 0);

  const flatLessons = useMemo(() => {
    const list: any[] = [];
    (course.modules || []).forEach((m: any) => {
      (m.lessons || []).forEach((l: any) => {
        list.push({ ...l, moduleTitle: m.title });
      });
    });
    return list;
  }, [course.modules]);

  const [activeLesson, setActiveLesson] = useState<any | null>(flatLessons[0] || null);
  const [completing, setCompleting] = useState(false);

  // Activities
  const [activities, setActivities] = useState<any[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, Record<number, number>>>({});
  const [taskResponses, setTaskResponses] = useState<Record<string, { text: string; url: string }>>({});
  const [submittingActId, setSubmittingActId] = useState<string | null>(null);

  // Live Collaboration Chat
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');

  const fetchActivities = async () => {
    const res = await request(`/courses/${course.id}/activities`);
    if (res.success && Array.isArray(res.data)) setActivities(res.data);
  };

  const fetchMessages = async () => {
    const res = await request(`/courses/${course.id}/messages`);
    if (res.success && Array.isArray(res.data)) setMessages(res.data);
  };

  useEffect(() => {
    setCompletedIds(course.completedLessonIds || []);
    setProgress(course.progress ?? 0);
    setActiveLesson(flatLessons[0] || null);
    fetchActivities();
    fetchMessages();
  }, [course.id]);

  useEffect(() => {
    if (playerTab !== 'chat') return;
    const timer = setInterval(fetchMessages, 6000);
    return () => clearInterval(timer);
  }, [playerTab, course.id]);

  const handleCompleteLesson = async (lessonId: string) => {
    setCompleting(true);
    try {
      const res = await request(`/lessons/${lessonId}/complete`, 'POST');
      if (res.success && res.data) {
        const nextProg = res.data.progress ?? progress;
        const nextDone = res.data.completedLessonIds || [...new Set([...completedIds, lessonId])];
        setProgress(nextProg);
        setCompletedIds(nextDone);
        onProgressUpdated(nextProg);
        uiDialog.alert({
          title: '¡Lección Completada!',
          message: `Tu avance actual en el curso es del ${nextProg}%.`,
          variant: 'success',
        });
      }
    } finally {
      setCompleting(false);
    }
  };

  const activeIdx = activeLesson ? flatLessons.findIndex((l) => l.id === activeLesson.id) : -1;

  const handleSubmitQuiz = async (act: any) => {
    const answers = quizAnswers[act.id] || {};
    setSubmittingActId(act.id);
    try {
      const res = await request(`/courses/activities/${act.id}/submit`, 'POST', { answer: answers });
      if (res.success) {
        await fetchActivities();
        uiDialog.alert({
          title: '¡Cuestionario Calificado!',
          message: res.message || 'Respuestas registradas con éxito.',
          variant: 'success',
        });
      } else {
        uiDialog.alert({ title: 'Error', message: res.error?.message || 'No se pudo enviar.', variant: 'error' });
      }
    } finally {
      setSubmittingActId(null);
    }
  };

  const handleSubmitTask = async (act: any) => {
    const resp = taskResponses[act.id] || { text: '', url: '' };
    if (!resp.text.trim() && !resp.url.trim()) {
      uiDialog.alert({ title: 'Entrega vacía', message: 'Escribe tu respuesta o adjunta un enlace de evidencia.', variant: 'warning' });
      return;
    }
    setSubmittingActId(act.id);
    try {
      const res = await request(`/courses/activities/${act.id}/submit`, 'POST', {
        answer: { text: resp.text.trim() },
        attachment_url: resp.url.trim() || undefined,
      });
      if (res.success) {
        await fetchActivities();
        uiDialog.alert({ title: '¡Entrega Registrada!', message: 'Tu evidencia fue enviada al docente/administrador.', variant: 'success' });
      } else {
        uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al enviar entrega.', variant: 'error' });
      }
    } finally {
      setSubmittingActId(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    const res = await request(`/courses/${course.id}/messages`, 'POST', { message: newMessage.trim() });
    if (res.success) {
      setNewMessage('');
      fetchMessages();
    }
  };

  return (
    <div className="glass-panel p-5 sm:p-7 space-y-6 bg-white border border-primary/20 shadow-premium animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
            Aula Virtual Interactiva
          </span>
          <h3 className="font-black text-xl sm:text-2xl text-slate-900">{course.title}</h3>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>Progreso: <strong className="text-primary">{progress}%</strong></span>
            <div className="w-32 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="btn btn-secondary text-xs flex items-center gap-1"
        >
          <X className="w-4 h-4" /> Cerrar Aula
        </button>
      </div>

      {/* Responsive Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'lessons', label: 'Secuencia Metodológica', Icon: BookOpen },
          { id: 'activities', label: `Actividades y Cuestionarios (${activities.length})`, Icon: ClipboardCheck },
          { id: 'chat', label: 'Colaboración en Tiempo Real', Icon: MessageSquare },
          { id: 'certificate', label: 'Mi Certificado QR', Icon: Award },
        ].map((t) => {
          const Icon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setPlayerTab(t.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                playerTab === t.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: METHODOLOGICAL SEQUENCE + UNIVERSAL VIEWER */}
      {playerTab === 'lessons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sequence Sidebar */}
          <div className="lg:col-span-4 space-y-4 max-h-[640px] overflow-y-auto pr-1">
            {(course.modules || []).map((m: any) => (
              <div key={m.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-wide">{m.title}</h4>
                <div className="space-y-1.5">
                  {(m.lessons || []).map((l: any) => {
                    const isDone = completedIds.includes(l.id);
                    const isActive = activeLesson?.id === l.id;
                    const meta = LESSON_TYPE_META[l.content_type] || LESSON_TYPE_META.text;
                    const Icon = meta.Icon;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setActiveLesson(l)}
                        className={`w-full text-left p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition-all cursor-pointer ${
                          isActive
                            ? 'bg-primary text-white border-primary shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-primary/50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-primary'}`} />
                          <span className="font-bold truncate">{l.title}</span>
                        </div>
                        {isDone && (
                          <CheckCircle2 className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-200' : 'text-emerald-600'}`} />
                        )}
                      </button>
                    );
                  })}
                  {(!m.lessons || m.lessons.length === 0) && (
                    <p className="text-[11px] text-gray-400 italic">Sin materiales aún.</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Main Viewer */}
          <div className="lg:col-span-8 space-y-4">
            {activeLesson ? (
              <>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                    {activeLesson.moduleTitle}
                  </span>
                  <h4 className="text-lg font-black text-slate-900">{activeLesson.title}</h4>
                  {activeLesson.description && (
                    <p className="text-xs text-slate-500">{activeLesson.description}</p>
                  )}
                </div>

                <CourseUniversalViewer lesson={activeLesson} />

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={activeIdx <= 0}
                      onClick={() => activeIdx > 0 && setActiveLesson(flatLessons[activeIdx - 1])}
                      className="btn btn-secondary text-xs px-3 py-1.5 disabled:opacity-40 flex items-center gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Anterior
                    </button>
                    <button
                      type="button"
                      disabled={activeIdx < 0 || activeIdx >= flatLessons.length - 1}
                      onClick={() => activeIdx < flatLessons.length - 1 && setActiveLesson(flatLessons[activeIdx + 1])}
                      className="btn btn-secondary text-xs px-3 py-1.5 disabled:opacity-40 flex items-center gap-1"
                    >
                      Siguiente <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={completing || completedIds.includes(activeLesson.id)}
                    onClick={() => handleCompleteLesson(activeLesson.id)}
                    className={`btn text-xs font-bold px-4 py-2 flex items-center gap-1.5 ${
                      completedIds.includes(activeLesson.id)
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'btn-primary'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {completedIds.includes(activeLesson.id)
                      ? 'Lección Completada'
                      : completing
                      ? 'Guardando...'
                      : 'Marcar como Completado'}
                  </button>
                </div>
              </>
            ) : (
              <div className="p-12 text-center text-sm text-gray-400 border border-dashed rounded-2xl">
                Selecciona una lección de la secuencia metodológica para visualizarla.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVITIES, TASKS & QUIZZES */}
      {playerTab === 'activities' && (
        <div className="space-y-4">
          {activities.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-400 border border-dashed rounded-2xl">
              Este curso aún no tiene actividades o cuestionarios publicados.
            </div>
          ) : (
            activities.map((act) => {
              const sub = act.mySubmission;
              const questions: any[] = act.config?.questions || [];
              return (
                <div key={act.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-4">
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                        {act.type === 'quiz' ? 'Cuestionario Autocalificable' : act.type === 'task' ? 'Tarea Práctica' : 'Escenario'}
                      </span>
                      <h4 className="font-extrabold text-base text-slate-900 mt-1">{act.title}</h4>
                      {act.description && <p className="text-xs text-slate-600 mt-0.5">{act.description}</p>}
                    </div>
                    {sub && (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-black ${
                          sub.status === 'graded'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {sub.status === 'graded' ? `Nota: ${sub.score} / ${act.max_score}` : 'Entregado (En revisión)'}
                      </span>
                    )}
                  </div>

                  {sub?.feedback && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                      <strong>Retroalimentación:</strong> {sub.feedback}
                    </div>
                  )}

                  {act.type === 'quiz' && questions.length > 0 && (
                    <div className="space-y-3">
                      {questions.map((q, qIdx) => (
                        <div key={qIdx} className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                          <p className="text-xs font-bold text-slate-800">
                            {qIdx + 1}. {q.prompt}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(q.options || []).map((opt: string, oIdx: number) => {
                              const selected = quizAnswers[act.id]?.[qIdx] === oIdx;
                              return (
                                <label
                                  key={oIdx}
                                  className={`p-2 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                                    selected ? 'border-primary bg-primary/5 font-bold' : 'border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`act_${act.id}_q_${qIdx}`}
                                    checked={selected}
                                    onChange={() =>
                                      setQuizAnswers({
                                        ...quizAnswers,
                                        [act.id]: { ...(quizAnswers[act.id] || {}), [qIdx]: oIdx },
                                      })
                                    }
                                  />
                                  <span>{opt}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        disabled={submittingActId === act.id}
                        onClick={() => handleSubmitQuiz(act)}
                        className="btn btn-primary text-xs font-bold"
                      >
                        {submittingActId === act.id ? 'Calificando...' : sub ? 'Reintentar Cuestionario' : 'Enviar Cuestionario'}
                      </button>
                    </div>
                  )}

                  {act.type !== 'quiz' && (
                    <div className="space-y-2.5 bg-white p-4 rounded-xl border border-slate-200">
                      <textarea
                        className="form-control text-xs h-20"
                        placeholder="Escribe tu respuesta, reflexión o solución..."
                        value={taskResponses[act.id]?.text ?? ''}
                        onChange={(e) =>
                          setTaskResponses({
                            ...taskResponses,
                            [act.id]: { ...(taskResponses[act.id] || { text: '', url: '' }), text: e.target.value },
                          })
                        }
                      />
                      <input
                        type="url"
                        className="form-control text-xs"
                        placeholder="Enlace de tu evidencia (Google Drive, Canva, Genially, YouTube...)"
                        value={taskResponses[act.id]?.url ?? ''}
                        onChange={(e) =>
                          setTaskResponses({
                            ...taskResponses,
                            [act.id]: { ...(taskResponses[act.id] || { text: '', url: '' }), url: e.target.value },
                          })
                        }
                      />
                      <button
                        type="button"
                        disabled={submittingActId === act.id}
                        onClick={() => handleSubmitTask(act)}
                        className="btn btn-primary text-xs font-bold"
                      >
                        {submittingActId === act.id ? 'Enviando...' : sub ? 'Actualizar Entrega' : 'Enviar Tarea'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: REAL-TIME COLLABORATION CHAT */}
      {playerTab === 'chat' && (
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 h-72 overflow-y-auto space-y-3">
            {messages.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-12">
                ¡Sé el primero en participar en el muro colaborativo del curso!
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs space-y-1">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-black text-slate-800">
                      {m.user_name}{' '}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary uppercase">
                        {m.user_role}
                      </span>
                    </span>
                    <span className="text-gray-400">
                      {new Date(m.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">{m.message}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              className="form-control text-xs flex-1"
              placeholder="Comparte una consulta o aporte con tu docente y compañeros..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
            />
            <button type="submit" className="btn btn-primary text-xs font-bold flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5" /> Enviar
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: CERTIFICATE */}
      {playerTab === 'certificate' && (
        <div className="p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-4">
          <Award className={`w-16 h-16 mx-auto ${progress >= 100 ? 'text-amber-500' : 'text-slate-300'}`} />
          <h4 className="text-xl font-black text-slate-900">Certificación Oficial con Código QR</h4>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            {progress >= 100
              ? '¡Felicitaciones! Has completado el 100% de la secuencia metodológica. Ya puedes emitir y descargar tu certificado oficial en PDF.'
              : `Llevas ${progress}% de avance. Completa todas las lecciones de la secuencia metodológica para habilitar tu certificado oficial.`}
          </p>
          {progress >= 100 && course.enrollmentId && (
            <button
              type="button"
              onClick={() => onGenerateCertificate(course.enrollmentId)}
              className="btn btn-primary px-6 py-2.5 text-xs font-black"
            >
              Emitir / Descargar Certificado Oficial
            </button>
          )}
        </div>
      )}
    </div>
  );
};
