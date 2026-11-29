import React, { useState, useEffect } from 'react';
import { 
  ShoppingCart, LogOut, Award, Plus, 
  Upload, Search, ArrowRight, TrendingUp, FileDown,
  MessageSquare, Play, Star, CheckCircle, Flame, Phone,
  ChevronLeft, ChevronRight, ShieldCheck, Sparkles, Clock, 
  Menu, X
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { jsPDF } from 'jspdf';
import { request } from './services/api';
import { TeacherVeloxDashboard } from './components/velox/TeacherVeloxDashboard';
import { AdminUsersVelox } from './components/velox/AdminUsersVelox';
import { AdminLandingEditor } from './components/admin/AdminLandingEditor';
import { AdminResourcesManager } from './components/admin/AdminResourcesManager';
import { DEFAULT_LANDING_CONFIG, type LandingConfig } from './components/admin/landingConfig';
import { NovaClassworkManager } from './components/nova/NovaClassworkManager';
import { CartCheckoutView } from './components/shop/CartCheckoutView';
import { AdminOrdersManager } from './components/shop/AdminOrdersManager';
import { UserOrdersSection } from './components/shop/UserOrdersSection';
import {
  ProductDetailModal,
  type DetailModalProduct,
  type BookDetailItem,
  type CourseDetailItem,
} from './components/shop/ProductDetailModal';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';
import { uiDialog } from './components/ui/DialogProvider';
import type { CartItem, OrderRecord } from './components/shop/types';

// Interface types
interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  document_type?: string;
  document_number?: string;
  grade?: number;
  section?: string;
  institution_id?: string;
  institution_name?: string;
  specialty?: string;
  is_institutional?: boolean;
}

interface Book {
  id: string;
  title: string;
  subtitle: string;
  grade: number;
  description: string;
  author: string;
  isbn: string;
  digital_price: number;
  physical_price: number;
  stock: number;
  cover_url: string;
  status: string;
}

export default function App() {
  // Navigation State
  const [currentView, setCurrentView] = useState<'landing' | 'catalog' | 'cart' | 'checkout' | 'verify-cert' | 'dashboard'>('landing');
  const [activeHeaderNav, setActiveHeaderNav] = useState<'inicio' | 'cursos' | 'libros' | 'simulacros' | 'certificados' | 'testimonios' | 'ayuda'>('inicio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedProgramFilter, setSelectedProgramFilter] = useState<'todos' | 'ascenso' | 'nombramiento' | 'directivos' | 'secundaria'>('todos');
  const [vibrantCarouselIndex, setVibrantCarouselIndex] = useState(0);
  
  // Landing Page Interactive State
  const [waInteractions, setWaInteractions] = useState(() => parseInt(localStorage.getItem('wa_interactions') || '387'));
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'bot' | 'user', text: string }>>([
    { sender: 'bot', text: '¡Hola! Bienvenido a la Colección Creciendo Juntos. ¿En qué podemos ayudarte hoy? 😊' }
  ]);
  const [activeReelIndex, setActiveReelIndex] = useState<number | null>(null);
  
  const handleChatOption = (option: string, reply: string) => {
    setChatMessages(prev => [...prev, { sender: 'user', text: option }]);
    setTimeout(() => {
      setChatMessages(prev => [...prev, { sender: 'bot', text: reply }]);
    }, 600);
  };

  const handleWaClick = () => {
    const newCount = waInteractions + 1;
    setWaInteractions(newCount);
    localStorage.setItem('wa_interactions', newCount.toString());
    window.open('https://wa.me/51999999999?text=Hola,%20deseo%20información%20sobre%20la%20Colección%20Creciendo%20Juntos', '_blank');
  };
  
  // Auth State
  const [user, setUser] = useState<UserData | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('cj_token'));
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [registerForm, setRegisterForm] = useState<{ name: string; email: string; password: string; role: string; avatar_url?: string }>({ name: '', email: '', password: '', role: 'docente', avatar_url: '' });

  // Catalog State
  const [books, setBooks] = useState<Book[]>([]);
  const [filterGrade, setFilterGrade] = useState<number | null>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [courseSearch, setCourseSearch] = useState('');

  // Tab Navigation States
  const [adminTab, setAdminTab] = useState<'metrics' | 'books' | 'orders' | 'courses' | 'templates' | 'users' | 'resources' | 'landing_cms' | 'audit'>('metrics');
  const [landingConfig, setLandingConfig] = useState<LandingConfig>(() => {
    try {
      const cached = localStorage.getItem('creciendo_landing_config');
      if (cached) return { ...DEFAULT_LANDING_CONFIG, ...JSON.parse(cached) };
    } catch {
      // ignore
    }
    return DEFAULT_LANDING_CONFIG;
  });

  // Cart State (persisted in localStorage)
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('cj_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [detailProduct, setDetailProduct] = useState<DetailModalProduct | null>(null);
  const [cartToast, setCartToast] = useState<string | null>(null);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);

  const showCartToast = (message: string) => {
    setCartToast(message);
    setTimeout(() => {
      setCartToast((prev) => (prev === message ? null : prev));
    }, 4000);
  };

  useEffect(() => {
    try {
      localStorage.setItem('cj_cart', JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  // Dashboard & Operations State
  const [dashMetrics, setDashMetrics] = useState<any>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [myOrdersList, setMyOrdersList] = useState<OrderRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [currentClassroom, setCurrentClassroom] = useState<any>(null);
  const [studentProgress, setStudentProgress] = useState<any[]>([]);
  const [showCreateClassroom, setShowCreateClassroom] = useState(false);
  const [classroomForm, setClassroomForm] = useState<{ name: string; grade: string; section: string; academic_year: string; banner_url?: string }>({ name: '', grade: '1', section: 'A', academic_year: '2026', banner_url: '' });
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [studentForm, setStudentForm] = useState<{ name: string; email: string; document_number: string; avatar_url?: string }>({ name: '', email: '', document_number: '', avatar_url: '' });
  const [showImportStudents, setShowImportStudents] = useState(false);
  const [importText, setImportText] = useState('');
  const [importedCreds, setImportedCreds] = useState<any[]>([]);
  
  // Evaluation & Certificate State
  const [studentEnrollments, setStudentEnrollments] = useState<any[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<any>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifiedCert, setVerifiedCert] = useState<any>(null);

  // --- NEW WORKSPACE STATES FOR EXTENDED FEATURES ---
  // Certificate Template Configuration
  const [certTemplate, setCertTemplate] = useState({
    borderColor: '#1a56db',
    primaryColor: '#1a56db',
    accentColor: '#d09a0a',
    titleText: 'CERTIFICADO DE PARTICIPACIÓN',
    footerText: 'Validado en tiempo real a través de la red perimetral de Cloudflare Pages & Supabase.'
  });

  // Book CRUD Modal State
  const [showBookModal, setShowBookModal] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookForm, setBookForm] = useState({
    title: '', subtitle: '', grade: 1, description: '', author: '', isbn: '',
    digital_price: 0, physical_price: 0, stock: 0, cover_url: '', status: 'published'
  });

  // Course CRUD Modal State
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any | null>(null);
  const [courseForm, setCourseForm] = useState({
    title: '', description: '', price: 0, duration_hours: 120, cover_url: '',
    minimum_score: 14, progress_required: 100, status: 'published'
  });

  // Curriculum Modules & Lessons Creation State
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [moduleForm, setModuleForm] = useState<{ title: string; sort_order: number; image_url?: string }>({ title: '', sort_order: 1, image_url: '' });
  const [showLessonModal, setShowLessonModal] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    title: '', description: '', content_type: 'video', content_url: '', content_body: '', sort_order: 1
  });
  const [activeModuleForLesson, setActiveModuleForLesson] = useState<string | null>(null);
  const [activeLessonToView, setActiveLessonToView] = useState<any | null>(null);

  // Classroom tabs for Docente
  const [classroomTab, setClassroomTab] = useState<'students' | 'materials' | 'assessments' | 'grading'>('students');

  // Teacher assessments list and creation
  const [classroomAssessments, setClassroomAssessments] = useState<any[]>([]);
  const [showCreateAssessment, setShowCreateAssessment] = useState(false);
  const [assessmentForm, setAssessmentForm] = useState<{ title: string; type: string; startAt: string; endAt: string; maxScore: number; questions: any[]; image_url?: string }>({
    title: '', type: 'quiz', startAt: '', endAt: '', maxScore: 20,
    questions: [] as any[], image_url: ''
  });
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState('multiple_choice');
  const [newQuestionOptions, setNewQuestionOptions] = useState(['', '', '', '']);
  const [newQuestionCorrect, setNewQuestionCorrect] = useState('0');

  // Submissions and grading state for Docente
  const [selectedAssessmentForGrading, setSelectedAssessmentForGrading] = useState<any>(null);
  const [submissionsList, setSubmissionsList] = useState<any[]>([]);
  const [gradingSubmission, setGradingSubmission] = useState<any>(null);
  const [gradingForm, setGradingForm] = useState({ score: 14, feedback: '' });

  // Student active assessments
  const [studentAssessments, setStudentAssessments] = useState<any[]>([]);
  const [activeAssessmentForStudent, setActiveAssessmentForStudent] = useState<any>(null);
  const [studentAnswers, setStudentAnswers] = useState<Record<string, string>>({});

  // Load Initial Data
  useEffect(() => {
    fetchBooks();
    fetchCourses();
    request('/site-config').then((res) => {
      if (res.success && res.data) {
        const merged = { ...DEFAULT_LANDING_CONFIG, ...res.data };
        setLandingConfig(merged);
        localStorage.setItem('creciendo_landing_config', JSON.stringify(merged));
      }
    }).catch(() => {});
    if (token) {
      fetchCurrentUser();
    }
  }, [token]);

  // Sync operations when user/role changes
  useEffect(() => {
    if (user) {
      fetchMyOrders();
      if (user.role === 'admin' || user.role === 'super_admin') {
        fetchAdminMetrics();
        fetchAdminOrders();
        fetchAuditLogs();
      } else if (user.role === 'docente' && user.is_institutional) {
        fetchTeacherClassrooms();
      } else {
        fetchStudentCourses();
        if (user.role === 'estudiante' && user.is_institutional) {
          fetchStudentAssessmentsList();
        }
      }
    } else {
      setMyOrdersList([]);
    }
  }, [user]);

  const fetchCurrentUser = async () => {
    const res = await request('/auth/me');
    if (res.success && res.data) {
      setUser(res.data);
    } else {
      handleLogout();
    }
  };

  const fetchBooks = async () => {
    const res = await request('/books');
    if (res.success && res.data) {
      setBooks(res.data);
    }
  };

  const fetchCourses = async () => {
    const res = await request('/courses');
    if (res.success && res.data) {
      setCourses(res.data);
    }
  };

  const fetchAdminMetrics = async () => {
    const res = await request('/admin/metrics');
    if (res.success && res.data) {
      setDashMetrics(res.data);
    }
  };

  const fetchAdminOrders = async () => {
    const res = await request('/admin/orders');
    if (res.success && res.data) {
      setOrders(res.data);
    }
  };

  const fetchMyOrders = async () => {
    const res = await request('/orders/my');
    if (res.success && res.data) {
      setMyOrdersList(res.data);
    }
  };

  const fetchAuditLogs = async () => {
    const res = await request('/admin/audit-logs');
    if (res.success && res.data) {
      setAuditLogs(res.data);
    }
  };

  const fetchTeacherClassrooms = async () => {
    const res = await request('/teacher/classrooms');
    if (res.success && res.data) {
      setClassrooms(res.data);
    }
  };

  const fetchStudentCourses = async () => {
    const res = await request('/student/courses');
    if (res.success && res.data) {
      setStudentEnrollments(res.data);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await request('/auth/login', 'POST', loginForm);
    if (res.success && res.data) {
      localStorage.setItem('cj_token', res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
      setShowAuthModal(false);
      setCurrentView('dashboard');
    } else {
      uiDialog.alert({ title: 'Error de acceso', message: res.error?.message || 'Error al iniciar sesión.', variant: 'error' });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await request('/auth/register', 'POST', registerForm);
    if (res.success) {
      await uiDialog.alert({
        title: '¡Registro Exitoso!',
        message: 'Tu cuenta fue creada correctamente. Ya puedes iniciar sesión.',
        variant: 'success',
      });
      setAuthMode('login');
    } else {
      uiDialog.alert({ title: 'No se pudo registrar', message: res.error?.message || 'Error al registrarse.', variant: 'error' });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('cj_token');
    setToken(null);
    setUser(null);
    setCurrentView('landing');
  };

  const handleVerifyCert = async (code: string) => {
    const res = await request(`/certificates/verify/${code}`);
    if (res.success && res.data) {
      setVerifiedCert(res.data);
    } else {
      setVerifiedCert(null);
      uiDialog.alert({ title: 'Certificado no válido', message: 'Certificado no encontrado o inválido.', variant: 'warning' });
    }
  };

  // Cart operations
  const addToCart = (
    book: { id: string; title: string; digital_price: number; physical_price: number; cover_url?: string },
    format: 'digital' | 'physical',
    qty: number = 1,
    goToCart: boolean = false
  ) => {
    const id = `${book.id}_${format}`;
    const price = format === 'digital' ? book.digital_price : book.physical_price;
    const safeQty = format === 'digital' ? 1 : Math.max(1, qty);
    const exists = cart.find(item => item.id === id);

    if (exists) {
      if (format === 'physical') {
        setCart(cart.map(item => item.id === id ? { ...item, quantity: item.quantity + safeQty } : item));
      }
    } else {
      setCart([...cart, {
        id,
        productId: book.id,
        title: `${book.title} (${format === 'digital' ? 'Digital' : 'Físico'})`,
        type: format === 'digital' ? 'book_digital' : 'book_physical',
        price,
        quantity: safeQty,
        cover_url: book.cover_url || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=300&auto=format&fit=crop'
      }]);
    }
    if (goToCart) {
      setCurrentView('cart');
    } else {
      showCartToast(`${book.title} (${format === 'digital' ? 'Digital' : 'Físico'}) agregado al carrito.`);
    }
  };

  const addCourseToCart = (course: any, goToCart: boolean = false) => {
    const exists = cart.find(item => item.id === course.id);
    if (exists) {
      if (goToCart) {
        setCurrentView('cart');
      } else {
        showCartToast('Este curso ya está en su carrito.');
      }
      return;
    }
    setCart([...cart, {
      id: course.id,
      productId: course.id,
      title: course.title,
      type: 'course',
      price: course.price,
      quantity: 1,
      cover_url: course.cover_url || 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=300&auto=format&fit=crop'
    }]);
    if (goToCart) {
      setCurrentView('cart');
    } else {
      showCartToast(`${course.title} agregado al carrito.`);
    }
  };

  const handleUpdateCartQuantity = (itemId: string, delta: number) => {
    setCart(prev =>
      prev
        .map(item => {
          if (item.id !== itemId) return item;
          const nextQty = item.quantity + delta;
          return nextQty > 0 ? { ...item, quantity: nextQty } : null;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleCheckout = async (payload: {
    paymentMethod: 'yape' | 'cash' | 'transfer';
    voucherUrl?: string;
    operationCode?: string;
    extraNotes?: string;
  }) => {
    const items = cart.map(item => ({
      id: item.productId || item.id.replace(/_(digital|physical)$/, ''),
      type: item.type,
      quantity: item.quantity
    }));

    const combinedNotes = [checkoutNotes.trim(), payload.extraNotes].filter(Boolean).join(' | ');
    const orderRes = await request('/orders', 'POST', { items, notes: combinedNotes || undefined });

    if (!orderRes.success || !orderRes.data) {
      uiDialog.alert({
        title: 'No se pudo crear el pedido',
        message: orderRes.error?.message || 'Verifique su sesión e intente nuevamente.',
        variant: 'error',
      });
      return;
    }

    const { orderId, orderCode } = orderRes.data;

    const payRes = await request('/payments/manual', 'POST', {
      orderId,
      method: payload.paymentMethod,
      voucherUrl: payload.voucherUrl,
      operationCode: payload.operationCode
    });

    if (payRes.success) {
      setCart([]);
      setCheckoutNotes('');
      fetchMyOrders();
      if (user && ['admin', 'super_admin'].includes(user.role)) fetchAdminOrders();
      setCurrentView('dashboard');
      await uiDialog.alert({
        title: payload.paymentMethod === 'cash' ? '¡Pedido en Efectivo Registrado!' : '¡Pedido y Comprobante Enviados!',
        message:
          payload.paymentMethod === 'cash'
            ? `Código de pedido: ${orderCode}\nUn administrador confirmará la recepción de tu pago en efectivo.`
            : `Código de pedido: ${orderCode}\nTu comprobante fue enviado con éxito y está en espera de aprobación del administrador.`,
        variant: 'success',
        confirmLabel: 'Ver Mis Pedidos',
      });
    } else {
      uiDialog.alert({
        title: 'Error al registrar pago',
        message: payRes.error?.message || 'El pedido se creó pero hubo un error al registrar el pago.',
        variant: 'error',
      });
    }
  };

  // Docente: Classroom Operations
  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await request('/teacher/classrooms', 'POST', classroomForm);
    if (res.success) {
      fetchTeacherClassrooms();
      setShowCreateClassroom(false);
    }
  };

  const handleSelectClassroom = async (classroom: any) => {
    setCurrentClassroom(classroom);
    const res = await request(`/teacher/classrooms/${classroom.id}/progress`);
    if (res.success && res.data) {
      setStudentProgress(res.data);
    }
    fetchClassroomAssessments(classroom.id);
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await request('/teacher/classrooms/register-student', 'POST', {
      classroomId: currentClassroom.id,
      ...studentForm
    });
    if (res.success && res.data) {
      uiDialog.alert({
        title: 'Estudiante Registrado',
        message: `Usuario y contraseña inicial (DNI): ${res.data.tempPassword}`,
        variant: 'success',
      });
      handleSelectClassroom(currentClassroom);
      setShowAddStudent(false);
    }
  };

  const handleImportStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const studentsList = JSON.parse(importText);
      const res = await request('/teacher/classrooms/import-students', 'POST', {
        classroomId: currentClassroom.id,
        students: studentsList
      });
      if (res.success && res.data) {
        setImportedCreds(res.data);
        handleSelectClassroom(currentClassroom);
      }
    } catch (err) {
      uiDialog.alert({ title: 'Formato inválido', message: 'Formato JSON inválido. Verifique la plantilla.', variant: 'error' });
    }
  };

  // File upload converter with client-side image compression
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (url: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const max_size = 800; // max size in px
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > max_size) {
              height *= max_size / width;
              width = max_size;
            }
          } else {
            if (height > max_size) {
              width *= max_size / height;
              height = max_size;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.75); // compress to JPEG 75% quality
            callback(dataUrl);
          } else {
            if (event.target && typeof event.target.result === 'string') {
              callback(event.target.result);
            }
          }
        };
        if (event.target && typeof event.target.result === 'string') {
          img.src = event.target.result;
        }
      };
      reader.readAsDataURL(file);
    } else {
      // PDF or other documents
      if (file.size > 2 * 1024 * 1024) {
        uiDialog.alert({ title: 'Archivo demasiado grande', message: 'El archivo no debe superar los 2MB.', variant: 'warning' });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          callback(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // --- ADMIN BOOKS CRUD ---
  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingBook ? `/admin/books/${editingBook.id}` : '/admin/books';
    const method = editingBook ? 'PUT' : 'POST';
    const res = await request(url, method, bookForm);
    if (res.success) {
      uiDialog.alert({ title: '¡Guardado!', message: editingBook ? 'Libro actualizado con éxito.' : 'Libro creado con éxito.', variant: 'success' });
      setShowBookModal(false);
      setEditingBook(null);
      fetchBooks();
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al guardar libro.', variant: 'error' });
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    const ok = await uiDialog.confirm({
      title: 'Eliminar libro',
      message: '¿Está seguro de eliminar este libro? Esta acción no se puede deshacer.',
      confirmLabel: 'Sí, eliminar',
      danger: true,
    });
    if (!ok) return;
    const res = await request(`/admin/books/${bookId}`, 'DELETE');
    if (res.success) {
      uiDialog.alert({ title: 'Libro eliminado', message: 'Libro eliminado con éxito.', variant: 'success' });
      fetchBooks();
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al eliminar libro.', variant: 'error' });
    }
  };

  // --- ADMIN COURSES CRUD & CURRICULUM ---
  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const isEditing = editingCourse && editingCourse.id;
    const url = isEditing ? `/admin/courses/${editingCourse.id}` : '/admin/courses';
    const method = isEditing ? 'PUT' : 'POST';
    const res = await request(url, method, courseForm);
    if (res.success) {
      uiDialog.alert({ title: '¡Guardado!', message: isEditing ? 'Curso actualizado con éxito.' : 'Curso registrado con éxito.', variant: 'success' });
      setShowCourseModal(false);
      if (isEditing) {
        // Refresh details
        const details = await request(`/courses/${editingCourse.id}`);
        if (details.success) setEditingCourse(details.data);
      }
      fetchCourses();
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al guardar curso.', variant: 'error' });
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    const ok = await uiDialog.confirm({
      title: 'Eliminar curso',
      message: '¿Está seguro de que desea eliminar este curso por completo? Se eliminarán todas sus unidades, lecciones y matrículas asociadas.',
      confirmLabel: 'Sí, eliminar curso',
      danger: true,
    });
    if (!ok) return;
    const res = await request(`/admin/courses/${courseId}`, 'DELETE');
    if (res.success) {
      uiDialog.alert({ title: 'Curso eliminado', message: 'Curso eliminado con éxito.', variant: 'success' });
      setEditingCourse(null);
      fetchCourses();
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al eliminar el curso.', variant: 'error' });
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    const res = await request(`/admin/courses/${editingCourse.id}/modules`, 'POST', moduleForm);
    if (res.success) {
      uiDialog.alert({ title: '¡Módulo creado!', message: 'Módulo creado con éxito.', variant: 'success' });
      setShowModuleModal(false);
      setModuleForm({ title: '', sort_order: 1 });
      // Reload course details
      const courseDetails = await request(`/courses/${editingCourse.id}`);
      if (courseDetails.success) {
        setEditingCourse(courseDetails.data);
      }
      fetchCourses();
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al crear módulo.', variant: 'error' });
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModuleForLesson || !editingCourse) return;
    const res = await request(`/admin/modules/${activeModuleForLesson}/lessons`, 'POST', lessonForm);
    if (res.success) {
      uiDialog.alert({ title: '¡Lección agregada!', message: 'Lección/Material agregado con éxito.', variant: 'success' });
      setShowLessonModal(false);
      setLessonForm({ title: '', description: '', content_type: 'video', content_url: '', content_body: '', sort_order: 1 });
      // Reload course details
      const courseDetails = await request(`/courses/${editingCourse.id}`);
      if (courseDetails.success) {
        setEditingCourse(courseDetails.data);
      }
      fetchCourses();
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al crear lección.', variant: 'error' });
    }
  };

  // --- TEACHER ASSESSMENTS & GRADING ---
  const fetchClassroomAssessments = async (classroomId: string) => {
    const res = await request(`/classrooms/${classroomId}/assessments`);
    if (res.success && res.data) {
      setClassroomAssessments(res.data);
    }
  };

  const handleCreateAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (assessmentForm.questions.length === 0) {
      uiDialog.alert({ title: 'Faltan preguntas', message: 'Debe agregar al menos una pregunta.', variant: 'warning' });
      return;
    }
    const res = await request('/assessments', 'POST', {
      ...assessmentForm,
      classroomId: currentClassroom.id
    });
    if (res.success) {
      uiDialog.alert({ title: '¡Evaluación asignada!', message: 'Evaluación asignada correctamente al aula.', variant: 'success' });
      setShowCreateAssessment(false);
      setAssessmentForm({ title: '', type: 'quiz', startAt: '', endAt: '', maxScore: 20, questions: [] });
      fetchClassroomAssessments(currentClassroom.id);
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al crear evaluación.', variant: 'error' });
    }
  };

  const addQuestionToForm = () => {
    if (!newQuestionText) return;
    const newQ = {
      text: newQuestionText,
      type: newQuestionType,
      options: newQuestionType === 'multiple_choice' ? newQuestionOptions.filter(o => o !== '') : ['Verdadero', 'Falso'],
      correct_answer: newQuestionCorrect
    };
    setAssessmentForm({
      ...assessmentForm,
      questions: [...assessmentForm.questions, newQ]
    });
    setNewQuestionText('');
    setNewQuestionOptions(['', '', '', '']);
    setNewQuestionCorrect('0');
  };

  // Legacy assessment handlers referenced for Nova migration
  void [showCreateAssessment, setNewQuestionType, studentAssessments, handleCreateAssessment, addQuestionToForm];

  const handleOpenGrading = async (assessmentId: string) => {
    const assessment = classroomAssessments.find(a => a.id === assessmentId);
    setSelectedAssessmentForGrading(assessment);
    const res = await request(`/assessments/${assessmentId}/submissions`);
    if (res.success && res.data) {
      setSubmissionsList(res.data);
      setClassroomTab('grading');
    }
  };

  const handleGradeSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission || !selectedAssessmentForGrading) return;
    const res = await request('/assessments/grade', 'PUT', {
      gradeId: gradingSubmission.id,
      score: parseFloat(gradingForm.score.toString()),
      feedback: gradingForm.feedback
    });
    if (res.success) {
      uiDialog.alert({ title: '¡Calificado!', message: 'Calificación registrada con éxito.', variant: 'success' });
      setGradingSubmission(null);
      handleOpenGrading(selectedAssessmentForGrading.id);
      if (currentClassroom) handleSelectClassroom(currentClassroom);
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al calificar.', variant: 'error' });
    }
  };

  // --- STUDENT ASSESSMENTS ---
  const fetchStudentAssessmentsList = async () => {
    const res = await request('/student/assessments');
    if (res.success && res.data) {
      setStudentAssessments(res.data);
    }
  };

  const handleStudentSubmitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const formatted = Object.entries(studentAnswers).map(([qId, ansText]) => ({
      questionId: qId,
      answerText: ansText
    }));
    const res = await request('/assessments/submit', 'POST', {
      assessmentId: activeAssessmentForStudent.id,
      answers: formatted
    });
    if (res.success) {
      uiDialog.alert({
        title: '¡Evaluación Enviada!',
        message: res.data.score !== null ? `Enviado con éxito. Su calificación automática es: ${res.data.score} / 20` : 'Enviado con éxito. Pendiente de calificación docente.',
        variant: 'success',
      });
      setActiveAssessmentForStudent(null);
      setStudentAnswers({});
      fetchStudentAssessmentsList();
      if (currentClassroom) handleSelectClassroom(currentClassroom);
    } else {
      uiDialog.alert({ title: 'Error', message: res.error?.message || 'Error al enviar respuestas.', variant: 'error' });
    }
  };

  // jsPDF Certificate generation
  // jsPDF Certificate generation matching ACRECERTI (A4 Landscape)
  const downloadPdfCertificate = async (cert: any) => {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    // Cream background
    doc.setFillColor(255, 254, 247);
    doc.rect(0, 0, 297, 210, 'F');

    // --- Corner stripes top-left ---
    doc.setFillColor(11, 90, 117); // teal
    doc.triangle(0, 0, 45, 0, 0, 45, 'F');

    doc.setFillColor(196, 155, 60); // gold
    doc.triangle(0, 45, 0, 52, 52, 0, 'F');
    doc.triangle(0, 45, 45, 0, 52, 0, 'F');

    doc.setFillColor(238, 230, 212); // beige
    doc.triangle(0, 52, 0, 55, 55, 0, 'F');
    doc.triangle(0, 52, 52, 0, 55, 0, 'F');

    // --- Corner stripes bottom-right ---
    doc.setFillColor(11, 90, 117);
    doc.triangle(297, 210, 252, 210, 297, 165, 'F');

    doc.setFillColor(196, 155, 60);
    doc.triangle(297, 165, 297, 158, 245, 210, 'F');
    doc.triangle(297, 165, 252, 210, 245, 210, 'F');

    doc.setFillColor(238, 230, 212);
    doc.triangle(297, 158, 297, 155, 242, 210, 'F');
    doc.triangle(297, 158, 245, 210, 242, 210, 'F');

    // Headers
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(196, 155, 60);
    doc.text('Acreditación y Certificación', 148.5, 28, { align: 'center' });

    doc.setFont('times', 'italic');
    doc.setFontSize(13);
    doc.setTextColor(55, 65, 81);
    doc.text('La Dirección de Acreditación, OTORGA el presente:', 148.5, 38, { align: 'center' });

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(11, 90, 117);
    doc.text('DIPLOMA DE RECONOCIMIENTO', 148.5, 52, { align: 'center' });

    // Participant Name (times italic gold)
    doc.setFont('times', 'italic');
    doc.setFontSize(38);
    doc.setTextColor(196, 155, 60);
    const displayName = cert.student_name || cert.user_name || 'Participante';
    doc.text(displayName, 148.5, 78, { align: 'center' });

    // Gold centered line with diamond ornament
    doc.setDrawColor(196, 155, 60);
    doc.setLineWidth(0.5);
    doc.line(98, 86, 142, 86);
    doc.line(155, 86, 199, 86);
    doc.setFillColor(196, 155, 60);
    doc.triangle(148.5, 84, 146.5, 86, 150.5, 86, 'F');
    doc.triangle(148.5, 88, 146.5, 86, 150.5, 86, 'F');

    // Program label
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(75, 85, 99);
    doc.text('Por haber completado satisfactoriamente el programa de:', 148.5, 98, { align: 'center' });

    // Course Name
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(11, 90, 117);
    doc.text(cert.course_title || 'Capacitación Docente', 148.5, 112, { align: 'center' });

    // Hours & score details
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(75, 85, 99);
    const scoreText = cert.score && cert.score > 0 ? cert.score.toFixed(1) : 'N/A';
    const durationText = cert.hours || 120;
    doc.text(`ha demostrado que cumple satisfactoriamente con los requisitos académicos con una duración`, 148.5, 128, { align: 'center' });
    doc.text(`de ${durationText} horas académicas y obteniendo una calificación de ${scoreText}.`, 148.5, 134, { align: 'center' });

    doc.setFontSize(8.5);
    doc.setTextColor(107, 114, 128);
    doc.text('Acreditado y respaldado oficialmente por ACRECERTI.', 148.5, 146, { align: 'center' });

    const dateStr = cert.issued_at ? new Date(cert.issued_at).toLocaleDateString('es-PE') : new Date().toLocaleDateString('es-PE');
    doc.setFont('Helvetica', 'bold');
    doc.text(`Emitido el: ${dateStr}`, 148.5, 152, { align: 'center' });

    // Signatures lines and titles
    doc.setDrawColor(156, 163, 175);
    doc.setLineWidth(0.3);

    // Left Signature
    doc.line(35, 180, 95, 180);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(31, 41, 55);
    doc.text('Dra. Virna López', 65, 184, { align: 'center' });
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(75, 85, 99);
    doc.text('Presidenta', 65, 188, { align: 'center' });

    // Right Signature
    doc.line(202, 180, 262, 180);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(31, 41, 55);
    doc.text('Nítida Carranza', 232, 184, { align: 'center' });
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(75, 85, 99);
    doc.text('Directora Ejecutiva', 232, 188, { align: 'center' });

    // QR Code Generation
    const code = cert.certificate_code || `CERT-${Date.now().toString().slice(-6)}`;
    const verifyUrl = `${window.location.origin}/verify-cert?code=${code}`;

    try {
      const qrDataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 150;
          canvas.height = 150;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/jpeg'));
          } else {
            reject(new Error('Canvas context error'));
          }
        };
        img.onerror = () => reject(new Error('QR Load error'));
        img.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(verifyUrl)}`;
      });

      doc.addImage(qrDataUrl, 'JPEG', 138.5, 160, 20, 20);
    } catch (qrErr) {
      console.error('Failed to load QR code image in PDF:', qrErr);
      doc.rect(138.5, 160, 20, 20);
      doc.setFontSize(6);
      doc.text('QR CODE', 148.5, 170, { align: 'center' });
    }

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(11, 90, 117);
    doc.text(`N° ACRE-${code.replace(/^CERT-/, '')}`, 148.5, 184, { align: 'center' });

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(156, 163, 175);
    doc.text(`Validar: ${verifyUrl}`, 148.5, 187, { align: 'center' });

    doc.save(`certificado_${code}.pdf`);
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50 text-gray-900">
      {/* TOP UTILITY ANNOUNCEMENT BAR (EDUCADOCENTE STYLE) */}
      <div className="bg-[#004D40] text-teal-100 text-[11px] font-medium py-1.5 px-4 border-b border-teal-900/40">
        <div className="container mx-auto flex flex-col sm:flex-row justify-between items-center gap-1.5">
          <div className="flex items-center gap-2">
            <span className="bg-[#FACC15] text-slate-950 font-black px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wider">{landingConfig.topBadge}</span>
            <span>{landingConfig.topBannerText}</span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="hidden md:inline">🚚 {landingConfig.topShippingText}</span>
            <button onClick={handleWaClick} className="hover:text-yellow-300 transition-colors flex items-center gap-1 cursor-pointer font-bold">
              <Phone className="w-3 h-3 text-emerald-400" /> WhatsApp Oficial
            </button>
            <span className="hidden sm:inline">✉️ {landingConfig.contactEmail}</span>
          </div>
        </div>
      </div>

      {/* HEADER NAVBAR (EDUCAAUGE + EDUCADOCENTE FUSION) */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-sm transition-all">
        <div className="container mx-auto px-4 md:px-6 flex justify-between items-center py-2.5">
          {/* Brand Logo - EducaAuge Red Emblem Style */}
          <div className="flex items-center gap-3 cursor-pointer group select-none" onClick={() => { setCurrentView('landing'); setActiveHeaderNav('inicio'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <div className="w-11 h-11 rounded-full bg-[#E11D48] flex items-center justify-center text-white text-base font-bold shadow-md shadow-rose-500/25 group-hover:scale-105 transition-transform">
              <span className="font-serif">✝</span>
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-widest text-[#E11D48] leading-tight">COLECCIÓN</div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight leading-none">{landingConfig.brandName}</h1>
              <span className="text-[10px] text-slate-500 font-semibold block leading-tight">{landingConfig.brandSubtitle}</span>
            </div>
          </div>

          {/* Navigation Menu (EducaAuge style with red underline indicator) */}
          <nav className="hidden lg:flex items-center gap-7">
            {[
              { id: 'inicio', label: 'Inicio', action: () => { setCurrentView('landing'); setActiveHeaderNav('inicio'); window.scrollTo({ top: 0, behavior: 'smooth' }); } },
              { id: 'cursos', label: 'Cursos', action: () => { setCurrentView('landing'); setActiveHeaderNav('cursos'); setTimeout(() => document.getElementById('programas-preparacion')?.scrollIntoView({ behavior: 'smooth' }), 100); } },
              { id: 'libros', label: 'Cuadernos 1° a 5°', action: () => { setCurrentView('landing'); setActiveHeaderNav('libros'); setTimeout(() => document.getElementById('cuadernos-seccion')?.scrollIntoView({ behavior: 'smooth' }), 100); } },
              { id: 'simulacros', label: 'Simulacros', action: () => { setCurrentView('landing'); setActiveHeaderNav('simulacros'); setTimeout(() => document.getElementById('simulacros-seccion')?.scrollIntoView({ behavior: 'smooth' }), 100); } },
              { id: 'certificados', label: 'Verificar Certificado', action: () => { setCurrentView('verify-cert'); setActiveHeaderNav('certificados'); setVerifiedCert(null); } },
              { id: 'testimonios', label: 'Testimonios', action: () => { setCurrentView('landing'); setActiveHeaderNav('testimonios'); setTimeout(() => document.getElementById('testimonios-seccion')?.scrollIntoView({ behavior: 'smooth' }), 100); } },
              { id: 'ayuda', label: 'Ayuda', action: () => setChatOpen(true) },
            ].map(item => (
              <button
                key={item.id}
                onClick={item.action}
                className={`text-sm font-bold tracking-tight transition-all relative py-1 cursor-pointer ${
                  activeHeaderNav === item.id ? 'text-[#E11D48]' : 'text-slate-700 hover:text-[#E11D48]'
                }`}
              >
                {item.label}
                {activeHeaderNav === item.id && (
                  <span className="absolute bottom-0 left-0 w-full h-[2.5px] bg-[#E11D48] rounded-full animate-fade-in" />
                )}
              </button>
            ))}
          </nav>

          {/* Right Action: Cart + Red Pill "Ingresar a mi aula" Button */}
          <div className="flex items-center gap-4">
            <div className="relative cursor-pointer hover:opacity-80 transition-opacity p-2" onClick={() => setCurrentView('cart')}>
              <ShoppingCart className="w-6 h-6 text-slate-700" />
              {cart.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#E11D48] text-white rounded-full px-1.5 py-0.5 text-3xs font-black shadow-sm animate-pulse">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              )}
            </div>

            {user ? (
              <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                <div className="cursor-pointer flex items-center gap-2" onClick={() => setCurrentView('dashboard')}>
                  <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                    {user.name.charAt(0)}
                  </div>
                  <span className="text-xs font-bold text-slate-800 hidden sm:inline max-w-[100px] truncate">{user.name}</span>
                </div>
                <button className="btn bg-slate-100 hover:bg-slate-200 text-slate-700 p-2 rounded-lg" onClick={handleLogout} title="Cerrar sesión">
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button 
                className="bg-[#E11D48] hover:bg-[#BE123C] text-white px-5 sm:px-6 py-2.5 rounded-full font-black text-xs sm:text-sm shadow-md shadow-rose-500/30 hover:shadow-lg hover:shadow-rose-500/40 transition-all duration-300 transform hover:-translate-y-0.5 cursor-pointer" 
                onClick={() => { setAuthMode('login'); setShowAuthModal(true); }}
              >
                Ingresar a mi aula
              </button>
            )}

            {/* Mobile Menu Button */}
            <button 
              className="lg:hidden p-2 text-slate-700 hover:text-[#E11D48] cursor-pointer" 
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-100 px-6 py-4 space-y-3 shadow-lg">
            <button className="block w-full text-left font-bold text-sm py-2 text-slate-800 hover:text-[#E11D48]" onClick={() => { setCurrentView('landing'); setMobileMenuOpen(false); }}>Inicio</button>
            <button className="block w-full text-left font-bold text-sm py-2 text-slate-800 hover:text-[#E11D48]" onClick={() => { setCurrentView('landing'); setMobileMenuOpen(false); setTimeout(() => document.getElementById('programas-preparacion')?.scrollIntoView({ behavior: 'smooth' }), 100); }}>Cursos y Programas</button>
            <button className="block w-full text-left font-bold text-sm py-2 text-slate-800 hover:text-[#E11D48]" onClick={() => { setCurrentView('landing'); setMobileMenuOpen(false); setTimeout(() => document.getElementById('cuadernos-seccion')?.scrollIntoView({ behavior: 'smooth' }), 100); }}>Cuadernos 1° a 5°</button>
            <button className="block w-full text-left font-bold text-sm py-2 text-slate-800 hover:text-[#E11D48]" onClick={() => { setCurrentView('verify-cert'); setMobileMenuOpen(false); }}>Verificar Certificado</button>
            <button className="block w-full text-left font-bold text-sm py-2 text-slate-800 hover:text-[#E11D48]" onClick={() => { handleWaClick(); setMobileMenuOpen(false); }}>Atención WhatsApp</button>
          </div>
        )}
      </header>

      {/* CORE PAGES ROUTER */}
      <main className="flex-1 py-8">
        <div className="container mx-auto px-4 md:px-6">
          {currentView === 'landing' && (
            <div className="space-y-16 animate-fade-in pb-20">
              
              {/* HERO SECTION - EDUCADOCENTE HEADLINE STYLE */}
              <div className="text-center max-w-4xl mx-auto space-y-4 pt-2">
                <div className="inline-flex items-center gap-2 bg-[#F0FDFA] border border-[#0D9488]/30 text-[#006666] font-extrabold text-xs px-4 py-1.5 rounded-full uppercase tracking-wider shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 text-[#008080]" /> {landingConfig.heroPill}
                </div>
                <h2 className="text-3xl md:text-5xl font-black text-slate-900 leading-[1.15] tracking-tight">
                  {landingConfig.heroTitleStart}<span className="text-[#008080]">{landingConfig.heroTitleHighlight}</span>{landingConfig.heroTitleEnd}
                </h2>
                <p className="text-slate-600 text-base md:text-lg max-w-2xl mx-auto font-normal leading-relaxed">
                  {landingConfig.heroSubtitle}
                </p>
                <div className="inline-block bg-amber-50 border-l-4 border-amber-400 px-4 py-2 rounded-r-xl text-slate-700 text-xs italic font-medium">
                  {landingConfig.heroQuote} — {landingConfig.heroQuoteAuthor}
                </div>
                <div className="flex flex-wrap justify-center gap-4 pt-2">
                  <button 
                    onClick={() => { setTimeout(() => document.getElementById('programas-preparacion')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
                    className="bg-[#E11D48] hover:bg-[#BE123C] text-white px-8 py-3.5 rounded-full font-black text-sm shadow-lg shadow-rose-500/25 hover:shadow-xl hover:shadow-rose-500/35 transition-all transform hover:-translate-y-0.5 cursor-pointer flex items-center gap-2"
                  >
                    {landingConfig.ctaPrimaryText} <ArrowRight className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => { setAuthMode('register'); setShowAuthModal(true); }}
                    className="bg-[#008080] hover:bg-[#006666] text-white px-8 py-3.5 rounded-full font-black text-sm shadow-lg shadow-teal-700/25 hover:shadow-xl transition-all transform hover:-translate-y-0.5 cursor-pointer"
                  >
                    {landingConfig.ctaSecondaryText}
                  </button>
                  <button 
                    onClick={() => { setTimeout(() => document.getElementById('cuadernos-seccion')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
                    className="bg-white border-2 border-slate-300 hover:border-slate-400 text-slate-800 px-7 py-3 rounded-full font-black text-sm hover:bg-slate-50 transition-all cursor-pointer"
                  >
                    {landingConfig.ctaTertiaryText}
                  </button>
                </div>
              </div>

              {/* 3D VIBRANT PROGRAM CARDS CAROUSEL (EDUCADOCENTE MIRROR) */}
              <div className="relative py-2">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Programas Especializados</h3>
                    <p className="text-xs text-slate-500">Formación continua certificada para docentes de religión y educación cívica.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => setVibrantCarouselIndex(prev => Math.max(0, prev - 1))}
                      className="w-10 h-10 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white flex items-center justify-center shadow-md hover:scale-105 transition-all cursor-pointer"
                      title="Anterior"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                    <button 
                      onClick={() => setVibrantCarouselIndex(prev => Math.min(3, prev + 1))}
                      className="w-10 h-10 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white flex items-center justify-center shadow-md hover:scale-105 transition-all cursor-pointer"
                      title="Siguiente"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </div>
                </div>

                {/* 4 Glossy 3D Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {[
                    {
                      id: 'ascenso',
                      gradient: 'from-[#FF6B00] via-[#FF5400] to-[#E63946]',
                      icon: '📊',
                      title: 'ASCENSO DE ESCALA',
                      badge: '¡INICIA AHORA!',
                      desc: 'Preparación integral para la escala magisterial con casuística real.',
                      linkText: 'Ver programa'
                    },
                    {
                      id: 'nombramiento',
                      gradient: 'from-[#7928CA] via-[#8B5CF6] to-[#6366F1]',
                      icon: '📜',
                      title: 'NOMBRAMIENTO DOCENTE',
                      badge: '¡INICIA AHORA!',
                      desc: 'Alcanza tu plaza docente 2026-2027 con simulacros y asesoría especializada.',
                      linkText: 'Ver programa'
                    },
                    {
                      id: 'capacitacion',
                      gradient: 'from-[#06B6D4] via-[#0D9488] to-[#047857]',
                      icon: '📖',
                      title: 'CAPACITACIÓN ENLA 2026',
                      badge: '¡INICIA AHORA!',
                      desc: 'Didáctica, ética y aula virtual interactiva con 120 horas pedagógicas.',
                      linkText: 'Ver programa'
                    },
                    {
                      id: 'autoria',
                      gradient: 'from-[#F59E0B] via-[#D97706] to-[#B45309]',
                      icon: '📚',
                      title: 'AUTORÍA DE LIBRO Y CUADERNOS',
                      badge: '¡INICIA AHORA!',
                      desc: 'Cuadernos de trabajo estructurados de 1° a 5° para el docente y alumno.',
                      linkText: 'Ver programa'
                    }
                  ].map((card, idx) => (
                    <div 
                      key={card.id} 
                      className={`group relative flex flex-col justify-between rounded-3xl p-6 shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 overflow-hidden text-white bg-gradient-to-b ${card.gradient} ${vibrantCarouselIndex === idx ? 'ring-4 ring-yellow-400/80 shadow-2xl scale-[1.02]' : 'opacity-95'}`}
                    >
                      {/* Shimmer light bubble */}
                      <div className="absolute -top-12 -right-12 w-32 h-32 bg-white/20 rounded-full blur-2xl group-hover:scale-150 transition-transform"></div>

                      <div className="relative z-10 flex flex-col items-center text-center space-y-3">
                        <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl shadow-inner border border-white/30 group-hover:scale-110 transition-transform">
                          {card.icon}
                        </div>
                        <h4 className="font-black text-xl leading-tight tracking-tight text-white drop-shadow-sm min-h-[50px] flex items-center justify-center">
                          {card.title}
                        </h4>
                        <span className="inline-block bg-[#FACC15] text-slate-950 font-black text-[11px] px-3.5 py-1 rounded-full uppercase tracking-wider shadow-sm">
                          {card.badge}
                        </span>
                        <p className="text-xs text-white/95 font-medium leading-relaxed line-clamp-2">
                          {card.desc}
                        </p>
                      </div>

                      <div className="relative z-10 mt-6 pt-2 flex justify-center">
                        <button 
                          onClick={() => { setCurrentView('catalog'); setTimeout(() => document.getElementById('seccion-capacitaciones')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
                          className="bg-[#008080] hover:bg-[#006666] text-white px-7 py-2.5 rounded-full text-xs font-black shadow-md hover:shadow-lg transition-all transform group-hover:scale-105 border border-teal-300/30 cursor-pointer"
                        >
                          {card.linkText}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination indicator dots */}
                <div className="flex justify-center items-center gap-2 mt-5">
                  {[0, 1, 2, 3].map((dot) => (
                    <button
                      key={dot}
                      onClick={() => setVibrantCarouselIndex(dot)}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        vibrantCarouselIndex === dot ? 'w-8 bg-[#008080]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                      }`}
                      aria-label={`Slide ${dot + 1}`}
                    />
                  ))}
                </div>
              </div>

              {/* PROGRAMAS DE PREPARACIÓN (EDUCAAUGE MIRROR) */}
              <div id="programas-preparacion" className="space-y-6 pt-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3 border-b border-slate-200/80 pb-4">
                  <div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Programas de Preparación</h3>
                    <p className="text-slate-500 text-sm font-medium mt-1">
                      Nombramiento · Ascenso · Directivos · Cuadernos de Secundaria · 9 opciones
                    </p>
                  </div>
                  <button 
                    onClick={() => setCurrentView('catalog')}
                    className="px-5 py-2 rounded-full border border-slate-300 text-slate-700 text-xs font-bold hover:border-[#E11D48] hover:text-[#E11D48] hover:bg-rose-50 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    Ver todos (9) <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Filter Pills Bar (EducaAuge style) */}
                <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                  {[
                    { id: 'todos', label: 'Todos' },
                    { id: 'ascenso', label: 'Ascenso de Escala Magisterial' },
                    { id: 'nombramiento', label: 'Nombramiento Docente' },
                    { id: 'directivos', label: 'Directivos y Especialistas' },
                    { id: 'secundaria', label: 'Cuadernos 1° a 5°' }
                  ].map(pill => (
                    <button
                      key={pill.id}
                      onClick={() => setSelectedProgramFilter(pill.id as any)}
                      className={`px-5 py-2 rounded-full text-xs md:text-sm font-bold shrink-0 transition-all cursor-pointer ${
                        selectedProgramFilter === pill.id
                          ? 'bg-[#E11D48] text-white shadow-md shadow-rose-500/25 border border-[#E11D48]'
                          : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>

                {/* Course Cards Grid (EducaAuge visual design) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[
                    {
                      badge: 'INTENSIVO',
                      badgeBg: 'bg-[#F59E0B] text-slate-950',
                      category: 'ascenso',
                      img: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?q=80&w=400&auto=format&fit=crop',
                      title: 'Maratón Final – Ascenso 2026',
                      desc: '¡Refuerza tus conocimientos y llega mejor preparado a tu evaluación con simulacros tipo MINEDU y resolución de casuísticas!',
                      hours: '120 Horas',
                      price: 120.00
                    },
                    {
                      badge: 'ASCENSO',
                      badgeBg: 'bg-[#10B981] text-white',
                      category: 'ascenso',
                      img: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=400&auto=format&fit=crop',
                      title: 'Capacitación Metodológica en Educación Religiosa',
                      desc: 'Estrategias innovadoras de enseñanza, dinámicas de grupo y uso de cuadernos de trabajo interactivos en el aula.',
                      hours: '120 Horas Pedagógicas',
                      price: 150.00
                    },
                    {
                      badge: 'NOMBRAMIENTO',
                      badgeBg: 'bg-[#EC4899] text-white',
                      category: 'nombramiento',
                      img: 'https://images.unsplash.com/photo-1544717305-2782549b5136?q=80&w=400&auto=format&fit=crop',
                      title: 'Nombramiento Docente 2026 – 2027',
                      desc: 'Fortalece tus competencias pedagógicas para alcanzar tu plaza docente con clases en vivo y materiales actualizados.',
                      hours: '200 Horas',
                      price: 180.00
                    }
                  ]
                  .filter(item => selectedProgramFilter === 'todos' || item.category === selectedProgramFilter)
                  .map((item, idx) => {
                    const matchedCourse =
                      courses.find(c => c.title.toLowerCase().includes(item.title.split(' ')[0].toLowerCase())) ||
                      courses[idx];
                    const openCourseModal = () => {
                      const detail: CourseDetailItem = {
                        kind: 'course',
                        id: matchedCourse?.id || `program_${idx}`,
                        title: matchedCourse?.title || item.title,
                        description: matchedCourse?.description || item.desc,
                        price: matchedCourse?.price ?? item.price,
                        duration_hours: matchedCourse?.duration_hours ?? (parseInt(item.hours, 10) || 120),
                        cover_url: matchedCourse?.cover_url || item.img,
                        badge: item.badge,
                        minimum_score: matchedCourse?.minimum_score,
                      };
                      setDetailProduct(detail);
                    };
                    return (
                    <div
                      key={idx}
                      onClick={openCourseModal}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1.5 group flex flex-col justify-between cursor-pointer"
                    >
                      <div>
                        <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                          <span className={`absolute top-3 left-3 z-10 font-black text-[10px] px-3 py-1 rounded-md uppercase tracking-wider shadow-sm ${item.badgeBg}`}>
                            {item.badge}
                          </span>
                          <img
                            src={item.img}
                            alt={item.title}
                            onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=400&auto=format&fit=crop'; }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent"></div>
                        </div>
                        <div className="p-5 space-y-3">
                          <h4 className="font-extrabold text-lg text-slate-900 leading-snug group-hover:text-[#E11D48] transition-colors">
                            {item.title}
                          </h4>
                          <p className="text-xs text-slate-500 font-normal leading-relaxed line-clamp-2">
                            {item.desc}
                          </p>
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                            <Clock className="w-3.5 h-3.5 text-[#008080]" />
                            <span>{item.hours}</span>
                            <span>•</span>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Certificado QR</span>
                          </div>
                        </div>
                      </div>
                      <div className="p-5 pt-0 border-t border-slate-100 flex items-center justify-between mt-3">
                        <div className="text-lg font-black text-slate-900">
                          S/. {item.price.toFixed(2)}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openCourseModal();
                          }}
                          className="bg-[#E11D48] hover:bg-[#BE123C] text-white px-5 py-2 rounded-full text-xs font-black shadow-md hover:shadow-lg transition-all cursor-pointer"
                        >
                          Inscribirme
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
              </div>

              {/* AMAZON-STYLE WORKBOOKS SHOWCASE RIBBON (1° A 5° SECUNDARIA) */}
              <div id="cuadernos-seccion" className="space-y-6 pt-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 uppercase tracking-widest">
                      <Flame className="w-4 h-4 fill-amber-500 text-amber-500" /> Cuadernos de Trabajo Escolar
                    </div>
                    <h3 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Colección Creciendo Juntos por Grados</h3>
                    <p className="text-slate-500 text-sm">Doctrina, actividades prácticas y autoevaluación de 1° a 5° de secundaria.</p>
                  </div>
                  <button 
                    onClick={() => { setCurrentView('catalog'); setTimeout(() => document.getElementById('seccion-libros')?.scrollIntoView({ behavior: 'smooth' }), 100); }}
                    className="text-xs font-bold text-[#E11D48] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Ver catálogo completo <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Amazon Cards Ribbon */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
                  {[
                    { grade: 1, headerColor: 'bg-rose-600', title: '1° de Secundaria', verse: '"Dios creó los Cielos..." (Gén 1,1)', img: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=300&auto=format&fit=crop', digital: 35, physical: 65, discount: '-16%' },
                    { grade: 2, headerColor: 'bg-indigo-600', title: '2° de Secundaria', verse: '"Ustedes son mis amigos..." (Jn 15,14)', img: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?q=80&w=300&auto=format&fit=crop', digital: 35, physical: 65, discount: '-12%' },
                    { grade: 3, headerColor: 'bg-teal-600', title: '3° de Secundaria', verse: '"Que todos sean uno..." (Jn 17,21)', img: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?q=80&w=300&auto=format&fit=crop', digital: 40, physical: 70, discount: 'PROMO' },
                    { grade: 4, headerColor: 'bg-cyan-700', title: '4° de Secundaria', verse: '"Ven y sígueme" (Lc 5,27)', img: 'https://images.unsplash.com/photo-1509021436665-8f07dbf5bf1d?q=80&w=300&auto=format&fit=crop', digital: 40, physical: 70, discount: 'PROMO' },
                    { grade: 5, headerColor: 'bg-amber-600', title: '5° de Secundaria', verse: '"Ustedes son sal..." (Mt 5,13)', img: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=300&auto=format&fit=crop', digital: 45, physical: 75, discount: 'PROMO' }
                  ].map(b => {
                    const found = books.find(item => item.grade === b.grade);
                    const openBookModal = () => {
                      const detail: BookDetailItem = {
                        kind: 'book',
                        id: found?.id || `book_grade_${b.grade}`,
                        title: found?.title || b.title,
                        subtitle: found?.subtitle || b.verse,
                        grade: b.grade,
                        description: found?.description,
                        author: found?.author,
                        isbn: found?.isbn,
                        digital_price: found?.digital_price ?? b.digital,
                        physical_price: found?.physical_price ?? b.physical,
                        stock: found?.stock,
                        cover_url: found?.cover_url || b.img,
                      };
                      setDetailProduct(detail);
                    };
                    return (
                    <div
                      key={b.grade}
                      onClick={openBookModal}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1.5 flex flex-col justify-between group cursor-pointer"
                    >
                      <div>
                        {/* Header ribbon */}
                        <div className={`${b.headerColor} text-white px-3 py-1.5 flex justify-between items-center text-[11px] font-black tracking-wide`}>
                          <span>{b.title}</span>
                          <span className="bg-yellow-400 text-slate-900 px-1.5 py-0.2 rounded text-[9px] font-extrabold">{b.discount}</span>
                        </div>
                        
                        {/* Cover with delivery gratis tag */}
                        <div className="relative h-44 w-full overflow-hidden bg-slate-50">
                          <span className="absolute top-2 right-2 bg-yellow-400 text-slate-950 text-[9px] font-black px-2 py-0.5 rounded-full z-10 shadow-sm">
                            DELIVERY GRATIS
                          </span>
                          <img
                            src={b.img}
                            alt={b.title}
                            onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=300&auto=format&fit=crop'; }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>

                        <div className="p-3.5 space-y-1.5">
                          <h5 className="font-extrabold text-sm text-slate-900 leading-snug group-hover:text-[#E11D48] transition-colors">{b.title}</h5>
                          <p className="text-[11px] text-amber-700 italic font-semibold line-clamp-1">{b.verse}</p>
                          <div className="flex justify-between items-center text-xs pt-1 border-t border-slate-100">
                            <div>
                              <span className="text-[9px] text-slate-400 block">Digital</span>
                              <span className="font-black text-[#E11D48]">S/. {b.digital.toFixed(2)}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] text-slate-400 block">Físico</span>
                              <span className="font-black text-slate-700">S/. {b.physical.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-3 pt-0 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (found) addToCart(found, 'digital');
                            else openBookModal();
                          }}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold py-1.5 rounded-lg text-center cursor-pointer transition-colors"
                        >
                          DIGITAL
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (found) addToCart(found, 'physical');
                            else openBookModal();
                          }}
                          className="bg-yellow-400 hover:bg-yellow-500 text-slate-950 text-[10px] font-black py-1.5 rounded-lg text-center cursor-pointer transition-colors"
                        >
                          FÍSICO
                        </button>
                      </div>
                    </div>
                  );
                  })}
                </div>
              </div>

              {/* SIMULACROS & BANNER INTERACTIVO (COMPACTO CON COLORES SÓLIDOS Y CONTRASTE NATURAL) */}
              <div id="simulacros-seccion" className="max-w-5xl mx-auto bg-[#0B3B49] text-white rounded-2xl p-5 md:p-7 shadow-md border border-[#135466]">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="inline-flex items-center gap-1.5 bg-[#FACC15] text-slate-950 font-black text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider">
                      <Sparkles className="w-3 h-3" /> {landingConfig.simulacroBadge}
                    </div>
                    <h3 className="text-xl md:text-2xl font-black text-white leading-snug tracking-tight">
                      {landingConfig.simulacroTitle}
                    </h3>
                    <p className="text-teal-100 text-xs md:text-sm leading-relaxed">
                      {landingConfig.simulacroDesc}
                    </p>
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-white pt-1 font-medium">
                      <li className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-[#34D399] shrink-0" /> {landingConfig.simulacroFeat1}</li>
                      <li className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-[#34D399] shrink-0" /> {landingConfig.simulacroFeat2}</li>
                      <li className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-[#34D399] shrink-0" /> {landingConfig.simulacroFeat3}</li>
                      <li className="flex items-center gap-1.5"><CheckCircle className="w-3.5 h-3.5 text-[#34D399] shrink-0" /> {landingConfig.simulacroFeat4}</li>
                    </ul>
                    <div className="pt-2">
                      <button 
                        onClick={() => { setAuthMode('register'); setShowAuthModal(true); }}
                        className="bg-[#FACC15] hover:bg-[#EAB308] text-slate-950 px-6 py-2.5 rounded-xl font-black text-xs shadow-sm transition-all cursor-pointer inline-flex items-center gap-2"
                      >
                        {landingConfig.simulacroButton} <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Tarjeta lateral compacta con contraste sólido natural */}
                  <div className="lg:col-span-5 bg-white text-slate-900 rounded-xl p-4 shadow-sm border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#008080] bg-teal-50 px-2 py-0.5 rounded">
                        {landingConfig.simulacroCardBadge}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">{landingConfig.simulacroCardTag}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="block text-sm font-black text-slate-900">{landingConfig.simulacroMetric1Val}</span>
                        <span className="text-[9px] font-bold text-slate-500 uppercase">{landingConfig.simulacroMetric1Lbl}</span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="block text-sm font-black text-[#008080]">{landingConfig.simulacroMetric2Val}</span>
                        <span className="text-[9px] font-bold text-slate-500 uppercase">{landingConfig.simulacroMetric2Lbl}</span>
                      </div>
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                        <span className="block text-sm font-black text-[#E11D48]">{landingConfig.simulacroMetric3Val}</span>
                        <span className="text-[9px] font-bold text-slate-500 uppercase">{landingConfig.simulacroMetric3Lbl}</span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-slate-600">
                        <span>{landingConfig.simulacroProgressLabel}</span>
                        <span className="text-[#008080]">{landingConfig.simulacroProgressText}</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-[#008080] rounded-full transition-all" style={{ width: `${landingConfig.simulacroProgressPct ?? 94}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* REELS / VIDEO CLIPS INTERACTIVOS (COMPACTO, DINÁMICO Y PROFESIONAL - EDITABLE POR ADMIN) */}
              <div className="max-w-5xl mx-auto space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-[#E11D48]">Galería Multimedia</span>
                    <h3 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                      {landingConfig.experienceTitle || 'Experiencia Creciendo Juntos en Acción'}
                    </h3>
                  </div>
                  <p className="text-slate-500 text-xs max-w-sm">
                    {landingConfig.experienceSubtitle || 'Fragmentos breves de nuestras sesiones dinámicas y testimonios reales.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {(landingConfig.experienceVideos?.length ? landingConfig.experienceVideos : DEFAULT_LANDING_CONFIG.experienceVideos).map((reel, index) => {
                    const ytMatch = (reel.videoUrl || '').match(/^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/);
                    const ytId = ytMatch && ytMatch[2] && ytMatch[2].length === 11 ? ytMatch[2] : null;
                    const thumbSrc = reel.bg || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=500&auto=format&fit=crop');
                    return (
                      <div
                        key={reel.id || index}
                        onClick={() => setActiveReelIndex(index)}
                        className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-[#008080] transition-all duration-300 cursor-pointer flex flex-col"
                      >
                        <div className="relative h-40 overflow-hidden bg-slate-900">
                          <img
                            src={thumbSrc}
                            alt={reel.title}
                            className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-slate-950/30 group-hover:bg-slate-950/15 transition-colors"></div>
                          <span className="absolute top-2.5 left-2.5 bg-[#004D40] text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md">
                            {reel.tag}
                          </span>
                          <span className="absolute top-2.5 right-2.5 bg-slate-950/80 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                            {reel.duration} min
                          </span>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-11 h-11 bg-[#E11D48] group-hover:bg-[#BE123C] text-white rounded-full flex items-center justify-center shadow-lg transition-all transform group-hover:scale-110">
                              <Play className="w-4 h-4 fill-white ml-0.5" />
                            </div>
                          </div>
                        </div>
                        <div className="p-3.5 flex-1 flex flex-col justify-between space-y-1.5">
                          <div>
                            <h4 className="font-extrabold text-sm text-slate-900 group-hover:text-[#008080] transition-colors leading-snug">{reel.title}</h4>
                            <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{reel.desc}</p>
                          </div>
                          <span className="text-[11px] font-bold text-[#E11D48] inline-flex items-center gap-1 pt-1">
                            Ver video <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* REELS VIDEO LIGHTBOX MODAL (SOPORTA YOUTUBE EMBED Y MP4) */}
              {activeReelIndex !== null && (() => {
                const list = landingConfig.experienceVideos?.length ? landingConfig.experienceVideos : DEFAULT_LANDING_CONFIG.experienceVideos;
                const currentReel = list[activeReelIndex] || list[0];
                const ytMatch = (currentReel?.videoUrl || '').match(/^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/);
                const ytId = ytMatch && ytMatch[2] && ytMatch[2].length === 11 ? ytMatch[2] : null;
                return (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
                    <div className="relative w-full max-w-2xl bg-black rounded-2xl overflow-hidden shadow-2xl animate-scale-up">
                      <button className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 text-white text-xl flex items-center justify-center cursor-pointer" onClick={() => setActiveReelIndex(null)}>×</button>
                      {ytId ? (
                        <iframe
                          className="w-full aspect-video"
                          src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                          title={currentReel.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : (
                        <video 
                          controls 
                          autoPlay 
                          className="w-full aspect-video object-cover" 
                          src={currentReel?.videoUrl || 'https://www.w3schools.com/html/mov_bbb.mp4'}
                        ></video>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* TESTIMONIALS */}
              <div id="testimonios-seccion" className="space-y-8 text-center pt-6">
                <div>
                  <h3 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">¿Qué dicen los Colegios y Docentes?</h3>
                  <p className="text-slate-500 text-sm mt-1">Más de 15,000 estudiantes y 350 docentes formados en valores con nuestra colección.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    { quote: "La integración del aula virtual ha facilitado el control de tareas y la participación. Los alumnos disfrutan mucho la lectura digital.", author: "Prof. María Elena Rivas", role: "Docente de Religión - Colegio Santa Ana" },
                    { quote: "Los certificados QR y las capacitaciones de la Colección son excelentes y totalmente oficiales. La metodología es sumamente didáctica.", author: "Lic. Carlos Alberto Torres", role: "Director Pedagógico - IEP San Agustín" },
                    { quote: "Libros impresos de excelente calidad con ilustraciones hermosas y actividades muy bien pensadas para los adolescentes de hoy.", author: "Prof. Juana Inés Cruz", role: "Docente de 1° a 5° - Colegio Fe y Alegría" }
                  ].map((t, idx) => (
                    <div key={idx} className="bg-white p-7 rounded-2xl border border-slate-200 shadow-sm relative flex flex-col justify-between hover:shadow-md transition-shadow duration-300 text-left">
                      <div className="text-yellow-400 flex gap-1 mb-4">
                        {[1, 2, 3, 4, 5].map(s => <Star key={s} className="w-4 h-4 fill-yellow-400" />)}
                      </div>
                      <p className="text-slate-600 text-sm italic leading-relaxed">"{t.quote}"</p>
                      <div className="mt-6 border-t border-slate-100 pt-4">
                        <h5 className="font-extrabold text-sm text-slate-900">{t.author}</h5>
                        <p className="text-[10px] text-slate-400 uppercase tracking-wider mt-0.5 font-bold">{t.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* FLOATING WHATSAPP PILL (EXACT MIRROR OF EDUCAAUGE IN IMAGE 1) */}
              <div className="fixed bottom-6 left-6 z-50 animate-float-gentle">
                <button 
                  onClick={handleWaClick}
                  className="group flex items-center bg-[#E11D48] hover:bg-[#BE123C] text-white pl-1.5 pr-5 py-1.5 rounded-full shadow-2xl hover:shadow-glow-red transition-all duration-300 transform hover:scale-105 cursor-pointer border-2 border-white"
                >
                  <div className="w-11 h-11 rounded-full bg-[#25D366] flex items-center justify-center text-white shadow-md mr-3">
                    <Phone className="w-6 h-6 fill-white text-[#25D366]" />
                  </div>
                  <div className="text-left leading-tight">
                    <div className="text-[11px] font-bold text-rose-100 leading-tight">¿Necesitas ayuda?</div>
                    <div className="text-xs font-black text-white tracking-tight flex items-center gap-1.5">
                      <span>¡Escríbenos por WhatsApp!</span>
                      <span className="bg-white/20 text-white text-[9px] px-1.5 py-0.2 rounded-full font-mono">{waInteractions}</span>
                    </div>
                  </div>
                </button>
              </div>

              {/* INTERACTIVE CHATBOOK (FAST CONTACT MODAL) */}
              <div className="fixed bottom-6 right-6 z-40">
                {!chatOpen ? (
                  <button className="w-14 h-14 bg-[#008080] hover:bg-[#006666] text-white rounded-full flex items-center justify-center shadow-premium transform hover:scale-110 transition-all cursor-pointer animate-bounce" onClick={() => setChatOpen(true)} title="Chat de atención">
                    <MessageSquare className="w-6 h-6" />
                  </button>
                ) : (
                  <div className="w-80 md:w-96 bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[450px] animate-slide-up">
                    {/* Chat Header */}
                    <div className="bg-[#008080] text-white p-4 flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 bg-green-400 rounded-full animate-ping"></div>
                        <h4 className="font-extrabold text-sm">Asistente Creciendo Juntos</h4>
                      </div>
                      <button className="text-white hover:text-gray-200 text-lg font-light cursor-pointer" onClick={() => setChatOpen(false)}>×</button>
                    </div>

                    {/* Chat Messages */}
                    <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[280px] text-xs">
                      {chatMessages.map((msg, i) => (
                        <div key={i} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`p-3 rounded-2xl max-w-[80%] leading-relaxed shadow-sm ${msg.sender === 'user' ? 'bg-[#E11D48] text-white rounded-tr-none' : 'bg-slate-100 text-slate-700 rounded-tl-none'}`}>
                            {msg.text}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Chat Quick Options Footer */}
                    <div className="bg-slate-50 p-3 border-t border-slate-100 space-y-1.5">
                      <div className="text-[10px] text-slate-400 uppercase font-mono tracking-wider mb-1 px-1">Respuestas rápidas:</div>
                      <div className="flex flex-wrap gap-1.5">
                        <button className="bg-white hover:bg-rose-50 text-[#E11D48] border border-slate-200 hover:border-rose-200 text-3xs px-2.5 py-1.5 rounded-full transition-colors cursor-pointer" onClick={() => handleChatOption(
                          '¿Cómo comprar?', 
                          'Puedes comprar los libros seleccionando la opción "Cuadernos 1° a 5°" y eligiendo entre Compra Digital o Física. Aceptamos depósitos y tarjetas.'
                        )}>🛍️ ¿Cómo comprar?</button>
                        <button className="bg-white hover:bg-rose-50 text-[#E11D48] border border-slate-200 hover:border-rose-200 text-3xs px-2.5 py-1.5 rounded-full transition-colors cursor-pointer" onClick={() => handleChatOption(
                          '¿Tienen demostración?', 
                          '¡Sí! En los módulos del curso, nuestros docentes y estudiantes pueden visualizar los temas, ver videos de YouTube y descargar fragmentos en PDF.'
                        )}>📚 ¿Demostración?</button>
                        <button className="bg-white hover:bg-rose-50 text-[#E11D48] border border-slate-200 hover:border-rose-200 text-3xs px-2.5 py-1.5 rounded-full transition-colors cursor-pointer" onClick={() => handleChatOption(
                          '¿El certificado es oficial?', 
                          '¡Totalmente! Los certificados emitidos tienen 120 horas pedagógicas oficiales y un código QR único con el cual cualquier institución puede validar su autenticidad.'
                        )}>🎓 ¿Certificado oficial?</button>
                        <button className="bg-white hover:bg-rose-50 text-[#E11D48] border border-slate-200 hover:border-rose-200 text-3xs px-2.5 py-1.5 rounded-full transition-colors cursor-pointer" onClick={() => handleChatOption(
                          'Hablar con un asesor', 
                          'Te redirigiré al WhatsApp oficial de soporte de inmediato para una asistencia personalizada.'
                        )}>💬 Hablar con Asesor</button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {currentView === 'catalog' && (
            <div id="seccion-libros" className="space-y-8 animate-fade-in">
              <h2 className="text-3xl font-black text-gray-800">Catálogo de Cuadernos de Trabajo</h2>
              <div className="flex gap-2 overflow-x-auto pb-2">
                <button className={`btn ${filterGrade === null ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilterGrade(null)}>Todos los Grados</button>
                {[1, 2, 3, 4, 5].map(g => (
                  <button key={g} className={`btn ${filterGrade === g ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setFilterGrade(g)}>{g}° de Secundaria</button>
                ))}
              </div>

              {/* Books Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
                {books
                  .filter(b => filterGrade === null || b.grade === filterGrade)
                  .map(book => (
                    <div key={book.id} className="glass-panel flex flex-col h-full overflow-hidden hover:shadow-premium transition-all duration-300 relative group">
                      {/* Promotional Badge (from uploaded image) */}
                      <span className="absolute top-3 left-3 bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full z-10 shadow-sm">
                        {book.grade === 1 ? '-16%' : book.grade === 2 ? '-12%' : 'PROMO'}
                      </span>
                      <span className="absolute top-3 right-3 bg-yellow-400 text-slate-900 text-[9px] font-black px-2 py-0.5 rounded-full z-10 shadow-sm flex items-center gap-0.5">
                        DELIVERY GRATIS
                      </span>

                      <div
                        className="h-56 w-full overflow-hidden bg-gray-100 relative cursor-pointer"
                        onClick={() => setDetailProduct({ kind: 'book', ...book })}
                      >
                        <img
                          src={book.cover_url}
                          alt={book.title}
                          onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=300&auto=format&fit=crop'; }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-4">
                          <span className="text-white text-xs font-semibold">ISBN: {book.isbn}</span>
                          <span className="text-white text-xs font-bold bg-black/50 px-2.5 py-1 rounded-full">Ver detalle</span>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                        <div
                          className="space-y-2 cursor-pointer"
                          onClick={() => setDetailProduct({ kind: 'book', ...book })}
                        >
                          <h4 className="font-extrabold text-gray-800 text-sm leading-snug group-hover:text-primary transition-colors">{book.title}</h4>
                          <p className="text-xs text-accent-dark italic font-semibold">{book.subtitle}</p>
                          <p className="text-[11px] text-gray-500 line-clamp-3">{book.description}</p>
                        </div>
                        <div>
                          <div className="flex justify-between text-xs font-semibold text-gray-700 border-t border-gray-150 pt-3">
                            <div>
                              <span className="block text-gray-400 text-[10px]">Digital:</span>
                              <span className="text-sm font-extrabold text-primary">S/. {book.digital_price.toFixed(2)}</span>
                            </div>
                            <div className="text-right">
                              <span className="block text-gray-400 text-[10px]">Físico:</span>
                              <span className="text-sm font-extrabold text-slate-700">S/. {book.physical_price.toFixed(2)}</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 mt-4">
                            <button className="btn bg-gray-150 text-slate-800 hover:bg-gray-200 text-xs px-2 py-2 border-none font-bold" onClick={() => addToCart(book, 'digital')}>COMPRA DIGITAL</button>
                            <button className="btn bg-yellow-400 text-slate-900 hover:bg-yellow-500 text-xs px-2 py-2 border-none font-black tracking-wide" onClick={() => addToCart(book, 'physical')}>COMPRA FÍSICA</button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>

              {/* Courses in Catalog */}
              <div id="seccion-capacitaciones" className="pt-12 border-t border-gray-200 space-y-8">
                
                {/* Search Bar - Grupo Auge Style */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                  <h2 className="text-3xl font-black text-gray-800">Capacitaciones y Cursos Docentes</h2>
                  <div className="relative w-full md:w-80">
                    <input 
                      type="text" 
                      placeholder="Busca tu curso..." 
                      className="form-control pl-10"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                    />
                    <Search className="w-5 h-5 text-gray-400 absolute left-3 top-3" />
                  </div>
                </div>

                {/* Sub-navigation Pill Bar (from uploaded image) */}
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                  {['Cursos Populares 🔥', 'Cursos Gratuitos 🎁', 'Masterclass 🎓', 'Cuentas Oficiales 💰', 'Testimonios ⭐', 'Tutoriales 📚', 'Tutoriales 📝'].map((pill, idx) => (
                    <button 
                      key={idx} 
                      className="btn btn-secondary text-xs px-4 py-2 font-semibold bg-white border border-gray-200 rounded-full shadow-sm hover:bg-primary-light hover:text-primary hover:border-primary shrink-0"
                      onClick={() => setCourseSearch(pill.split(' ')[0])}
                    >
                      {pill}
                    </button>
                  ))}
                </div>

                {/* Banner Nombramiento Docente 2026 */}
                <div className="glass-panel flex flex-col md:flex-row gap-6 p-8 items-center bg-gradient-to-r from-slate-900 via-slate-850 to-primary-dark text-white rounded-2xl overflow-hidden relative shadow-premium">
                  <div className="flex-1 space-y-4 z-10">
                    <span className="bg-yellow-400 text-slate-900 text-2xs font-extrabold uppercase px-2.5 py-1 rounded-full">E. Alberto M.</span>
                    <h3 className="text-3xl md:text-4xl font-black text-yellow-400 tracking-tight">NOMBRAMIENTO DOCENTE 2026</h3>
                    <ul className="text-xs space-y-2 text-gray-300 pl-1 list-none font-medium">
                      <li className="flex items-center gap-1.5"><span className="text-yellow-400">▶</span> Clases en vivo <strong>con especialistas</strong></li>
                      <li className="flex items-center gap-1.5"><span className="text-yellow-400">▶</span> Material actualizado y <strong>alineado al MINEDU</strong></li>
                      <li className="flex items-center gap-1.5"><span className="text-yellow-400">▶</span> Simulacros exigentes <strong>en tiempo real</strong></li>
                      <li className="flex items-center gap-1.5"><span className="text-yellow-400">▶</span> Comunidad docente con <strong>asesoría personalizada</strong></li>
                    </ul>
                  </div>
                  <div className="w-full md:w-2/5 flex justify-center relative z-10">
                    <img 
                      src="https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=300&auto=format&fit=crop" 
                      alt="Docente" 
                      className="w-56 h-40 object-cover rounded-xl border border-white/20 shadow-lg"
                    />
                  </div>
                </div>

                {/* Courses Grid with Premium Play Overlay */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                  {courses
                    .filter(c => c.title.toLowerCase().includes(courseSearch.toLowerCase()) || c.description.toLowerCase().includes(courseSearch.toLowerCase()))
                    .map(c => (
                      <div key={c.id} className="glass-panel flex flex-col h-full overflow-hidden hover:shadow-premium transition-all duration-300 group">
                        
                        {/* Course Image with Detail Modal Trigger */}
                        <div
                          className="h-44 w-full bg-slate-100 relative overflow-hidden cursor-pointer"
                          onClick={() => setDetailProduct({ kind: 'course', ...c })}
                        >
                          <img
                            src={c.cover_url}
                            alt={c.title}
                            onError={(e) => { (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=300&auto=format&fit=crop'; }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <span className="absolute top-3 left-3 bg-green-600 text-white text-[9px] font-black px-2 py-0.5 rounded-full z-10 uppercase">
                            {c.id === 'course_1' ? 'Nombramiento' : 'Ascenso'}
                          </span>
                          
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center cursor-pointer group-hover:bg-black/45 transition-colors">
                            <span className="bg-white/95 text-slate-900 text-xs font-black px-4 py-1.5 rounded-full shadow-lg transform group-hover:scale-105 transition-transform">
                              Ver Detalle
                            </span>
                          </div>
                        </div>

                        {/* Card Content */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          <div
                            className="space-y-2 cursor-pointer"
                            onClick={() => setDetailProduct({ kind: 'course', ...c })}
                          >
                            <h4 className="font-extrabold text-gray-800 text-sm leading-snug group-hover:text-primary transition-colors">{c.title}</h4>
                            <p className="text-xs text-gray-500 line-clamp-3 leading-relaxed">{c.description}</p>
                          </div>
                          <div className="border-t border-gray-100 pt-4">
                            <div className="flex justify-between items-center text-xs font-semibold text-gray-700">
                              <span className="text-gray-400">Duración: {c.duration_hours} hrs</span>
                              <span className="text-base font-black text-primary">S/. {c.price.toFixed(2)}</span>
                            </div>
                            <button className="btn bg-yellow-400 text-slate-900 hover:bg-yellow-500 w-full mt-4 border-none font-black tracking-wide py-2.5" onClick={() => addCourseToCart(c)}>
                              INSCRIBIRME
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {(currentView === 'cart' || currentView === 'checkout') && (
            <CartCheckoutView
              mode={currentView}
              cart={cart}
              checkoutNotes={checkoutNotes}
              isAuthenticated={Boolean(user)}
              paymentConfig={landingConfig}
              onUpdateQuantity={handleUpdateCartQuantity}
              onRemoveItem={(itemId) => setCart(cart.filter(i => i.id !== itemId))}
              onNotesChange={setCheckoutNotes}
              onNavigate={(view) => setCurrentView(view)}
              onRequireAuth={() => {
                setAuthMode('login');
                setShowAuthModal(true);
              }}
              onImageUpload={handleImageUpload}
              onSubmitOrder={handleCheckout}
            />
          )}

          {currentView === 'verify-cert' && (
            <div className="max-w-2xl mx-auto animate-fade-in">
              <div className="glass-panel p-8 text-center space-y-6">
                <Award className="w-16 h-16 text-primary mx-auto" />
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-gray-800">Verificación Pública de Certificados</h2>
                  <p className="text-sm text-gray-500">Ingrese el código único del certificado para verificar su autenticidad.</p>
                </div>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    placeholder="Código de Certificado (ej. CERT-...)" 
                    className="form-control"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                  />
                  <button className="btn btn-primarypx-6" onClick={() => handleVerifyCert(verificationCode)}>Verificar</button>
                </div>

                {verifiedCert && (
                  <div className="glass-panel p-6 text-left bg-primary-light/35 border-l-4 border-primary space-y-3">
                    <h3 className="font-bold text-lg text-primary-dark">Certificado Válido</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-gray-700">
                      <p><strong>Participante:</strong> {verifiedCert.student_name}</p>
                      <p><strong>Capacitación:</strong> {verifiedCert.course_title}</p>
                      <p><strong>Horas Lectivas:</strong> {verifiedCert.hours} horas</p>
                      <p><strong>Fecha Emisión:</strong> {new Date(verifiedCert.issued_at).toLocaleDateString()}</p>
                      <p className="md:col-span-2"><strong>Estado:</strong> <span className="text-success font-bold">{verifiedCert.status.toUpperCase()}</span></p>
                    </div>
                    <button className="btn btn-secondary text-xs px-3 py-2 mt-4 flex items-center gap-1.5" onClick={() => downloadPdfCertificate(verifiedCert)}>
                      <FileDown className="w-4 h-4" /> Descargar PDF Oficial
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {currentView === 'dashboard' && user && (
            <div className="space-y-8 animate-fade-in">
              <h2 className="text-3xl font-black text-gray-800">Mi Panel ({user.role.toUpperCase()})</h2>
              
              {/* ADMIN VIEW */}
              {(user.role === 'admin' || user.role === 'super_admin') && (
                <div className="space-y-8">
                  {/* Admin Sub-navigation Tabs */}
                  <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'metrics' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('metrics')}>Métricas & Gráficos</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'books' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('books')}>Gestión Libros</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('orders')}>Pedidos y Pagos</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'courses' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('courses')}>Cursos y Certificados</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'templates' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('templates')}>Plantilla Certificado</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'users' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('users')}>Docentes e Instituciones</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'resources' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('resources')}>Recursos y Documentos</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'landing_cms' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('landing_cms')}>Editar Página de Inicio</button>
                    <button className={`btn text-xs font-semibold py-2 px-4 rounded-lg ${adminTab === 'audit' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAdminTab('audit')}>Auditoría de Acciones</button>
                  </div>

                  {adminTab === 'metrics' && (
                    <div className="space-y-8 animate-fade-in">
                      {/* Metrics Bar */}
                      {dashMetrics && (
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
                          <div className="glass-panel p-6 text-center space-y-2">
                            <span className="block text-sm text-gray-400 font-semibold uppercase">Ventas Totales</span>
                            <span className="text-3xl font-black text-primary">S/. {dashMetrics.totalSales.toFixed(2)}</span>
                          </div>
                          <div className="glass-panel p-6 text-center space-y-2">
                            <span className="block text-sm text-gray-400 font-semibold uppercase">Pagos por Validar</span>
                            <span className="text-3xl font-black text-warning">{dashMetrics.pendingPayments}</span>
                          </div>
                          <div className="glass-panel p-6 text-center space-y-2">
                            <span className="block text-sm text-gray-400 font-semibold uppercase">Usuarios Activos</span>
                            <span className="text-3xl font-black text-success">{dashMetrics.activeUsers}</span>
                          </div>
                          <div className="glass-panel p-6 text-center space-y-2">
                            <span className="block text-sm text-gray-400 font-semibold uppercase">Cursos Activos</span>
                            <span className="text-3xl font-black text-slate-700">{dashMetrics.activeCourses}</span>
                          </div>
                        </div>
                      )}

                      {/* Recharts Analytics */}
                      <div className="glass-panel p-6 space-y-4">
                        <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                          <TrendingUp className="w-5 h-5 text-primary" /> Rendimiento de Ventas por Libros (S/.)
                        </h3>
                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={[
                              { name: '1° Sec', ventas: 1200 },
                              { name: '2° Sec', ventas: 1550 },
                              { name: '3° Sec', ventas: 980 },
                              { name: '4° Sec', ventas: 1100 },
                              { name: '5° Sec', ventas: 1800 }
                            ]}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="name" />
                              <YAxis />
                              <Tooltip />
                              <Bar dataKey="ventas" fill="#1a56db" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  )}

                  {adminTab === 'books' && (
                    <div className="space-y-4 animate-fade-in">
                      <div className="flex justify-between items-center">
                        <h3 className="font-bold text-xl text-gray-800">Catálogo de Libros en Inventario</h3>
                        <button className="btn btn-primary text-xs" onClick={() => { setEditingBook(null); setBookForm({ title: '', subtitle: '', grade: 1, description: '', author: '', isbn: '', digital_price: 15, physical_price: 35, stock: 100, cover_url: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?q=80&w=200&auto=format&fit=crop', status: 'published' }); setShowBookModal(true); }}>+ Agregar Libro</button>
                      </div>
                      <div className="glass-panel overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-primary-light border-b border-gray-200 text-sm font-semibold">
                              <th className="p-4">Título</th>
                              <th className="p-4">Grado</th>
                              <th className="p-4">Precio Digital</th>
                              <th className="p-4">Precio Físico</th>
                              <th className="p-4">Stock Físico</th>
                              <th className="p-4">Estado</th>
                              <th className="p-4">Acciones</th>
                            </tr>
                          </thead>
                          <tbody>
                            {books.map(b => (
                              <tr key={b.id} className="border-b border-gray-150 text-sm">
                                <td className="p-4 font-bold">{b.title}</td>
                                <td className="p-4">{b.grade}° de Secundaria</td>
                                <td className="p-4">S/. {b.digital_price.toFixed(2)}</td>
                                <td className="p-4">S/. {b.physical_price.toFixed(2)}</td>
                                <td className="p-4 font-semibold">{b.stock} unidades</td>
                                <td className="p-4">
                                  <span className="bg-success-light text-success px-2.5 py-0.5 rounded-full text-xs font-bold uppercase">{b.status}</span>
                                </td>
                                <td className="p-4">
                                  <div className="flex gap-2">
                                    <button className="btn btn-secondary text-2xs px-2 py-1" onClick={() => { setEditingBook(b); setBookForm({ ...b }); setShowBookModal(true); }}>Editar</button>
                                    <button className="btn btn-secondary text-2xs px-2 py-1 text-error hover:bg-error-light/10 border-none" onClick={() => handleDeleteBook(b.id)}>Eliminar</button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {adminTab === 'orders' && (
                    <AdminOrdersManager
                      orders={orders}
                      landingConfig={landingConfig}
                      onSaveLandingConfig={(next) => setLandingConfig(next)}
                      onImageUpload={handleImageUpload}
                      onRefresh={fetchAdminOrders}
                      onMetricsRefresh={fetchAdminMetrics}
                    />
                  )}

                  {adminTab === 'courses' && (
                    <div className="space-y-6 animate-fade-in">
                      <div className="flex justify-between items-center">
                        <h3 className="font-bold text-xl text-gray-800">Administración de Cursos Activos</h3>
                        <button className="btn btn-primary text-xs" onClick={() => { setEditingCourse(null); setCourseForm({ title: '', description: '', price: 99, duration_hours: 120, cover_url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?q=80&w=300&auto=format&fit=crop', minimum_score: 14, progress_required: 100, status: 'published' }); setShowCourseModal(true); }}>+ Registrar Curso</button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                        {courses.map(c => (
                          <div key={c.id} className="glass-panel p-6 space-y-3 cursor-pointer hover:border-primary transition-colors" onClick={async () => {
                            const detail = await request(`/courses/${c.id}`);
                            if (detail.success) setEditingCourse(detail.data);
                          }}>
                            <div className="flex justify-between items-start">
                              <h4 className="font-bold text-lg text-gray-800">{c.title}</h4>
                              <span className="text-2xs bg-primary-light text-primary px-2 py-0.5 rounded-full font-bold">Ver Plan Curricular</span>
                            </div>
                            <p className="text-xs text-gray-500">{c.description}</p>
                            <div className="flex justify-between text-xs pt-3 border-t border-gray-100 font-semibold text-gray-700">
                              <span>Horas: {c.duration_hours} hrs</span>
                              <span>Precio: S/. {c.price.toFixed(2)}</span>
                              <span className="text-success uppercase">{c.status}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      {editingCourse && (
                        <div className="glass-panel p-6 bg-blue-50/20 border border-primary/25 space-y-6 animate-fade-in">
                          <div className="flex justify-between items-center">
                            <div>
                              <h4 className="font-extrabold text-xl text-gray-800">Plan Curricular: {editingCourse.title}</h4>
                              <p className="text-xs text-gray-500 font-medium text-gray-400 mt-1">Configure los módulos y el material de estudio.</p>
                            </div>
                            <div className="flex gap-2 flex-wrap">
                              <button className="btn btn-secondary text-xs bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800" onClick={() => { setCourseForm({ title: editingCourse.title, description: editingCourse.description || '', price: editingCourse.price, duration_hours: editingCourse.duration_hours, cover_url: editingCourse.cover_url || '', minimum_score: editingCourse.minimum_score || 14, progress_required: editingCourse.progress_required || 100, status: editingCourse.status || 'published' }); setShowCourseModal(true); }}>Editar Detalles</button>
                              <button className="btn btn-secondary text-xs bg-red-50 hover:bg-red-100 border-red-200 text-red-800" onClick={() => handleDeleteCourse(editingCourse.id)}>Eliminar Curso</button>
                              <button className="btn btn-secondary text-xs" onClick={() => { setModuleForm({ title: '', sort_order: (editingCourse.modules?.length || 0) + 1 }); setShowModuleModal(true); }}>+ Nuevo Módulo</button>
                              <button className="btn btn-secondary text-xs text-slate-700" onClick={() => setEditingCourse(null)}>Cerrar Plan</button>
                            </div>
                          </div>

                          <div className="space-y-4">
                            {editingCourse.modules?.map((m: any) => (
                              <div key={m.id} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
                                <div className="flex justify-between items-center">
                                  <h5 className="font-bold text-gray-800">{m.title}</h5>
                                  <button className="btn btn-secondary text-3xs px-2 py-1" onClick={() => { setActiveModuleForLesson(m.id); setLessonForm({ title: '', description: '', content_type: 'video', content_url: '', content_body: '', sort_order: (m.lessons?.length || 0) + 1 }); setShowLessonModal(true); }}>+ Agregar Lección/Material</button>
                                </div>
                                <div className="pl-4 space-y-2 border-l-2 border-gray-100">
                                  {m.lessons?.map((l: any) => (
                                    <div key={l.id} className="flex justify-between items-center text-xs p-2 bg-gray-50 rounded border border-gray-150">
                                      <span>{l.title} <strong className="text-primary">({l.content_type})</strong></span>
                                      <span className="text-gray-400 font-mono">{l.content_url || 'Lectura de Texto'}</span>
                                    </div>
                                  ))}
                                  {(!m.lessons || m.lessons.length === 0) && (
                                    <p className="text-xs text-gray-400 italic">No hay lecciones creadas.</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {adminTab === 'templates' && (
                    <div className="glass-panel p-6 space-y-6 animate-fade-in max-w-2xl bg-white">
                      <div>
                        <h3 className="font-bold text-xl text-gray-800">Personalización de Plantilla de Certificados</h3>
                        <p className="text-xs text-gray-500">Ajuste los colores y textos por defecto que se integrarán en la generación del PDF.</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Color Borde Externo</label>
                          <input type="color" className="w-full h-10 rounded border cursor-pointer" value={certTemplate.borderColor} onChange={(e) => setCertTemplate({ ...certTemplate, borderColor: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Color Detalle Elegante</label>
                          <input type="color" className="w-full h-10 rounded border cursor-pointer" value={certTemplate.accentColor} onChange={(e) => setCertTemplate({ ...certTemplate, accentColor: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Color de Títulos</label>
                          <input type="color" className="w-full h-10 rounded border cursor-pointer" value={certTemplate.primaryColor} onChange={(e) => setCertTemplate({ ...certTemplate, primaryColor: e.target.value })} />
                        </div>
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Título Principal</label>
                          <input type="text" className="form-control" value={certTemplate.titleText} onChange={(e) => setCertTemplate({ ...certTemplate, titleText: e.target.value })} />
                        </div>
                        <div className="form-group md:col-span-2">
                          <label className="form-label text-xs font-bold">Pie de página informativo</label>
                          <textarea className="form-control h-20" value={certTemplate.footerText} onChange={(e) => setCertTemplate({ ...certTemplate, footerText: e.target.value })} />
                        </div>
                      </div>
                    </div>
                  )}

                  {adminTab === 'users' && (
                    <AdminUsersVelox />
                  )}

                  {adminTab === 'resources' && (
                    <AdminResourcesManager />
                  )}

                  {adminTab === 'landing_cms' && (
                    <AdminLandingEditor
                      config={landingConfig}
                      onConfigSaved={(next) => setLandingConfig(next)}
                    />
                  )}

                  {adminTab === 'audit' && (
                    <div className="space-y-4 animate-fade-in">
                      <h3 className="font-bold text-xl text-gray-800">Log de Auditoría del Sistema</h3>
                      <p className="text-xs text-gray-500">Historial en tiempo real de accesos, aprobaciones de pago y registros críticos de usuarios.</p>
                      <div className="glass-panel overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-primary-light border-b border-gray-200 text-sm font-semibold">
                              <th className="p-4">Usuario</th>
                              <th className="p-4">Acción</th>
                              <th className="p-4">Entidad Afectada</th>
                              <th className="p-4">IP Origen</th>
                              <th className="p-4">Fecha</th>
                            </tr>
                          </thead>
                          <tbody>
                            {auditLogs.map(l => (
                              <tr key={l.id} className="border-b border-gray-150 text-xs">
                                <td className="p-4 font-bold">{l.user_name || 'Anónimo'} ({l.user_email || 'n/a'})</td>
                                <td className="p-4 font-semibold text-primary">{l.action}</td>
                                <td className="p-4">{l.entity} (ID: {l.entity_id || 'n/a'})</td>
                                <td className="p-4">{l.ip_address || '127.0.0.1'}</td>
                                <td className="p-4">{new Date(l.created_at).toLocaleString()}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TEACHER VIEW (VELOX REGEVA 2026 - SOLO DOCENTES INSTITUCIONALES) */}
              {['docente', 'subdirector', 'auxiliar', 'admin_institucional'].includes(user.role) && Boolean(user.is_institutional) && (
                <>
                <TeacherVeloxDashboard
                  user={user}
                  onReturnToPlatform={() => setCurrentView('landing')}
                  originalClassroomsSection={
                    <div className="space-y-8">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-xl text-gray-800">Mis Aulas</h3>
                    <button className="btn btn-primary" onClick={() => setShowCreateClassroom(true)}><Plus className="w-4 h-4 mr-1.5" /> Crear Aula</button>
                  </div>

                  {showCreateClassroom && (
                    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
                      <form className="glass-panel w-full max-w-md max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleCreateClassroom}>
                        <div className="flex justify-between items-center pb-2 border-b border-gray-155">
                          <h3 className="font-extrabold text-xl text-gray-800 font-sans">Nueva Aula</h3>
                          <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowCreateClassroom(false)}>×</button>
                        </div>
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Nombre de la sección/aula</label>
                          <input 
                            type="text" 
                            className="form-control" 
                            placeholder="Ej. Primaria 5A, Religión 2B" 
                            value={classroomForm.name}
                            onChange={(e) => setClassroomForm({ ...classroomForm, name: e.target.value })}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Grado de Secundaria</label>
                          <select 
                            className="form-control" 
                            value={classroomForm.grade}
                            onChange={(e) => setClassroomForm({ ...classroomForm, grade: e.target.value })}
                          >
                            {[1, 2, 3, 4, 5].map(g => <option key={g} value={g}>{g}° de Secundaria</option>)}
                          </select>
                        </div>
                        
                        <div className="form-group">
                          <label className="form-label text-xs font-bold">Banner o Imagen de Portada (URL o Subir archivo)</label>
                          <div className="flex flex-col gap-2">
                            <div className="flex gap-2">
                              <input type="text" className="form-control flex-1 text-xs" value={classroomForm.banner_url || ''} onChange={(e) => setClassroomForm({ ...classroomForm, banner_url: e.target.value })} placeholder="URL de la imagen..." />
                              <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                                <Upload className="w-4 h-4" /> Subir
                                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setClassroomForm({ ...classroomForm, banner_url: url }))} />
                              </label>
                            </div>
                            {classroomForm.banner_url ? (
                              <div className="relative group border rounded-xl overflow-hidden shadow-2xs h-24 bg-gray-50 flex items-center justify-center">
                                <img src={classroomForm.banner_url} alt="Vista previa del banner" className="w-full h-full object-cover" />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <button type="button" className="btn btn-secondary text-2xs py-1 px-2.5 bg-white text-gray-800" onClick={() => setClassroomForm({ ...classroomForm, banner_url: '' })}>Eliminar</button>
                                </div>
                              </div>
                            ) : (
                              <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-4 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative">
                                <Upload className="w-6 h-6 text-gray-400 group-hover:text-primary transition-colors" />
                                <span className="text-2xs text-gray-500 font-medium">Subir portada desde PC</span>
                                <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setClassroomForm({ ...classroomForm, banner_url: url }))} />
                              </div>
                            )}
                          </div>
                        </div>

                        <button className="btn btn-primary w-full py-3" type="submit">Guardar Aula</button>
                      </form>
                    </div>
                  )}

                  {/* Classrooms List */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {classrooms.map(c => (
                      <div key={c.id} className={`glass-panel p-6 cursor-pointer transform hover:-translate-y-0.5 transition-all duration-200 ${
                        currentClassroom?.id === c.id ? 'ring-2 ring-primary' : ''
                      }`} onClick={() => handleSelectClassroom(c)}>
                        <h4 className="font-bold text-lg text-gray-800">{c.name}</h4>
                        <p className="text-xs text-gray-500 mt-1">Grado: {c.grade}° de Sec - {c.academic_year}</p>
                      </div>
                    ))}
                  </div>

                  {/* Selected Classroom Workspace */}
                  {currentClassroom && (
                    <div className="glass-panel p-6 md:p-8 space-y-6">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <h3 className="font-bold text-2xl text-gray-800">Workspace de Aula: {currentClassroom.name}</h3>
                        <div className="flex border-b border-gray-250 w-full md:w-auto gap-4">
                          <button className={`py-2 px-4 border-b-2 text-xs font-bold ${classroomTab === 'students' ? 'border-primary text-primary' : 'border-transparent text-gray-500'}`} onClick={() => setClassroomTab('students')}>Alumnos y Avance</button>
                          <button className={`py-2 px-4 border-b-2 text-xs font-bold ${classroomTab === 'materials' ? 'border-primary text-primary' : 'border-transparent text-gray-500'}`} onClick={() => setClassroomTab('materials')}>Material Didáctico</button>
                          <button className={`py-2 px-4 border-b-2 text-xs font-bold ${classroomTab === 'assessments' ? 'border-primary text-primary' : 'border-transparent text-gray-500'}`} onClick={() => { setClassroomTab('assessments'); fetchClassroomAssessments(currentClassroom.id); }}>Tareas y Evaluaciones</button>
                          {classroomTab === 'grading' && (
                            <button className="py-2 px-4 border-b-2 text-xs font-bold border-accent text-accent">Calificar Entregas</button>
                          )}
                        </div>
                      </div>

                      {classroomTab === 'students' && (
                        <div className="space-y-6 animate-fade-in">
                          <div className="flex justify-between items-center bg-gray-50 p-4 rounded-xl">
                            <span className="text-xs text-gray-500 font-semibold">Herramientas de Matrícula:</span>
                            <div className="flex gap-2">
                              <button className="btn btn-secondary text-xs px-3 py-1.5" onClick={() => setShowAddStudent(true)}><Plus className="w-4 h-4 mr-1.5" /> Agregar Estudiante</button>
                              <button className="btn btn-primary text-xs px-3 py-1.5" onClick={() => setShowImportStudents(true)}><Upload className="w-4 h-4 mr-1.5" /> Carga Masiva (Excel)</button>
                            </div>
                          </div>

                          {showAddStudent && (
                            <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
                              <form className="glass-panel w-full max-w-md max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleAddStudent}>
                                <div className="flex justify-between items-center pb-2 border-b border-gray-155">
                                  <h3 className="font-extrabold text-xl text-gray-800 font-sans">Agregar Estudiante</h3>
                                  <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowAddStudent(false)}>×</button>
                                </div>
                                <div className="form-group">
                                  <label className="form-label text-xs font-bold">Nombre Completo</label>
                                  <input type="text" className="form-control" value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} required />
                                </div>
                                <div className="form-group">
                                  <label className="form-label text-xs font-bold">Correo Electrónico</label>
                                  <input type="email" className="form-control" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} required />
                                </div>
                                
                                <div className="form-group">
                                  <label className="form-label text-xs font-bold">Foto de Perfil (URL o Archivo)</label>
                                  <div className="flex flex-col gap-2">
                                    <div className="flex gap-2">
                                      <input type="text" className="form-control flex-1 text-xs" value={studentForm.avatar_url || ''} onChange={(e) => setStudentForm({ ...studentForm, avatar_url: e.target.value })} placeholder="URL de la foto..." />
                                      <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                                        <Upload className="w-4 h-4" /> Subir
                                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setStudentForm({ ...studentForm, avatar_url: url }))} />
                                      </label>
                                    </div>
                                    {studentForm.avatar_url ? (
                                      <div className="relative group border rounded-full overflow-hidden shadow-2xs w-20 h-20 mx-auto bg-gray-50 flex items-center justify-center">
                                        <img src={studentForm.avatar_url} alt="Vista previa avatar" className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                          <button type="button" className="text-[10px] text-white hover:underline" onClick={() => setStudentForm({ ...studentForm, avatar_url: '' })}>Eliminar</button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-3 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative">
                                        <Upload className="w-5 h-5 text-gray-400 group-hover:text-primary transition-colors" />
                                        <span className="text-2xs text-gray-500 font-medium">Subir foto desde PC</span>
                                        <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setStudentForm({ ...studentForm, avatar_url: url }))} />
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <button className="btn btn-primary w-full py-3" type="submit">Registrar Estudiante</button>
                              </form>
                            </div>
                          )}

                          {showImportStudents && (
                            <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
                              <form className="glass-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleImportStudents}>
                                <div className="flex justify-between items-center pb-2 border-b border-gray-155">
                                  <h3 className="font-extrabold text-xl text-gray-800 font-sans">Importar Alumnos por Lote</h3>
                                  <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowImportStudents(false)}>×</button>
                                </div>
                                <pre className="bg-primary-light/50 p-3 rounded-lg text-2xs font-mono">
{`[
  {"name": "Carlos Ruiz", "email": "carlosruiz@colegio.com"},
  {"name": "Lucia Prado", "email": "luciaprado@colegio.com"}
]`}
                                </pre>
                                <textarea className="form-control h-28 font-mono text-xs" value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="Pegue la lista de alumnos en formato JSON..." required />
                                
                                <div className="form-group">
                                  <label className="form-label text-xs font-bold">Subir Lista (JSON o TXT)</label>
                                  <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-3 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative">
                                    <Upload className="w-5 h-5 text-gray-400 group-hover:text-primary transition-colors" />
                                    <span className="text-2xs text-gray-500 font-medium">Subir archivo de texto desde PC</span>
                                    <input type="file" accept=".json,.txt,.csv" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) {
                                        const reader = new FileReader();
                                        reader.onload = (evt) => {
                                          if (evt.target?.result) setImportText(evt.target.result as string);
                                        };
                                        reader.readAsText(file);
                                      }
                                    }} />
                                  </div>
                                </div>

                                <button className="btn btn-primary w-full py-3" type="submit">Procesar Importación</button>

                                {importedCreds.length > 0 && (
                                  <div className="mt-4 p-4 bg-gray-50 rounded-xl space-y-2">
                                    <h5 className="font-bold text-xs">Credenciales temporales generadas:</h5>
                                    <ul className="text-xs list-disc pl-4 space-y-1">
                                      {importedCreds.map((ic, index) => (
                                        <li key={index}><strong>{ic.name}</strong> ({ic.email}) - Contraseña: <code>{ic.tempPassword}</code></li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </form>
                            </div>
                          )}

                          {studentProgress.length > 0 && (
                            <div className="glass-panel p-6 bg-white space-y-4">
                              <h4 className="font-bold text-md text-gray-800">Distribución de Promedios del Aula</h4>
                              <div className="h-48 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={studentProgress.map(sp => ({ name: sp.name.split(' ')[0], promedio: sp.averageScore || 0 }))}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="name" />
                                    <YAxis />
                                    <Tooltip />
                                    <Bar dataKey="promedio" fill="#0e9f6e" radius={[4, 4, 0, 0]} />
                                  </BarChart>
                                </ResponsiveContainer>
                              </div>
                            </div>
                          )}

                          <h4 className="font-bold text-lg text-gray-800">Lista de Alumnos y Avance</h4>
                          {studentProgress.length === 0 ? (
                            <p className="text-gray-500 text-sm">Aún no hay estudiantes matriculados en este aula.</p>
                          ) : (
                            <div className="glass-panel overflow-x-auto bg-white">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="bg-primary-light border-b border-gray-250 text-sm font-semibold">
                                    <th className="p-4">Código Alumno</th>
                                    <th className="p-4">Nombre</th>
                                    <th className="p-4">Correo</th>
                                    <th className="p-4">Promedio Evaluaciones</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {studentProgress.map(sp => (
                                    <tr key={sp.id} className="border-b border-gray-150 text-sm">
                                      <td className="p-4 font-bold">{sp.student_code}</td>
                                      <td className="p-4">{sp.name}</td>
                                      <td className="p-4">{sp.email}</td>
                                      <td className="p-4 font-bold text-primary">{sp.averageScore > 0 ? `${sp.averageScore} / 20` : 'Sin notas'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}

                      {classroomTab === 'materials' && (
                        <div className="space-y-6 animate-fade-in">
                          <div>
                            <h4 className="font-bold text-lg text-gray-800">Material Didáctico y Asignación de Recursos</h4>
                            <p className="text-xs text-gray-500">Seleccione un curso del catálogo para asignar materiales, lecturas o videos.</p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {courses.map(c => (
                              <div key={c.id} className="glass-panel p-6 bg-white space-y-3 hover:border-primary cursor-pointer transition-colors" onClick={async () => {
                                const detail = await request(`/courses/${c.id}`);
                                if (detail.success) setEditingCourse(detail.data);
                              }}>
                                <h5 className="font-bold text-gray-800">{c.title}</h5>
                                <p className="text-xs text-gray-500">{c.description}</p>
                                <span className="text-2xs bg-primary-light text-primary px-2.5 py-0.5 rounded-full font-bold inline-block">Ver Unidades y Asignar</span>
                              </div>
                            ))}
                          </div>

                          {editingCourse && (
                            <div className="glass-panel p-6 bg-gray-50 border border-primary/20 space-y-4 animate-fade-in">
                              <div className="flex justify-between items-center">
                                <h5 className="font-extrabold text-md text-gray-800">Planificador de Recursos: {editingCourse.title}</h5>
                                <div className="flex gap-2">
                                  <button className="btn btn-secondary text-xs px-2.5 py-1.5" onClick={() => { setModuleForm({ title: '', sort_order: (editingCourse.modules?.length || 0) + 1 }); setShowModuleModal(true); }}>+ Crear Módulo</button>
                                  <button className="btn btn-secondary text-xs px-2.5 py-1.5 text-error" onClick={() => setEditingCourse(null)}>Cerrar</button>
                                </div>
                              </div>
                              <div className="space-y-4">
                                {editingCourse.modules?.map((m: any) => (
                                  <div key={m.id} className="bg-white p-4 rounded-xl border border-gray-150 shadow-sm space-y-3">
                                    <div className="flex justify-between items-center">
                                      <h6 className="font-bold text-sm text-gray-700">{m.title}</h6>
                                      <button className="btn btn-secondary text-3xs px-2 py-1" onClick={() => { setActiveModuleForLesson(m.id); setLessonForm({ title: '', description: '', content_type: 'video', content_url: '', content_body: '', sort_order: (m.lessons?.length || 0) + 1 }); setShowLessonModal(true); }}>+ Añadir Material</button>
                                    </div>
                                    <div className="pl-4 space-y-2 border-l-2 border-gray-100 text-xs text-gray-600">
                                      {m.lessons?.map((l: any) => (
                                        <div key={l.id} className="flex justify-between items-center p-2 bg-gray-50 rounded border">
                                          <span>{l.title} <strong className="text-primary uppercase">[{l.content_type}]</strong></span>
                                          {l.content_url && <a href={l.content_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">{l.content_url}</a>}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {classroomTab === 'assessments' && (
                        <div className="space-y-6 animate-fade-in">
                          <NovaClassworkManager
                            role="docente"
                            user={user}
                            activeClassroomGrade={currentClassroom?.grade || 4}
                            activeClassroomSection={currentClassroom?.section || 'B'}
                          />
                        </div>
                      )}

                      {classroomTab === 'grading' && (
                        <div className="space-y-6 animate-fade-in">
                          <div className="flex justify-between items-center bg-accent-light/20 p-4 rounded-xl border border-accent/20">
                            <div>
                              <h4 className="font-bold text-lg text-accent-dark">Revisión y Calificación: {selectedAssessmentForGrading?.title}</h4>
                              <p className="text-xs text-gray-500">Califique los cuestionarios y registre retroalimentación manual para respuestas abiertas o tareas.</p>
                            </div>
                            <button className="btn btn-secondary text-xs px-3 py-1.5" onClick={() => setClassroomTab('assessments')}>Volver a Evaluaciones</button>
                          </div>

                          <div className="glass-panel overflow-x-auto bg-white">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                  <tr className="bg-primary-light border-b border-gray-250 text-sm font-semibold">
                                    <th className="p-4">Alumno</th>
                                    <th className="p-4">Correo</th>
                                    <th className="p-4">Puntaje</th>
                                    <th className="p-4">Retroalimentación</th>
                                    <th className="p-4">Acción</th>
                                  </tr>
                              </thead>
                              <tbody>
                                {submissionsList.map(sub => (
                                  <tr key={sub.id} className="border-b border-gray-150 text-sm">
                                    <td className="p-4 font-bold">{sub.user_name}</td>
                                    <td className="p-4">{sub.user_email}</td>
                                    <td className="p-4 font-extrabold text-primary">{sub.score} / {selectedAssessmentForGrading?.max_score}</td>
                                    <td className="p-4 text-xs italic text-gray-500">{sub.feedback || 'Sin retroalimentación'}</td>
                                    <td className="p-4">
                                      <button className="btn btn-primary text-xs px-2.5 py-1" onClick={() => { setGradingSubmission(sub); setGradingForm({ score: sub.score, feedback: sub.feedback || '' }); }}>Calificar / Retroalimentar</button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                    </div>
                  }
                />
                <div className="mt-8">
                  <UserOrdersSection
                    orders={myOrdersList}
                    onRefresh={fetchMyOrders}
                    onImageUpload={handleImageUpload}
                  />
                </div>
                </>
              )}

              {/* STUDENT OR PUBLIC SELF-REGISTERED VIEW (NO FULL INSTITUTIONAL PRIVILEGES) */}
              {(user.role === 'estudiante' || (['docente', 'subdirector', 'auxiliar', 'admin_institucional'].includes(user.role) && !user.is_institutional)) && (
                <div className="space-y-8">
                  <div className="glass-panel p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-primary bg-slate-50/70">
                    <div>
                      <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/10 text-primary mb-1">
                        {user.is_institutional ? 'Estudiante Institucional' : 'Cuenta de Plataforma (Pedidos y Pagos)'}
                      </span>
                      <p className="text-xs text-gray-600">
                        {user.is_institutional
                          ? 'Accede a tus cursos matriculados, revisa tus pedidos y actualiza tu contraseña cuando lo desees.'
                          : 'Desde esta cuenta puedes realizar compras, subir comprobantes Yape/Transferencia y hacer seguimiento a tus pedidos y pagos.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowChangePasswordModal(true)}
                      className="btn btn-secondary text-xs font-bold shrink-0 flex items-center gap-1.5"
                    >
                      Cambiar Contraseña
                    </button>
                  </div>

                  <UserOrdersSection
                    orders={myOrdersList}
                    onRefresh={fetchMyOrders}
                    onImageUpload={handleImageUpload}
                  />
                  <h3 className="font-bold text-xl text-gray-800">
                    {user.is_institutional ? 'Mis Cursos Matriculados' : 'Mis Cursos Adquiridos'}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {studentEnrollments.map(se => (
                      <div key={se.id} className="glass-panel p-6 flex flex-col justify-between">
                        <div className="space-y-3">
                          <h4 className="font-bold text-lg text-gray-800 leading-snug">{se.course_title}</h4>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-gray-400">Progreso:</span>
                            <span className="font-bold text-primary">{se.progress}%</span>
                          </div>
                          <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-primary" style={{ width: `${se.progress}%` }} />
                          </div>
                        </div>
                        <div className="mt-6">
                          {se.progress >= 100 ? (
                            <button className="btn btn-accent w-full" onClick={async () => {
                              const certRes = await request('/certificates/generate', 'POST', { enrollmentId: se.id });
                              if (certRes.success && certRes.data) {
                                setVerificationCode(certRes.data.certificate_code);
                                handleVerifyCert(certRes.data.certificate_code);
                                setCurrentView('verify-cert');
                              }
                            }}>Generar Certificado</button>
                          ) : (
                            <button className="btn btn-primary w-full" onClick={async () => {
                              const res = await request(`/courses/${se.course_id}`);
                              if (res.success && res.data) {
                                setSelectedCourse({ ...res.data, enrollmentId: se.id });
                              }
                            }}>Continuar Lecciones</button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Active Course Reader */}
                  {selectedCourse && (
                    <div className="glass-panel p-6 md:p-8 space-y-6">
                      <div className="flex justify-between items-center border-b border-gray-100 pb-4">
                        <h3 className="font-bold text-2xl text-gray-800">Aula Virtual: {selectedCourse.title}</h3>
                        <button className="btn btn-secondary text-xs px-3 py-1.5" onClick={() => { setSelectedCourse(null); setActiveLessonToView(null); }}>Cerrar Aula</button>
                      </div>

                      {/* Active Lesson Interactive Viewer Panel */}
                      {activeLessonToView && (
                        <div className="glass-panel p-6 bg-slate-900 text-white rounded-2xl space-y-4 animate-fade-in relative">
                          <button className="absolute top-4 right-4 text-gray-400 hover:text-white text-2xl font-light cursor-pointer" onClick={() => setActiveLessonToView(null)}>×</button>
                          <span className="bg-yellow-400 text-slate-900 text-3xs font-extrabold uppercase px-2 py-0.5 rounded-full inline-block">Visualizando Recurso</span>
                          <h4 className="font-extrabold text-xl text-yellow-400 leading-snug">{activeLessonToView.title}</h4>
                          <p className="text-xs text-gray-300">{activeLessonToView.description}</p>
                          
                          <div className="w-full flex justify-center bg-black/40 rounded-xl overflow-hidden p-2 min-h-[300px]">
                            {/* 1. YouTube Video Embed */}
                            {(activeLessonToView.content_url && (activeLessonToView.content_url.includes('youtube.com') || activeLessonToView.content_url.includes('youtu.be'))) ? (
                              <iframe 
                                className="w-full aspect-video max-h-[480px] rounded-lg border-none"
                                src={`https://www.youtube.com/embed/${activeLessonToView.content_url.split('v=')[1]?.split('&')[0] || activeLessonToView.content_url.split('/').pop()}`}
                                title="YouTube video player"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              ></iframe>
                            ) : activeLessonToView.content_type === 'video' && activeLessonToView.content_url ? (
                              /* 2. Direct MP4 Video Player */
                              <video controls className="w-full aspect-video max-h-[480px] rounded-lg shadow-md" src={activeLessonToView.content_url}></video>
                            ) : activeLessonToView.content_type === 'pdf' && activeLessonToView.content_url ? (
                              /* 3. PDF Viewer */
                              <iframe src={activeLessonToView.content_url} className="w-full h-[600px] rounded-lg bg-white border-none" title="PDF Viewer"></iframe>
                            ) : (activeLessonToView.content_url && (activeLessonToView.content_url.endsWith('.doc') || activeLessonToView.content_url.endsWith('.docx') || activeLessonToView.content_url.endsWith('.ppt') || activeLessonToView.content_url.endsWith('.pptx') || activeLessonToView.content_url.endsWith('.xls') || activeLessonToView.content_url.endsWith('.xlsx'))) ? (
                              /* 4. PPT / Doc Document Viewer via MS Office */
                              <iframe src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(activeLessonToView.content_url.startsWith('http') ? activeLessonToView.content_url : window.location.origin + activeLessonToView.content_url)}`} className="w-full h-[600px] rounded-lg bg-white border-none" title="Document Viewer"></iframe>
                            ) : (activeLessonToView.content_url && (activeLessonToView.content_url.match(/\.(jpeg|jpg|gif|png|webp)/i) || activeLessonToView.content_url.startsWith('data:image/'))) ? (
                              /* 5. Images Viewer */
                              <img src={activeLessonToView.content_url} alt={activeLessonToView.title} className="max-w-full max-h-[500px] object-contain rounded-lg shadow-lg" />
                            ) : activeLessonToView.content_type === 'link' && activeLessonToView.content_url ? (
                              /* 6. General External Link */
                              <div className="p-8 text-center space-y-4 flex flex-col justify-center items-center w-full">
                                <p className="text-sm text-gray-300">Este recurso está enlazado a un sitio web externo:</p>
                                <a href={activeLessonToView.content_url} target="_blank" rel="noopener noreferrer" className="btn btn-accent inline-flex items-center gap-1.5 px-6 font-bold py-2.5">
                                  Abrir Enlace Externo ↗
                                </a>
                              </div>
                            ) : (
                              /* 7. Markdown or Rich Text Body */
                              <div className="p-6 text-gray-200 text-sm leading-relaxed max-w-none prose prose-invert bg-slate-800 rounded-lg w-full overflow-y-auto max-h-[500px]">
                                {activeLessonToView.content_body || 'No hay contenido adicional para este recurso.'}
                              </div>
                            )}
                          </div>
                          <div className="flex justify-between items-center pt-2">
                            <span className="text-[10px] text-gray-400 uppercase font-mono tracking-wider">Formato: {activeLessonToView.content_type}</span>
                            <button className="btn btn-accent text-xs px-4 py-1.5" onClick={async () => {
                              const completeRes = await request(`/lessons/${activeLessonToView.id}/complete`, 'POST');
                              if (completeRes.success) {
                                uiDialog.alert({ title: '¡Lección completada!', message: '¡Lección completada con éxito!', variant: 'success' });
                                fetchStudentCourses();
                                setSelectedCourse({
                                  ...selectedCourse,
                                  progress: completeRes.data.progress
                                });
                                setActiveLessonToView(null);
                              }
                            }}>
                              ✓ Marcar como Completado
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Course Modules and Lessons list */}
                      {selectedCourse.modules?.map((m: any) => (
                        <div key={m.id} className="space-y-4">
                          <h4 className="font-bold text-lg border-b border-gray-100 pb-2 text-gray-800">{m.title}</h4>
                          <div className="flex flex-col gap-3">
                            {m.lessons?.map((l: any) => (
                              <div key={l.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 border border-gray-100 rounded-xl hover:bg-gray-50 transition-colors gap-3 cursor-pointer" onClick={() => setActiveLessonToView(l)}>
                                <div>
                                  <h5 className="font-bold text-sm text-gray-800 hover:text-primary transition-colors flex items-center gap-1.5">
                                    <span className="text-primary-dark">📖</span> {l.title}
                                  </h5>
                                  <span className="text-3xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-bold uppercase">Tipo: {l.content_type.toUpperCase()}</span>
                                </div>
                                <div className="flex gap-2 w-full sm:w-auto" onClick={(e) => e.stopPropagation()}>
                                  <button className="btn btn-secondary text-2xs px-3 py-1.5 flex-1 sm:flex-initial" onClick={() => setActiveLessonToView(l)}>
                                    Visualizar
                                  </button>
                                  <button className="btn btn-primary text-2xs px-3 py-1.5 flex-1 sm:flex-initial" onClick={async () => {
                                    const completeRes = await request(`/lessons/${l.id}/complete`, 'POST');
                                    if (completeRes.success) {
                                      uiDialog.alert({ title: '¡Lección completada!', message: 'Lección completada.', variant: 'success' });
                                      fetchStudentCourses();
                                      setSelectedCourse({
                                        ...selectedCourse,
                                        progress: completeRes.data.progress
                                      });
                                    }
                                  }}>
                                    ✓ Completar
                                  </button>
                                </div>
                              </div>
                            ))}
                            {(!m.lessons || m.lessons.length === 0) && (
                              <p className="text-xs text-gray-400 italic">No hay material en esta unidad.</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tareas y Evaluaciones del Alumno (Solo Estudiantes Institucionales) */}
                  {Boolean(user.is_institutional) && (
                    <div className="space-y-4 pt-8 border-t border-gray-200">
                      <h3 className="font-bold text-xl text-gray-800">Mis Evaluaciones y Tareas: Educación Religiosa</h3>
                      <NovaClassworkManager
                        role="estudiante"
                        user={user}
                        activeClassroomGrade={user.grade || 4}
                        activeClassroomSection={user.section || 'B'}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* BOOK CRUD MODAL */}
      {showBookModal && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleSaveBook}>
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-gray-800 font-sans">{editingBook ? 'Editar Libro' : 'Nuevo Libro'}</h3>
              <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowBookModal(false)}>×</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group sm:col-span-2">
                <label className="form-label text-xs font-bold">Título</label>
                <input type="text" className="form-control" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} required />
              </div>
              <div className="form-group sm:col-span-2">
                <label className="form-label text-xs font-bold">Subtítulo</label>
                <input type="text" className="form-control" value={bookForm.subtitle} onChange={(e) => setBookForm({ ...bookForm, subtitle: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Grado</label>
                <select className="form-control" value={bookForm.grade} onChange={(e) => setBookForm({ ...bookForm, grade: parseInt(e.target.value) })}>
                  {[1,2,3,4,5].map(g => <option key={g} value={g}>{g}° de Secundaria</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">ISBN</label>
                <input type="text" className="form-control" value={bookForm.isbn} onChange={(e) => setBookForm({ ...bookForm, isbn: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Precio Digital</label>
                <input type="number" step="0.01" className="form-control" value={bookForm.digital_price} onChange={(e) => setBookForm({ ...bookForm, digital_price: parseFloat(e.target.value) })} required />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Precio Físico</label>
                <input type="number" step="0.01" className="form-control" value={bookForm.physical_price} onChange={(e) => setBookForm({ ...bookForm, physical_price: parseFloat(e.target.value) })} required />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Stock Físico</label>
                <input type="number" className="form-control" value={bookForm.stock} onChange={(e) => setBookForm({ ...bookForm, stock: parseInt(e.target.value) })} required />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Estado</label>
                <select className="form-control" value={bookForm.status} onChange={(e) => setBookForm({ ...bookForm, status: e.target.value })}>
                  <option value="published">Publicado</option>
                  <option value="draft">Borrador</option>
                </select>
              </div>
              
              <div className="form-group sm:col-span-2">
                <label className="form-label text-xs font-bold">Carátula del Libro (URL o Subir archivo)</label>
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input type="text" className="form-control flex-1 text-xs" value={bookForm.cover_url} onChange={(e) => setBookForm({ ...bookForm, cover_url: e.target.value })} placeholder="URL de la imagen..." />
                    <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                      <Upload className="w-4 h-4" /> Subir
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setBookForm({ ...bookForm, cover_url: url }))} />
                    </label>
                  </div>
                  {bookForm.cover_url ? (
                    <div className="relative group border rounded-xl overflow-hidden shadow-2xs h-32 bg-gray-50 flex items-center justify-center animate-fade-in">
                      <img src={bookForm.cover_url} alt="Previsualización" className="w-full h-full object-contain" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button type="button" className="btn btn-secondary text-2xs py-1 px-2.5 bg-white text-gray-800" onClick={() => setBookForm({ ...bookForm, cover_url: '' })}>Eliminar</button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-4 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative animate-fade-in">
                      <Upload className="w-6 h-6 text-gray-400 group-hover:text-primary transition-colors" />
                      <span className="text-2xs text-gray-500 font-medium">Subir carátula desde PC</span>
                      <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setBookForm({ ...bookForm, cover_url: url }))} />
                    </div>
                  )}
                </div>
              </div>

              <div className="form-group sm:col-span-2">
                <label className="form-label text-xs font-bold">Descripción corta</label>
                <textarea className="form-control h-20" value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} />
              </div>
            </div>
            <button className="btn btn-primary w-full py-3 mt-4" type="submit">Guardar Libro</button>
          </form>
        </div>
      )}

      {/* COURSE CRUD MODAL */}
      {showCourseModal && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleSaveCourse}>
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-gray-800 font-sans">{editingCourse ? 'Editar Capacitación' : 'Registrar Capacitación'}</h3>
              <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowCourseModal(false)}>×</button>
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Título del Curso</label>
              <input type="text" className="form-control" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} required />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label text-xs font-bold">Precio (S/.)</label>
                <input type="number" className="form-control" value={courseForm.price} onChange={(e) => setCourseForm({ ...courseForm, price: parseFloat(e.target.value) })} required />
              </div>
              <div className="form-group">
                <label className="form-label text-xs font-bold">Horas Lectivas</label>
                <input type="number" className="form-control" value={courseForm.duration_hours} onChange={(e) => setCourseForm({ ...courseForm, duration_hours: parseInt(e.target.value) })} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Portada del Curso (URL o Archivo)</label>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input type="text" className="form-control flex-1 text-xs" value={courseForm.cover_url} onChange={(e) => setCourseForm({ ...courseForm, cover_url: e.target.value })} placeholder="URL de la imagen..." />
                  <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                    <Upload className="w-4 h-4" /> Subir
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setCourseForm({ ...courseForm, cover_url: url }))} />
                  </label>
                </div>
                {courseForm.cover_url ? (
                  <div className="relative group border rounded-xl overflow-hidden shadow-2xs h-32 bg-gray-50 flex items-center justify-center animate-fade-in">
                    <img src={courseForm.cover_url} alt="Portada" className="w-full h-full object-contain" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button type="button" className="btn btn-secondary text-2xs py-1 px-2.5 bg-white text-gray-800" onClick={() => setCourseForm({ ...courseForm, cover_url: '' })}>Eliminar</button>
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-4 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative animate-fade-in">
                    <Upload className="w-6 h-6 text-gray-400 group-hover:text-primary transition-colors" />
                    <span className="text-2xs text-gray-500 font-medium">Subir portada desde PC</span>
                    <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setCourseForm({ ...courseForm, cover_url: url }))} />
                  </div>
                )}
              </div>
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Descripción</label>
              <textarea className="form-control h-20" value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} />
            </div>
            <button className="btn btn-primary w-full py-3 animate-pulse-subtle" type="submit">{editingCourse ? 'Guardar Cambios' : 'Crear Curso'}</button>
          </form>
        </div>
      )}

      {/* MODULE MODAL */}
      {showModuleModal && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form className="glass-panel w-full max-w-md max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleCreateModule}>
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-gray-800 font-sans font-sans">Nuevo Módulo / Unidad</h3>
              <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowModuleModal(false)}>×</button>
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Título del Módulo</label>
              <input type="text" className="form-control" value={moduleForm.title} onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })} required />
            </div>
            
            <div className="form-group">
              <label className="form-label text-xs font-bold">Imagen de Módulo (Opcional - URL o Archivo)</label>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input type="text" className="form-control flex-1 text-xs" value={moduleForm.image_url || ''} onChange={(e) => setModuleForm({ ...moduleForm, image_url: e.target.value })} placeholder="URL de la imagen..." />
                  <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                    <Upload className="w-4 h-4" /> Subir
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setModuleForm({ ...moduleForm, image_url: url }))} />
                  </label>
                </div>
                {moduleForm.image_url ? (
                  <div className="relative group border rounded-xl overflow-hidden shadow-2xs h-24 bg-gray-50 flex items-center justify-center animate-fade-in">
                    <img src={moduleForm.image_url} alt="Imagen módulo" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button type="button" className="btn btn-secondary text-2xs py-1 px-2.5 bg-white text-gray-800" onClick={() => setModuleForm({ ...moduleForm, image_url: '' })}>Eliminar</button>
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-3 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative animate-fade-in">
                    <Upload className="w-5 h-5 text-gray-400 group-hover:text-primary transition-colors" />
                    <span className="text-2xs text-gray-500 font-medium">Subir imagen desde PC</span>
                    <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setModuleForm({ ...moduleForm, image_url: url }))} />
                  </div>
                )}
              </div>
            </div>

            <button className="btn btn-primary w-full py-3" type="submit">Crear Módulo</button>
          </form>
        </div>
      )}

      {/* LESSON MODAL */}
      {showLessonModal && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form className="glass-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleCreateLesson}>
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-gray-800 font-sans">Nuevo Material / Lección</h3>
              <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowLessonModal(false)}>×</button>
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Título</label>
              <input type="text" className="form-control" value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Tipo de Contenido</label>
              <select className="form-control" value={lessonForm.content_type} onChange={(e) => setLessonForm({ ...lessonForm, content_type: e.target.value })}>
                <option value="video">Video (URL YouTube)</option>
                <option value="pdf">Lectura PDF (URL o Archivo)</option>
                <option value="text">Texto Informativo</option>
                <option value="link">Enlace Externo</option>
              </select>
            </div>
            
            <div className="form-group">
              <label className="form-label text-xs font-bold">Recurso / Archivo (URL o Subir archivo)</label>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <input type="text" className="form-control flex-1 text-xs" value={lessonForm.content_url} onChange={(e) => setLessonForm({ ...lessonForm, content_url: e.target.value })} placeholder="URL, enlace o archivo..." />
                  <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                    <Upload className="w-4 h-4" /> Subir
                    <input type="file" accept="image/*,application/pdf,.doc,.docx" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setLessonForm({ ...lessonForm, content_url: url }))} />
                  </label>
                </div>
                {lessonForm.content_url ? (
                  <div className="relative group border rounded-xl overflow-hidden shadow-2xs p-3 bg-gray-50 flex items-center justify-between gap-2 animate-fade-in">
                    <span className="text-[10px] text-gray-505 truncate flex-1 font-mono">{lessonForm.content_url}</span>
                    <button type="button" className="text-error font-bold text-2xs cursor-pointer shrink-0 hover:underline" onClick={() => setLessonForm({ ...lessonForm, content_url: '' })}>Eliminar</button>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-4 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative animate-fade-in">
                    <Upload className="w-6 h-6 text-gray-400 group-hover:text-primary transition-colors" />
                    <span className="text-2xs text-gray-500 font-medium">Subir archivo/imagen desde PC</span>
                    <input type="file" accept="image/*,application/pdf,.doc,.docx" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setLessonForm({ ...lessonForm, content_url: url }))} />
                  </div>
                )}
              </div>
            </div>

            <button className="btn btn-primary w-full py-3" type="submit">Agregar Material</button>
          </form>
        </div>
      )}

      {/* GRADING DIALOG */}
      {gradingSubmission && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form className="glass-panel w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleGradeSubmission}>
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-gray-800 font-sans">Calificar Entrega: {gradingSubmission.user_name}</h3>
              <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setGradingSubmission(null)}>×</button>
            </div>
            
            <div className="space-y-3 max-h-60 overflow-y-auto border-y border-gray-100 py-3 text-xs text-gray-700">
              <h4 className="font-bold text-slate-800">Respuestas del estudiante:</h4>
              {gradingSubmission.answers?.map((ans: any, aIdx: number) => (
                <div key={aIdx} className="bg-gray-50 p-2.5 rounded border border-gray-150 space-y-1">
                  <p className="font-bold font-sans">P{aIdx + 1}: {ans.question_text}</p>
                  <p className="font-mono text-primary font-bold">Respuesta: {ans.answer_text}</p>
                </div>
              ))}
            </div>

            <div className="form-group">
              <label className="form-label text-xs font-bold">Nota Final (0 a 20)</label>
              <input type="number" min="0" max="20" className="form-control" value={gradingForm.score} onChange={(e) => setGradingForm({ ...gradingForm, score: parseInt(e.target.value) })} required />
            </div>
            <div className="form-group">
              <label className="form-label text-xs font-bold">Retroalimentación / Comentario</label>
              <textarea className="form-control h-20" value={gradingForm.feedback} onChange={(e) => setGradingForm({ ...gradingForm, feedback: e.target.value })} placeholder="Escriba comentarios para el alumno..." />
            </div>
            <button className="btn btn-primary w-full py-3" type="submit">Registrar Calificación</button>
          </form>
        </div>
      )}

      {/* STUDENT RESOLUTION DIALOG */}
      {activeAssessmentForStudent && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <form className="glass-panel w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-4 rounded-2xl shadow-premium relative animate-slide-up" onSubmit={handleStudentSubmitAssessment}>
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-primary font-sans">{activeAssessmentForStudent.title}</h3>
              <button type="button" className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setActiveAssessmentForStudent(null)}>×</button>
            </div>
            <p className="text-xs text-gray-500">Puntaje Máximo: {activeAssessmentForStudent.max_score} puntos | Por favor, responda cada pregunta antes de enviar.</p>
            
            {activeAssessmentForStudent.image_url && (
              <div className="border border-gray-150 rounded-xl overflow-hidden shadow-2xs max-h-48 flex justify-center bg-gray-50 p-2">
                <img src={activeAssessmentForStudent.image_url} alt="Recurso de evaluación" className="h-full object-contain" />
              </div>
            )}
            
            <div className="space-y-4 py-4 border-y border-gray-100">
              {activeAssessmentForStudent.questions?.map((q: any, qIdx: number) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-bold text-gray-800 font-sans">{qIdx + 1}. {q.text}</p>
                  
                  {q.type === 'multiple_choice' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-2 animate-fade-in">
                      {q.options?.map((opt: string, oIdx: number) => (
                        <label key={oIdx} className="flex gap-2 items-center text-xs font-medium cursor-pointer">
                          <input type="radio" name={`q_${q.id}`} value={oIdx.toString()} checked={studentAnswers[q.id] === oIdx.toString()} onChange={(e) => setStudentAnswers({ ...studentAnswers, [q.id]: e.target.value })} required />
                          {opt}
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === 'true_false' && (
                    <div className="flex gap-4 pl-2 animate-fade-in">
                      {['Verdadero', 'Falso'].map(opt => (
                        <label key={opt} className="flex gap-2 items-center text-xs font-medium cursor-pointer">
                          <input type="radio" name={`q_${q.id}`} value={opt} checked={studentAnswers[q.id] === opt} onChange={(e) => setStudentAnswers({ ...studentAnswers, [q.id]: e.target.value })} required />
                          {opt}
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === 'open' && (
                    <textarea className="form-control text-xs h-16" value={studentAnswers[q.id] || ''} onChange={(e) => setStudentAnswers({ ...studentAnswers, [q.id]: e.target.value })} placeholder="Escriba su respuesta detallada aquí..." required />
                  )}
                </div>
              ))}
            </div>

            <button className="btn btn-primary w-full py-3" type="submit">Enviar Respuestas</button>
          </form>
        </div>
      )}

      {/* AUTH MODAL */}
      {/* AUTH MODAL */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs flex justify-center items-center z-50 p-4 animate-fade-in">
          <div className="glass-panel w-full max-w-md max-h-[90vh] overflow-y-auto p-6 md:p-8 bg-white space-y-6 rounded-2xl shadow-premium relative animate-slide-up">
            <div className="flex justify-between items-center pb-2 border-b border-gray-155">
              <h3 className="font-extrabold text-xl text-gray-800 font-sans">{authMode === 'login' ? 'Iniciar Sesión' : 'Registrarse'}</h3>
              <button className="text-2xl font-light hover:text-gray-500 cursor-pointer" onClick={() => setShowAuthModal(false)}>×</button>
            </div>
            
            {authMode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Correo Electrónico o DNI</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Ej. correo@ejemplo.com o 62712374"
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Contraseña</label>
                  <input type="password" className="form-control" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} required />
                </div>
                <button className="btn btn-primary w-full py-3 mt-4" type="submit">Ingresar</button>
                <p className="text-center text-xs text-gray-400 mt-4">
                  ¿No tiene una cuenta? <span className="text-primary cursor-pointer font-bold" onClick={() => setAuthMode('register')}>Regístrese aquí</span>
                </p>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Nombre Completo</label>
                  <input type="text" className="form-control" value={registerForm.name} onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Correo Electrónico</label>
                  <input type="email" className="form-control" value={registerForm.email} onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Contraseña</label>
                  <input type="password" className="form-control" value={registerForm.password} onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Tipo de Usuario</label>
                  <select className="form-control" value={registerForm.role} onChange={(e) => setRegisterForm({ ...registerForm, role: e.target.value })}>
                    <option value="docente">Docente / Profesor</option>
                    <option value="estudiante">Estudiante / Alumno</option>
                  </select>
                  <p className="text-[11px] text-gray-500 mt-1.5 leading-relaxed">
                    El registro público habilita compras, gestión de pedidos y pagos. Los accesos institucionales de aula los asigna tu institución o docente.
                  </p>
                </div>
                
                <div className="form-group">
                  <label className="form-label text-xs font-bold">Foto de Perfil (Opcional - URL o Archivo)</label>
                  <div className="flex flex-col gap-2">
                    <div className="flex gap-2">
                      <input type="text" className="form-control flex-1 text-xs" value={registerForm.avatar_url || ''} onChange={(e) => setRegisterForm({ ...registerForm, avatar_url: e.target.value })} placeholder="URL de su foto..." />
                      <label className="btn btn-secondary text-xs shrink-0 cursor-pointer flex items-center justify-center gap-1">
                        <Upload className="w-4 h-4" /> Subir
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(e, (url) => setRegisterForm({ ...registerForm, avatar_url: url }))} />
                      </label>
                    </div>
                    {registerForm.avatar_url ? (
                      <div className="relative group border rounded-full overflow-hidden shadow-2xs w-20 h-20 mx-auto bg-gray-50 flex items-center justify-center">
                        <img src={registerForm.avatar_url} alt="Foto de perfil" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <button type="button" className="text-[10px] text-white hover:underline" onClick={() => setRegisterForm({ ...registerForm, avatar_url: '' })}>Eliminar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="border-2 border-dashed border-gray-250 hover:border-primary/50 transition-all rounded-xl p-3 bg-gray-50/50 flex flex-col items-center justify-center gap-1 group cursor-pointer relative">
                        <Upload className="w-5 h-5 text-gray-400 group-hover:text-primary transition-colors" />
                        <span className="text-2xs text-gray-500 font-medium">Subir foto desde PC</span>
                        <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => handleImageUpload(e, (url) => setRegisterForm({ ...registerForm, avatar_url: url }))} />
                      </div>
                    )}
                  </div>
                </div>

                <button className="btn btn-primary w-full py-3 mt-4" type="submit">Crear Cuenta</button>
                <p className="text-center text-xs text-gray-400 mt-4">
                  ¿Ya tiene una cuenta? <span className="text-primary cursor-pointer font-bold" onClick={() => setAuthMode('login')}>Inicie sesión aquí</span>
                </p>
              </form>
            )}
          </div>
        </div>
      )}

      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
      />

      {/* PRODUCT DETAIL MODAL */}
      <ProductDetailModal
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        onAddBook={(book, format, qty, goToCart) => addToCart(book, format, qty, goToCart)}
        onAddCourse={(course, goToCart) => addCourseToCart(course, goToCart)}
      />

      {/* CART TOAST NOTIFICATION */}
      {cartToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-3 animate-slide-up max-w-sm">
          <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold flex-1">{cartToast}</span>
          <button
            type="button"
            onClick={() => {
              setCartToast(null);
              setCurrentView('cart');
            }}
            className="text-xs font-black bg-[#E11D48] hover:bg-[#BE123C] text-white px-3 py-1.5 rounded-xl shrink-0 cursor-pointer"
          >
            Ver Carrito ({cart.reduce((s, i) => s + i.quantity, 0)})
          </button>
        </div>
      )}

      {/* FOOTER */}
      <footer className="bg-gray-950 text-gray-400 py-10 mt-auto border-t border-gray-900">
        <div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <div>
            <h4 className="font-extrabold text-white text-md">{landingConfig.footerBrandTitle}</h4>
            <p className="text-xs text-gray-500 mt-1">{landingConfig.footerBrandSubtitle}</p>
          </div>
          <p className="text-xs text-gray-500">{landingConfig.footerCopyright}</p>
        </div>
      </footer>
    </div>
  );
}
