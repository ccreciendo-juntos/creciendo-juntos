import React, { useState, useEffect } from 'react';
import {
  Plus,
  BookOpen,
  Layers,
  ClipboardCheck,
  Users,
  MessageSquare,
  Sparkles,
  Trash2,
  Edit3,
  Send,
  Award,
  CheckCircle2,
  UserPlus,
  X,
} from 'lucide-react';
import { request } from '../../services/api';
import { uiDialog } from '../ui/DialogProvider';
import { CourseUniversalViewer, LESSON_TYPE_META } from './CourseUniversalViewer';

interface CourseStudioAdminProps {
  courses: any[];
  onRefreshCourses: () => Promise<void> | void;
  onOpenCourseForm: (course: any | null) => void;
  onDeleteCourse: (courseId: string) => Promise<void> | void;
  onOpenModuleModal: (courseId: string, nextSort: number) => void;
  onOpenLessonModal: (moduleId: string, nextSort: number) => void;
  editingCourse: any | null;
  setEditingCourse: (course: any | null) => void;
}

export const CourseStudioAdmin: React.FC<CourseStudioAdminProps> = ({
  courses,
  onOpenCourseForm,
  onDeleteCourse,
  onOpenModuleModal,
  onOpenLessonModal,
  editingCourse,
  setEditingCourse,
}) => {
  const [studioTab, setStudioTab] = useState<'sequence' | 'activities' | 'participants' | 'chat'>('sequence');
  const [previewLesson, setPreviewLesson] = useState<any | null>(null);

  // Activities state
  const [activities, setActivities] = useState<any[]>([]);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [actForm, setActForm] = useState({
    title: '',
    type: 'quiz' as 'quiz' | 'task' | 'scenario',
    description: '',
    max_score: 20,
    questions: [{ prompt: '', options: ['', '', '', ''], correctIndex: 0 }],
  });
  const [selectedActivitySubs, setSelectedActivitySubs] = useState<{ activity: any; submissions: any[] } | null>(null);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({});

  // Participants state
  const [participants, setParticipants] = useState<any[]>([]);
  const [enrollForm, setEnrollForm] = useState({ name: '', email: '', dni: '' });
  const [enrolling, setEnrolling] = useState(false);

  // Real-time chat state
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');

  const reloadSelectedCourse = async (courseId: string) => {
    const res = await request(`/courses/${courseId}`);
    if (res.success && res.data) {
      setEditingCourse(res.data);
    }
  };

  const fetchActivities = async (courseId: string) => {
    const res = await request(`/courses/${courseId}/activities`);
    if (res.success && Array.isArray(res.data)) setActivities(res.data);
  };

  const fetchParticipants = async (courseId: string) => {
    const res = await request(`/courses/${courseId}/participants`);
    if (res.success && Array.isArray(res.data)) setParticipants(res.data);
  };

  const fetchMessages = async (courseId: string) => {
    const res = await request(`/courses/${courseId}/messages`);
    if (res.success && Array.isArray(res.data)) setMessages(res.data);
  };

  useEffect(() => {
    if (!editingCourse?.id) return;
    fetchActivities(editingCourse.id);
    fetchParticipants(editingCourse.id);
    fetchMessages(editingCourse.id);
  }, [editingCourse?.id]);

  // Poll live collaboration messages when chat tab is active
  useEffect(() => {
    if (!editingCourse?.id || studioTab !== 'chat') return;
    const timer = setInterval(() => {
      fetchMessages(editingCourse.id);
    }, 6000);
    return () => clearInterval(timer);
  }, [editingCourse?.id, studioTab]);

  const handleApplyTemplate = async (templateKey: 'cneb_secuencia' | 'taller_practico') => {
    if (!editingCourse?.id) return;
    const ok = await uiDialog.confirm({
      title: 'Aplicar Plantilla Metodológica',
      message: 'Se añadirán los módulos y recursos base de esta plantilla al plan curricular actual. ¿Deseas continuar?',
      confirmLabel: 'Aplicar Plantilla',
      danger: false,
    });
    if (!ok) return;
    const res = await request(`/admin/courses/${editingCourse.id}/apply-template`, 'POST', { templateKey });
    if (res.success) {
      await reloadSelectedCourse(editingCourse.id);
      uiDialog.alert({ title: '¡Plantilla aplicada!', message: 'Secuencia metodológica generada con éxito.', variant: 'success' });
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'No se pudo aplicar la plantilla.', variant: 'error' });
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    const ok = await uiDialog.confirm({
      title: 'Eliminar módulo',
      message: '¿Eliminar este módulo y todas sus lecciones?',
      confirmLabel: 'Sí, eliminar',
      danger: true,
    });
    if (!ok) return;
    const res = await request(`/admin/modules/${moduleId}`, 'DELETE');
    if (res.success && editingCourse?.id) reloadSelectedCourse(editingCourse.id);
  };

  const handleDeleteLesson = async (lessonId: string) => {
    const ok = await uiDialog.confirm({
      title: 'Eliminar lección',
      message: '¿Eliminar esta lección del módulo?',
      confirmLabel: 'Sí, eliminar',
      danger: true,
    });
    if (!ok) return;
    const res = await request(`/admin/lessons/${lessonId}`, 'DELETE');
    if (res.success && editingCourse?.id) reloadSelectedCourse(editingCourse.id);
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse?.id) return;
    const payload: any = {
      title: actForm.title.trim(),
      type: actForm.type,
      description: actForm.description.trim(),
      max_score: actForm.max_score,
      config: actForm.type === 'quiz' ? { questions: actForm.questions.filter((q) => q.prompt.trim()) } : {},
    };
    const res = await request(`/courses/${editingCourse.id}/activities`, 'POST', payload);
    if (res.success) {
      setShowActivityModal(false);
      setActForm({
        title: '',
        type: 'quiz',
        description: '',
        max_score: 20,
        questions: [{ prompt: '', options: ['', '', '', ''], correctIndex: 0 }],
      });
      await fetchActivities(editingCourse.id);
      uiDialog.alert({ title: '¡Actividad creada!', message: 'La actividad ya está disponible para los participantes.', variant: 'success' });
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'No se pudo crear la actividad.', variant: 'error' });
    }
  };

  const handleDeleteActivity = async (actId: string) => {
    const ok = await uiDialog.confirm({
      title: 'Eliminar actividad',
      message: '¿Eliminar esta actividad y todas sus entregas?',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!ok || !editingCourse?.id) return;
    const res = await request(`/courses/activities/${actId}`, 'DELETE');
    if (res.success) fetchActivities(editingCourse.id);
  };

  const handleOpenSubmissions = async (act: any) => {
    const res = await request(`/courses/activities/${act.id}/submissions`);
    if (res.success) {
      const subs = res.data || [];
      setSelectedActivitySubs({ activity: act, submissions: subs });
      const drafts: Record<string, { score: string; feedback: string }> = {};
      subs.forEach((s: any) => {
        drafts[s.id] = { score: s.score ?? '', feedback: s.feedback || '' };
      });
      setGradeDrafts(drafts);
    }
  };

  const handleSaveSubmissionGrade = async (subId: string) => {
    const draft = gradeDrafts[subId];
    if (!draft) return;
    const res = await request(`/courses/submissions/${subId}/grade`, 'PUT', {
      score: parseFloat(draft.score || '0'),
      feedback: draft.feedback,
    });
    if (res.success && selectedActivitySubs) {
      uiDialog.alert({ title: 'Calificado', message: 'Nota y retroalimentación guardadas.', variant: 'success' });
      handleOpenSubmissions(selectedActivitySubs.activity);
      if (editingCourse?.id) fetchParticipants(editingCourse.id);
    }
  };

  const handleEnrollParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse?.id) return;
    setEnrolling(true);
    try {
      const res = await request(`/admin/courses/${editingCourse.id}/register-student`, 'POST', {
        courseId: editingCourse.id,
        name: enrollForm.name.trim(),
        email: enrollForm.email.trim(),
        document_number: enrollForm.dni.trim() || undefined,
      });
      if (res.success) {
        setEnrollForm({ name: '', email: '', dni: '' });
        await fetchParticipants(editingCourse.id);
        uiDialog.alert({
          title: 'Participante Matriculado',
          message: res.data?.tempPassword
            ? `Acceso habilitado.\nContraseña temporal: ${res.data.tempPassword}`
            : 'Participante matriculado en el curso.',
          variant: 'success',
        });
      } else {
        uiDialog.alert({ title: 'Error', message: res.error?.message || 'No se pudo matricular.', variant: 'error' });
      }
    } finally {
      setEnrolling(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse?.id || !newMessage.trim()) return;
    const res = await request(`/courses/${editingCourse.id}/messages`, 'POST', { message: newMessage.trim() });
    if (res.success) {
      setNewMessage('');
      fetchMessages(editingCourse.id);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 className="font-bold text-xl text-gray-800">Estudio de Cursos, Actividades y Certificados</h3>
          <p className="text-xs text-gray-500">
            Crea cursos minimalistas, aplica plantillas metodológicas, gestiona tareas/cuestionarios y colabora en tiempo real.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary text-xs flex items-center gap-1.5"
          onClick={() => onOpenCourseForm(null)}
        >
          <Plus className="w-4 h-4" /> Registrar Curso
        </button>
      </div>

      {/* Courses List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {courses.map((c) => {
          const isSelected = editingCourse?.id === c.id;
          return (
            <div
              key={c.id}
              onClick={() => reloadSelectedCourse(c.id)}
              className={`glass-panel p-5 space-y-3 cursor-pointer transition-all ${
                isSelected ? 'border-2 border-primary bg-primary/5 shadow-md' : 'hover:border-primary/60'
              }`}
            >
              <div className="flex justify-between items-start gap-2">
                <h4 className="font-bold text-base text-gray-800">{c.title}</h4>
                <span className="text-[11px] bg-primary-light text-primary px-2.5 py-0.5 rounded-full font-bold shrink-0">
                  {isSelected ? 'Editando' : 'Gestionar Curso'}
                </span>
              </div>
              <p className="text-xs text-gray-500 line-clamp-2">{c.description}</p>
              <div className="flex justify-between text-xs pt-3 border-t border-gray-100 font-semibold text-gray-700">
                <span>Horas: {c.duration_hours} hrs</span>
                <span>Precio: S/. {Number(c.price || 0).toFixed(2)}</span>
                <span className="text-emerald-600 uppercase">{c.status}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Course Interactive Studio */}
      {editingCourse && (
        <div className="glass-panel p-6 bg-white border border-primary/25 space-y-6 animate-fade-in">
          <div className="flex flex-wrap justify-between items-start gap-3 border-b border-gray-100 pb-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-0.5 rounded-full">
                Estudio Interactivo del Curso
              </span>
              <h4 className="font-extrabold text-xl text-gray-900 mt-1">{editingCourse.title}</h4>
              <p className="text-xs text-gray-500">
                {editingCourse.duration_hours} horas • Nota mínima: {editingCourse.minimum_score || 14} • Progreso requerido: {editingCourse.progress_required || 100}%
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-secondary text-xs bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800 flex items-center gap-1"
                onClick={() => onOpenCourseForm(editingCourse)}
              >
                <Edit3 className="w-3.5 h-3.5" /> Editar Detalles
              </button>
              <button
                type="button"
                className="btn btn-secondary text-xs bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-800 flex items-center gap-1"
                onClick={() => onDeleteCourse(editingCourse.id)}
              >
                <Trash2 className="w-3.5 h-3.5" /> Eliminar
              </button>
              <button
                type="button"
                className="btn btn-secondary text-xs"
                onClick={() => {
                  setEditingCourse(null);
                  setPreviewLesson(null);
                }}
              >
                Cerrar
              </button>
            </div>
          </div>

          {/* Studio Sub-tabs */}
          <div className="flex flex-wrap gap-2 border-b border-gray-100 pb-3">
            {[
              { id: 'sequence', label: 'Secuencia Metodológica', Icon: Layers },
              { id: 'activities', label: `Actividades y Cuestionarios (${activities.length})`, Icon: ClipboardCheck },
              { id: 'participants', label: `Participantes y Certificados (${participants.length})`, Icon: Users },
              { id: 'chat', label: `Colaboración en Vivo (${messages.length})`, Icon: MessageSquare },
            ].map((t) => {
              const Icon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStudioTab(t.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                    studioTab === t.id
                      ? 'bg-primary text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: METHODOLOGICAL SEQUENCE */}
          {studioTab === 'sequence' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <p className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" /> Biblioteca de Plantillas Metodológicas
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Genera automáticamente módulos estructurados listos para personalizar con PDF, PPT, Word, YouTube o escenarios.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('cneb_secuencia')}
                    className="btn btn-secondary text-xs font-bold"
                  >
                    + Secuencia CNEB (4 Fases)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate('taller_practico')}
                    className="btn btn-secondary text-xs font-bold"
                  >
                    + Taller Práctico (3 Módulos)
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenModuleModal(editingCourse.id, (editingCourse.modules?.length || 0) + 1)}
                    className="btn btn-primary text-xs font-bold"
                  >
                    + Nuevo Módulo
                  </button>
                </div>
              </div>

              {previewLesson && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3 relative">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-amber-400">Vista Previa: {previewLesson.title}</span>
                    <button
                      type="button"
                      onClick={() => setPreviewLesson(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <CourseUniversalViewer lesson={previewLesson} />
                </div>
              )}

              <div className="space-y-4">
                {editingCourse.modules?.map((m: any) => (
                  <div key={m.id} className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <h5 className="font-bold text-gray-800 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-primary" /> {m.title}
                      </h5>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-secondary text-[11px] px-2.5 py-1"
                          onClick={() => onOpenLessonModal(m.id, (m.lessons?.length || 0) + 1)}
                        >
                          + Agregar Recurso / Lección
                        </button>
                        <button
                          type="button"
                          className="btn bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 text-[11px] px-2 py-1"
                          onClick={() => handleDeleteModule(m.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="pl-3 space-y-2 border-l-2 border-primary/20">
                      {m.lessons?.map((l: any) => {
                        const meta = LESSON_TYPE_META[l.content_type] || LESSON_TYPE_META.text;
                        const Icon = meta.Icon;
                        return (
                          <div
                            key={l.id}
                            className="flex flex-wrap justify-between items-center gap-2 text-xs p-2.5 bg-white rounded-lg border border-slate-200"
                          >
                            <div className="flex items-center gap-2">
                              <Icon className="w-4 h-4 text-primary shrink-0" />
                              <div>
                                <span className="font-bold text-slate-800">{l.title}</span>
                                <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                                  {meta.label}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setPreviewLesson(l)}
                                className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                              >
                                Previsualizar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLesson(l.id)}
                                className="text-rose-500 hover:text-rose-700 cursor-pointer"
                                title="Eliminar lección"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {(!m.lessons || m.lessons.length === 0) && (
                        <p className="text-xs text-gray-400 italic">No hay lecciones en este módulo.</p>
                      )}
                    </div>
                  </div>
                ))}
                {(!editingCourse.modules || editingCourse.modules.length === 0) && (
                  <p className="text-sm text-gray-400 text-center py-6">
                    Este curso aún no tiene módulos. Usa una plantilla o crea un módulo nuevo.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVITIES, TASKS & QUIZZES */}
          {studioTab === 'activities' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-xs text-gray-500">
                  Gestiona cuestionarios autocalificables, tareas prácticas o escenarios dinámicos.
                </p>
                <button
                  type="button"
                  onClick={() => setShowActivityModal(true)}
                  className="btn btn-primary text-xs flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Nueva Actividad / Cuestionario
                </button>
              </div>

              {activities.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400 border border-dashed rounded-xl">
                  Aún no hay actividades registradas en este curso.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activities.map((act) => (
                    <div key={act.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                            {act.type === 'quiz' ? 'Cuestionario' : act.type === 'task' ? 'Tarea' : 'Escenario'}
                          </span>
                          <h5 className="font-bold text-sm text-slate-900 mt-1">{act.title}</h5>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteActivity(act.id)}
                          className="text-rose-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {act.description && <p className="text-xs text-slate-600">{act.description}</p>}
                      <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-200">
                        <span className="text-slate-500">
                          Puntaje máx: <strong>{act.max_score}</strong> • Entregas: <strong>{act.submissionCount ?? 0}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenSubmissions(act)}
                          className="btn btn-secondary text-[11px] px-3 py-1 font-bold"
                        >
                          Ver / Calificar Entregas
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PARTICIPANTS & CERTIFICATES */}
          {studioTab === 'participants' && (
            <div className="space-y-5">
              <form onSubmit={handleEnrollParticipant} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    className="form-control text-xs"
                    placeholder="Nombre del participante"
                    value={enrollForm.name}
                    onChange={(e) => setEnrollForm({ ...enrollForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">Correo Electrónico *</label>
                  <input
                    type="email"
                    required
                    className="form-control text-xs"
                    placeholder="correo@ejemplo.com"
                    value={enrollForm.email}
                    onChange={(e) => setEnrollForm({ ...enrollForm, email: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">DNI (Opcional)</label>
                  <input
                    type="text"
                    className="form-control text-xs"
                    placeholder="N° DNI"
                    value={enrollForm.dni}
                    onChange={(e) => setEnrollForm({ ...enrollForm, dni: e.target.value })}
                  />
                </div>
                <button
                  type="submit"
                  disabled={enrolling}
                  className="btn btn-primary text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4" />
                  {enrolling ? 'Matriculando...' : 'Matricular'}
                </button>
              </form>

              <div className="overflow-x-auto border rounded-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b text-slate-700 font-bold">
                      <th className="p-3">Participante</th>
                      <th className="p-3">DNI / Correo</th>
                      <th className="p-3">Progreso</th>
                      <th className="p-3">Nota</th>
                      <th className="p-3">Certificado QR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participants.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-gray-400">
                          Aún no hay participantes matriculados en este curso.
                        </td>
                      </tr>
                    ) : (
                      participants.map((p) => (
                        <tr key={p.enrollment_id} className="border-b border-slate-100">
                          <td className="p-3 font-bold text-slate-800">{p.name}</td>
                          <td className="p-3 text-slate-500">
                            {p.dni ? `DNI: ${p.dni} • ` : ''}
                            {p.email}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2">
                              <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                                <div className="h-full bg-primary" style={{ width: `${p.progress || 0}%` }} />
                              </div>
                              <span className="font-bold">{p.progress || 0}%</span>
                            </div>
                          </td>
                          <td className="p-3 font-bold text-slate-700">{p.score ?? '-'}</td>
                          <td className="p-3">
                            {p.certificate_code ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                <Award className="w-3 h-3" /> {p.certificate_code}
                              </span>
                            ) : (
                              <span className="text-gray-400">Pendiente (100%)</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: REAL-TIME COLLABORATION WALL */}
          {studioTab === 'chat' && (
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 h-72 overflow-y-auto space-y-3">
                {messages.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-12">
                    No hay mensajes aún. Inicia una bienvenida o indicación colaborativa para los participantes.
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
                  placeholder="Escribe un anuncio o respuesta en tiempo real..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                />
                <button type="submit" className="btn btn-primary text-xs font-bold flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5" /> Enviar
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* CREATE ACTIVITY MODAL */}
      {showActivityModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-center items-center z-50 p-4">
          <form
            className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white p-6 rounded-2xl space-y-4"
            onSubmit={handleCreateActivity}
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="font-extrabold text-lg text-gray-800">Nueva Actividad / Cuestionario</h4>
              <button type="button" className="text-xl cursor-pointer" onClick={() => setShowActivityModal(false)}>
                ×
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-gray-700 block mb-1">Título *</label>
                <input
                  type="text"
                  required
                  className="form-control text-xs"
                  value={actForm.title}
                  onChange={(e) => setActForm({ ...actForm, title: e.target.value })}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">Tipo</label>
                <select
                  className="form-control text-xs"
                  value={actForm.type}
                  onChange={(e) => setActForm({ ...actForm, type: e.target.value as any })}
                >
                  <option value="quiz">Cuestionario Autocalificable</option>
                  <option value="task">Tarea Práctica / Entrega</option>
                  <option value="scenario">Escenario Dinámico</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">Puntaje Máximo</label>
                <input
                  type="number"
                  className="form-control text-xs"
                  value={actForm.max_score}
                  onChange={(e) => setActForm({ ...actForm, max_score: parseInt(e.target.value || '20', 10) })}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-gray-700 block mb-1">Consigna / Descripción</label>
                <textarea
                  className="form-control text-xs h-16"
                  value={actForm.description}
                  onChange={(e) => setActForm({ ...actForm, description: e.target.value })}
                />
              </div>
            </div>

            {actForm.type === 'quiz' && (
              <div className="space-y-3 border-t pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-800">Preguntas del Cuestionario</span>
                  <button
                    type="button"
                    className="btn btn-secondary text-[11px] px-2.5 py-1"
                    onClick={() =>
                      setActForm({
                        ...actForm,
                        questions: [...actForm.questions, { prompt: '', options: ['', '', '', ''], correctIndex: 0 }],
                      })
                    }
                  >
                    + Agregar Pregunta
                  </button>
                </div>
                {actForm.questions.map((q, qIdx) => (
                  <div key={qIdx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <input
                      type="text"
                      required
                      placeholder={`Pregunta ${qIdx + 1}`}
                      className="form-control text-xs font-semibold"
                      value={q.prompt}
                      onChange={(e) => {
                        const next = [...actForm.questions];
                        next[qIdx].prompt = e.target.value;
                        setActForm({ ...actForm, questions: next });
                      }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name={`q_correct_${qIdx}`}
                            checked={q.correctIndex === oIdx}
                            onChange={() => {
                              const next = [...actForm.questions];
                              next[qIdx].correctIndex = oIdx;
                              setActForm({ ...actForm, questions: next });
                            }}
                          />
                          <input
                            type="text"
                            required
                            placeholder={`Opción ${oIdx + 1}`}
                            className="form-control text-xs py-1"
                            value={opt}
                            onChange={(e) => {
                              const next = [...actForm.questions];
                              next[qIdx].options[oIdx] = e.target.value;
                              setActForm({ ...actForm, questions: next });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button type="submit" className="btn btn-primary w-full text-xs font-bold py-2.5">
              Publicar Actividad
            </button>
          </form>
        </div>
      )}

      {/* SUBMISSIONS GRADING MODAL */}
      {selectedActivitySubs && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex justify-center items-center z-50 p-4">
          <div className="glass-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center border-b pb-2">
              <h4 className="font-extrabold text-lg text-gray-800">
                Entregas: {selectedActivitySubs.activity.title}
              </h4>
              <button type="button" className="text-xl cursor-pointer" onClick={() => setSelectedActivitySubs(null)}>
                ×
              </button>
            </div>

            {selectedActivitySubs.submissions.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8">No hay entregas registradas aún.</p>
            ) : (
              <div className="space-y-3">
                {selectedActivitySubs.submissions.map((sub) => (
                  <div key={sub.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <strong className="text-slate-900">
                        {sub.user_name} ({sub.user_email})
                      </strong>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                        {sub.status === 'graded' ? `Nota: ${sub.score}` : 'Pendiente de revisión'}
                      </span>
                    </div>
                    {sub.attachment_url && (
                      <a
                        href={sub.attachment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 font-bold hover:underline inline-block"
                      >
                        Ver enlace / archivo adjunto ↗
                      </a>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                      <input
                        type="number"
                        step="0.5"
                        placeholder="Nota"
                        className="form-control text-xs"
                        value={gradeDrafts[sub.id]?.score ?? ''}
                        onChange={(e) =>
                          setGradeDrafts({
                            ...gradeDrafts,
                            [sub.id]: { ...gradeDrafts[sub.id], score: e.target.value },
                          })
                        }
                      />
                      <input
                        type="text"
                        placeholder="Retroalimentación..."
                        className="form-control text-xs sm:col-span-2"
                        value={gradeDrafts[sub.id]?.feedback ?? ''}
                        onChange={(e) =>
                          setGradeDrafts({
                            ...gradeDrafts,
                            [sub.id]: { ...gradeDrafts[sub.id], feedback: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSaveSubmissionGrade(sub.id)}
                        className="btn btn-primary text-[11px] px-3 py-1 flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Guardar Calificación
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
