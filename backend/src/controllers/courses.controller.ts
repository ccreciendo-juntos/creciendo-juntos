import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { run, query, getOne } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { logAudit } from '../utils/audit';

export const listCourses = async (req: AuthenticatedRequest, res: Response) => {
  const { status } = req.query;
  let sql = `SELECT * FROM courses WHERE 1=1`;
  const params: any[] = [];

  if (req.user && ['admin', 'super_admin'].includes(req.user.role)) {
    if (status) {
      sql += ` AND status = ?`;
      params.push(status);
    }
  } else {
    sql += ` AND status = 'published'`;
  }

  try {
    const courses = await query(sql, params);
    return res.status(200).json({
      success: true,
      data: courses
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al listar los cursos.' }
    });
  }
};

export const getCourseDetails = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;

  try {
    const course = await getOne(`SELECT * FROM courses WHERE id = ?`, [id]);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: { code: 'COURSE_NOT_FOUND', message: 'Curso no encontrado.' }
      });
    }

    const modules = await query(
      `SELECT * FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC`,
      [id]
    );

    for (const m of modules) {
      m.lessons = await query(
        `SELECT id, title, description, content_type, content_url, content_body, sort_order FROM lessons WHERE module_id = ? ORDER BY sort_order ASC`,
        [m.id]
      );
    }

    let completedLessonIds: string[] = [];
    if (req.user?.id) {
      await ensureCourseInteractiveTables();
      const enrollment = await getOne(
        `SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?`,
        [req.user.id, id]
      );
      if (enrollment) {
        const doneRows = await query(
          `SELECT lesson_id FROM lesson_completions WHERE enrollment_id = ?`,
          [enrollment.id]
        );
        completedLessonIds = (doneRows || []).map((r: any) => r.lesson_id);
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        ...course,
        modules,
        completedLessonIds
      }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al obtener el detalle del curso.' }
    });
  }
};

export const createCourse = async (req: AuthenticatedRequest, res: Response) => {
  const { title, description, price, duration_hours, cover_url, minimum_score, progress_required, status } = req.body;

  if (!title || price === undefined || !duration_hours) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Título, precio y horas son campos obligatorios.' }
    });
  }

  const courseId = `course_${Date.now()}`;
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  const now = new Date().toISOString();

  try {
    await run(
      `INSERT INTO courses (id, title, slug, description, price, duration_hours, cover_url, minimum_score, progress_required, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        courseId,
        title,
        slug,
        description || null,
        parseFloat(price),
        parseInt(duration_hours),
        cover_url || null,
        minimum_score ? parseFloat(minimum_score) : 14.0,
        progress_required ? parseInt(progress_required) : 100,
        status || 'draft',
        now,
        now
      ]
    );

    await logAudit(req.user?.id || null, 'CREATE_COURSE', 'courses', courseId, req.ip || null);

    return res.status(201).json({
      success: true,
      message: 'Curso creado con éxito.',
      data: { id: courseId, title, slug }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al registrar el curso.' }
    });
  }
};

export const getStudentCourses = async (req: AuthenticatedRequest, res: Response) => {
  const userId = req.user?.id;

  try {
    const enrollments = await query(
      `SELECT e.*, c.title as course_title, c.cover_url as course_cover, c.duration_hours as course_hours
       FROM enrollments e
       JOIN courses c ON e.course_id = c.id
       WHERE e.user_id = ?`,
      [userId]
    );

    return res.status(200).json({
      success: true,
      data: enrollments
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al obtener sus cursos.' }
    });
  }
};

export const completeLesson = async (req: AuthenticatedRequest, res: Response) => {
  const { id: lessonId } = req.params; // Lesson ID
  const userId = req.user?.id;

  try {
    const lesson = await getOne(
      `SELECT l.id, m.course_id FROM lessons l
       JOIN course_modules m ON l.module_id = m.id
       WHERE l.id = ?`,
      [lessonId]
    );

    if (!lesson) {
      return res.status(404).json({
        success: false,
        error: { code: 'LESSON_NOT_FOUND', message: 'Lección no encontrada.' }
      });
    }

    const enrollment = await getOne(
      `SELECT id, progress FROM enrollments WHERE user_id = ? AND course_id = ?`,
      [userId, lesson.course_id]
    );

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        error: { code: 'NOT_ENROLLED', message: 'No se encuentra matriculado en este curso.' }
      });
    }

    await ensureCourseInteractiveTables();
    await run(
      `INSERT OR IGNORE INTO lesson_completions (enrollment_id, lesson_id, completed_at) VALUES (?, ?, ?)`,
      [enrollment.id, lessonId, new Date().toISOString()]
    );

    const totalRow = await getOne(
      `SELECT COUNT(*) as total FROM lessons l JOIN course_modules m ON l.module_id = m.id WHERE m.course_id = ?`,
      [lesson.course_id]
    );
    const doneRows = await query(
      `SELECT lesson_id FROM lesson_completions WHERE enrollment_id = ?`,
      [enrollment.id]
    );

    const totalLessons = Number(totalRow?.total || 0);
    const completedLessonIds = (doneRows || []).map((r: any) => r.lesson_id);
    const currentProgress =
      totalLessons > 0
        ? Math.min(Math.round((completedLessonIds.length / totalLessons) * 100), 100)
        : Math.min(enrollment.progress + 25, 100);
    const now = new Date().toISOString();

    await run(
      `UPDATE enrollments SET progress = ?, updated_at = ? WHERE id = ?`,
      [currentProgress, now, enrollment.id]
    );

    return res.status(200).json({
      success: true,
      message: 'Progreso de lección registrado.',
      data: { progress: currentProgress, completedLessonIds }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al registrar progreso de lección.' }
    });
  }
};

export const generateCertificate = async (req: AuthenticatedRequest, res: Response) => {
  const { enrollmentId } = req.body;

  try {
    const enrollment = await getOne(
      `SELECT e.*, c.title as course_title, c.duration_hours, u.name as user_name
       FROM enrollments e
       JOIN courses c ON e.course_id = c.id
       JOIN users u ON e.user_id = u.id
       WHERE e.id = ?`,
      [enrollmentId]
    );

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        error: { code: 'ENROLLMENT_NOT_FOUND', message: 'Matrícula no encontrada.' }
      });
    }

    if (enrollment.progress < 100) {
      return res.status(400).json({
        success: false,
        error: { code: 'INCOMPLETE_COURSE', message: 'Debe completar el 100% del curso para certificarse.' }
      });
    }

    const certificateCode = `CERT-${enrollment.course_id.slice(-4).toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const certId = `cert_${Date.now()}`;
    const now = new Date().toISOString();

    // Verify if already certified
    const existingCert = await getOne(`SELECT * FROM certificates WHERE enrollment_id = ?`, [enrollmentId]);
    if (existingCert) {
      return res.status(200).json({
        success: true,
        message: 'El certificado ya había sido generado.',
        data: existingCert
      });
    }

    // Generate Certificate
    const qrUrl = `/certificados/verificar/${certificateCode}`;
    const pdfUrl = `/assets/certificados/${certId}.pdf`;

    await run(
      `INSERT INTO certificates (id, certificate_code, user_id, course_id, enrollment_id, issued_at, hours, pdf_url, qr_url, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'issued', ?, ?)`,
      [
        certId,
        certificateCode,
        enrollment.user_id,
        enrollment.course_id,
        enrollmentId,
        now,
        enrollment.duration_hours,
        pdfUrl,
        qrUrl,
        now,
        now
      ]
    );

    // Update enrollment status to completed
    await run(`UPDATE enrollments SET status = 'completed', updated_at = ? WHERE id = ?`, [now, enrollmentId]);

    const newCert = await getOne(`SELECT * FROM certificates WHERE id = ?`, [certId]);
    return res.status(201).json({
      success: true,
      message: 'Certificado emitido con éxito.',
      data: newCert
    });
  } catch (err) {
    console.error('Generate certificate error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al emitir el certificado.' }
    });
  }
};

export const verifyCertificatePublic = async (req: AuthenticatedRequest, res: Response) => {
  const { code } = req.params;

  try {
    const certs = await query(
      `SELECT cert.*, u.name as student_name, u.document_number as student_dni, c.title as course_title
       FROM certificates cert
       JOIN users u ON cert.user_id = u.id
       JOIN courses c ON cert.course_id = c.id
       WHERE cert.certificate_code = ? OR u.document_number = ?
       ORDER BY cert.issued_at DESC`,
      [code, code]
    );

    if (certs.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'CERTIFICATE_NOT_FOUND', message: 'No se encontraron certificados con el código o DNI ingresado.' }
      });
    }

    return res.status(200).json({
      success: true,
      data: certs[0], // first match for compatibility
      all: certs
    });
  } catch (err) {
    console.error('Verify certificate error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al verificar certificado.' }
    });
  }
};

export const createModule = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId } = req.params;
  const { title, sort_order } = req.body;
  if (!title) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Título es requerido.' }
    });
  }
  const moduleId = `mod_${Date.now()}`;
  const now = new Date().toISOString();
  try {
    await run(
      `INSERT INTO course_modules (id, course_id, title, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [moduleId, courseId, title, sort_order || 1, now, now]
    );
    await logAudit(req.user?.id || null, 'CREATE_MODULE', 'course_modules', moduleId, req.ip || null);
    return res.status(201).json({
      success: true,
      data: { id: moduleId, title, course_id: courseId }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al registrar el módulo.' }
    });
  }
};

export const createLesson = async (req: AuthenticatedRequest, res: Response) => {
  const { moduleId } = req.params;
  const { title, description, content_type, content_url, content_body, sort_order } = req.body;
  if (!title || !content_type) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Título y tipo de contenido son obligatorios.' }
    });
  }
  const lessonId = `les_${Date.now()}`;
  const now = new Date().toISOString();
  try {
    await run(
      `INSERT INTO lessons (id, module_id, title, description, content_type, content_url, content_body, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [lessonId, moduleId, title, description || null, content_type, content_url || null, content_body || null, sort_order || 1, now, now]
    );
    await logAudit(req.user?.id || null, 'CREATE_LESSON', 'lessons', lessonId, req.ip || null);
    return res.status(201).json({
      success: true,
      data: { id: lessonId, title, module_id: moduleId }
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al registrar la lección.' }
    });
  }
};

export const updateCourse = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { title, description, price, duration_hours, cover_url, minimum_score, progress_required, status } = req.body;

  if (!title || price === undefined || !duration_hours) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Título, precio y horas son campos obligatorios.' }
    });
  }

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
  const now = new Date().toISOString();

  try {
    const course = await getOne(`SELECT id FROM courses WHERE id = ?`, [id]);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: { code: 'COURSE_NOT_FOUND', message: 'Curso no encontrado.' }
      });
    }

    await run(
      `UPDATE courses SET title = ?, slug = ?, description = ?, price = ?, duration_hours = ?, cover_url = ?, minimum_score = ?, progress_required = ?, status = ?, updated_at = ? WHERE id = ?`,
      [
        title,
        slug,
        description || null,
        parseFloat(price),
        parseInt(duration_hours),
        cover_url || null,
        minimum_score ? parseFloat(minimum_score) : 14.0,
        progress_required ? parseInt(progress_required) : 100,
        status || 'draft',
        now,
        id
      ]
    );

    await logAudit(req.user?.id || null, 'UPDATE_COURSE', 'courses', id, req.ip || null);

    return res.status(200).json({
      success: true,
      message: 'Curso actualizado con éxito.'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al actualizar el curso.' }
    });
  }
};

export const deleteCourse = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;

  try {
    const course = await getOne(`SELECT id FROM courses WHERE id = ?`, [id]);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: { code: 'COURSE_NOT_FOUND', message: 'Curso no encontrado.' }
      });
    }

    await run(`DELETE FROM courses WHERE id = ?`, [id]);
    await logAudit(req.user?.id || null, 'DELETE_COURSE', 'courses', id, req.ip || null);

    return res.status(200).json({
      success: true,
      message: 'Curso eliminado con éxito.'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error al eliminar el curso.' }
    });
  }
};

export const registerCourseParticipant = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId, name, email, document_number } = req.body;

  if (!courseId || !name || !email) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Curso, nombre y correo son obligatorios.' }
    });
  }

  try {
    const course = await getOne(`SELECT id FROM courses WHERE id = ?`, [courseId]);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: { code: 'COURSE_NOT_FOUND', message: 'El curso especificado no existe.' }
      });
    }

    // Check if user exists
    let user = await getOne(`SELECT id FROM users WHERE email = ?`, [email]);
    let userId = user ? user.id : null;
    let tempPassword = '';

    if (!user) {
      // Create User
      userId = `usr_${Date.now()}_stud`;
      tempPassword = `temp_${Math.floor(100000 + Math.random() * 900000)}`;
      const hashedPassword = bcrypt.hashSync(tempPassword, 10);
      const now = new Date().toISOString();

      await run(
        `INSERT INTO users (id, name, email, password, phone, document_type, document_number, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, null, 'DNI', ?, 'active', ?, ?)`,
        [userId, name, email, hashedPassword, document_number || null, now, now]
      );

      // Assign Estudiante Role
      await run(`INSERT INTO user_roles (user_id, role_id) VALUES (?, 'estudiante')`, [userId]);

      // Create Student Profile
      const studentCode = `STD-${Date.now().toString().slice(-4)}-${Math.floor(10 + Math.random() * 90)}`;
      const profileId = `sprof_${Date.now()}`;
      await run(
        `INSERT INTO student_profiles (id, user_id, classroom_id, guardian_name, student_code, status, created_at, updated_at)
         VALUES (?, ?, null, null, ?, 'active', ?, ?)`,
        [profileId, userId, studentCode, now, now]
      );
    }

    // Check if already enrolled in this course
    const existingEnrollment = await getOne(`SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?`, [userId, courseId]);
    if (existingEnrollment) {
      return res.status(400).json({
        success: false,
        error: { code: 'ALREADY_ENROLLED', message: 'El participante ya está matriculado en este curso.' }
      });
    }

    const enrollmentId = `enr_${Date.now()}`;
    const now = new Date().toISOString();
    await run(
      `INSERT INTO enrollments (id, user_id, course_id, status, progress, score, created_at, updated_at)
       VALUES (?, ?, ?, 'active', 0, 0, ?, ?)`,
      [enrollmentId, userId, courseId, now, now]
    );

    await logAudit(req.user?.id || null, 'ENROLL_STUDENT_MANUAL', 'enrollments', enrollmentId, req.ip || null);

    return res.status(201).json({
      success: true,
      message: 'Participante matriculado con éxito.',
      data: {
        userId,
        name,
        email,
        tempPassword: tempPassword || null
      }
    });
  } catch (err) {
    console.error('Enroll student manual error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error interno al matricular participante.' }
    });
  }
};

export const importCourseParticipants = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId, participants } = req.body;

  if (!courseId || !participants || !Array.isArray(participants)) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Curso y lista de participantes requeridos.' }
    });
  }

  try {
    const course = await getOne(`SELECT id FROM courses WHERE id = ?`, [courseId]);
    if (!course) {
      return res.status(404).json({
        success: false,
        error: { code: 'COURSE_NOT_FOUND', message: 'El curso no existe.' }
      });
    }

    const importedList: any[] = [];
    const now = new Date().toISOString();

    for (const part of participants) {
      let user = await getOne(`SELECT id FROM users WHERE email = ?`, [part.email]);
      let userId = user ? user.id : null;
      let tempPassword = '';

      if (!user) {
        userId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
        tempPassword = `cj_${Math.floor(1000 + Math.random() * 9000)}`;
        const hashedPassword = bcrypt.hashSync(tempPassword, 10);
        const studentCode = `STD-${Date.now().toString().slice(-4)}-${Math.floor(10 + Math.random() * 90)}`;
        const profileId = `sprof_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;

        await run(
          `INSERT INTO users (id, name, email, password, phone, document_type, document_number, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, null, 'DNI', ?, 'active', ?, ?)`,
          [userId, part.name, part.email, hashedPassword, part.document_number || null, now, now]
        );

        await run(`INSERT INTO user_roles (user_id, role_id) VALUES (?, 'estudiante')`, [userId]);

        await run(
          `INSERT INTO student_profiles (id, user_id, classroom_id, guardian_name, student_code, status, created_at, updated_at)
           VALUES (?, ?, null, null, ?, 'active', ?, ?)`,
          [profileId, userId, studentCode, now, now]
        );
      }

      const isEnrolled = await getOne(`SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?`, [userId, courseId]);
      if (!isEnrolled) {
        const enrollmentId = `enr_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
        await run(
          `INSERT INTO enrollments (id, user_id, course_id, status, progress, score, created_at, updated_at)
           VALUES (?, ?, ?, 'active', 0, 0, ?, ?)`,
          [enrollmentId, userId, courseId, now, now]
        );

        importedList.push({
          name: part.name,
          email: part.email,
          tempPassword: tempPassword || 'cuenta existente'
        });
      }
    }

    await logAudit(req.user?.id || null, 'IMPORT_COURSE_PARTICIPANTS_BULK', 'courses', courseId, req.ip || null);

    return res.status(200).json({
      success: true,
      message: `Se matricularon ${importedList.length} participantes con éxito.`,
      data: importedList
    });
  } catch (err) {
    console.error('Import course participants error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error procesando la carga masiva al curso.' }
    });
  }
};

// =========================================================================
// INTERACTIVE COURSES SUITE: TEMPLATES, ACTIVITIES, COLLABORATION & CERTS
// =========================================================================

let interactiveTablesInitialized = false;

export const ensureCourseInteractiveTables = async () => {
  if (interactiveTablesInitialized) return;
  await run(`
    CREATE TABLE IF NOT EXISTS lesson_completions (
      enrollment_id TEXT NOT NULL,
      lesson_id TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (enrollment_id, lesson_id)
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS course_activities (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      module_id TEXT,
      title TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      config_json TEXT,
      max_score REAL DEFAULT 20,
      due_date TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS course_submissions (
      id TEXT PRIMARY KEY,
      activity_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT,
      answer_json TEXT,
      attachment_url TEXT,
      score REAL,
      feedback TEXT,
      status TEXT DEFAULT 'submitted',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS course_messages (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_role TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  interactiveTablesInitialized = true;
};

export const updateModule = async (req: AuthenticatedRequest, res: Response) => {
  const { moduleId } = req.params;
  const { title, sort_order } = req.body;
  try {
    await run(
      `UPDATE course_modules SET title = COALESCE(?, title), sort_order = COALESCE(?, sort_order), updated_at = ? WHERE id = ?`,
      [title || null, sort_order ?? null, new Date().toISOString(), moduleId]
    );
    return res.status(200).json({ success: true, message: 'Módulo actualizado.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al actualizar módulo.' } });
  }
};

export const deleteModule = async (req: AuthenticatedRequest, res: Response) => {
  const { moduleId } = req.params;
  try {
    await run(`DELETE FROM lessons WHERE module_id = ?`, [moduleId]);
    await run(`DELETE FROM course_modules WHERE id = ?`, [moduleId]);
    return res.status(200).json({ success: true, message: 'Módulo eliminado.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al eliminar módulo.' } });
  }
};

export const updateLesson = async (req: AuthenticatedRequest, res: Response) => {
  const { lessonId } = req.params;
  const { title, description, content_type, content_url, content_body, sort_order } = req.body;
  try {
    await run(
      `UPDATE lessons SET
         title = COALESCE(?, title),
         description = COALESCE(?, description),
         content_type = COALESCE(?, content_type),
         content_url = COALESCE(?, content_url),
         content_body = COALESCE(?, content_body),
         sort_order = COALESCE(?, sort_order),
         updated_at = ?
       WHERE id = ?`,
      [title ?? null, description ?? null, content_type ?? null, content_url ?? null, content_body ?? null, sort_order ?? null, new Date().toISOString(), lessonId]
    );
    return res.status(200).json({ success: true, message: 'Lección actualizada.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al actualizar lección.' } });
  }
};

export const deleteLesson = async (req: AuthenticatedRequest, res: Response) => {
  const { lessonId } = req.params;
  try {
    await run(`DELETE FROM lessons WHERE id = ?`, [lessonId]);
    return res.status(200).json({ success: true, message: 'Lección eliminada.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al eliminar lección.' } });
  }
};

const COURSE_TEMPLATES: Record<string, Array<{ title: string; lessons: Array<{ title: string; content_type: string; description: string; content_body: string }> }>> = {
  cneb_secuencia: [
    {
      title: 'Fase 1: Motivación y Saberes Previos',
      lessons: [
        {
          title: 'Situación Significativa y Video Disparador',
          content_type: 'scenario',
          description: 'Escenario inicial para activar la reflexión pedagógica.',
          content_body: 'Propósito: Analizar la situación significativa del aula y recoger los saberes previos de los participantes mediante preguntas retadoras.'
        }
      ]
    },
    {
      title: 'Fase 2: Profundización Doctrinal y Pedagógica',
      lessons: [
        {
          title: 'Guía Metodológica CNEB (Lectura Base)',
          content_type: 'text',
          description: 'Fundamentación doctrinal y competencias del área.',
          content_body: 'Competencias del Currículo Nacional de Educación Religiosa: Construye su identidad como persona humana y Asume la experiencia del encuentro personal y comunitario con Dios.'
        }
      ]
    },
    {
      title: 'Fase 3: Aplicación Práctica y Taller Colaborativo',
      lessons: [
        {
          title: 'Diseño de Sesión / Ficha de Aprendizaje',
          content_type: 'text',
          description: 'Orientaciones para elaborar el producto práctico en el aula.',
          content_body: 'Elabora una ficha de aprendizaje aplicando la secuencia metodológica (Ver, Juzgar, Actuar, Celebrar y Evaluar) y compártela en la pestaña Actividades.'
        }
      ]
    },
    {
      title: 'Fase 4: Evaluación y Certificación',
      lessons: [
        {
          title: 'Síntesis y Cierre del Curso',
          content_type: 'text',
          description: 'Completa el cuestionario final para obtener tu certificado QR.',
          content_body: '¡Felicitaciones por llegar a la fase final! Completa las actividades evaluativas y marca todas las lecciones como completadas para emitir tu certificado.'
        }
      ]
    }
  ],
  taller_practico: [
    {
      title: 'Módulo 1: Fundamentos y Herramientas Digitales',
      lessons: [
        {
          title: 'Bienvenida y Ruta del Taller',
          content_type: 'text',
          description: 'Objetivos, cronograma y herramientas colaborativas.',
          content_body: 'Bienvenido al taller práctico. Revisa los recursos multimedia y participa en el muro colaborativo.'
        }
      ]
    },
    {
      title: 'Módulo 2: Laboratorio Interactivo',
      lessons: [
        {
          title: 'Caso Práctico Guiado',
          content_type: 'scenario',
          description: 'Resolución paso a paso de un escenario real en aula.',
          content_body: 'Analiza el caso propuesto, selecciona la estrategia didáctica más pertinente y fundamenta tu decisión.'
        }
      ]
    },
    {
      title: 'Módulo 3: Producto Final y Evaluación',
      lessons: [
        {
          title: 'Entrega de Evidencia Final',
          content_type: 'text',
          description: 'Sube tu evidencia o enlace en la sección Actividades.',
          content_body: 'Adjunta tu presentación PPT, PDF o enlace de trabajo en la pestaña Actividades para recibir retroalimentación.'
        }
      ]
    }
  ]
};

export const applyCourseTemplate = async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { templateKey } = req.body;
  const tpl = COURSE_TEMPLATES[templateKey || 'cneb_secuencia'] || COURSE_TEMPLATES.cneb_secuencia;

  try {
    const course = await getOne(`SELECT id FROM courses WHERE id = ?`, [id]);
    if (!course) {
      return res.status(404).json({ success: false, error: { code: 'COURSE_NOT_FOUND', message: 'Curso no encontrado.' } });
    }

    const existingMods = await query(`SELECT COUNT(*) as cnt FROM course_modules WHERE course_id = ?`, [id]);
    let sortOffset = Number(existingMods?.[0]?.cnt || 0);
    const now = new Date().toISOString();

    for (const mod of tpl) {
      sortOffset++;
      const modId = `mod_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      await run(
        `INSERT INTO course_modules (id, course_id, title, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [modId, id, mod.title, sortOffset, now, now]
      );
      let lOrder = 0;
      for (const les of mod.lessons) {
        lOrder++;
        const lesId = `les_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        await run(
          `INSERT INTO lessons (id, module_id, title, description, content_type, content_url, content_body, sort_order, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, null, ?, ?, ?, ?)`,
          [lesId, modId, les.title, les.description, les.content_type, les.content_body, lOrder, now, now]
        );
      }
    }

    return res.status(201).json({ success: true, message: 'Plantilla de secuencia metodológica aplicada con éxito.' });
  } catch (err) {
    console.error('applyCourseTemplate error:', err);
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al aplicar plantilla.' } });
  }
};

export const listCourseParticipants = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId } = req.params;
  try {
    const rows = await query(
      `SELECT e.id as enrollment_id, e.user_id, e.status, e.progress, e.score, e.created_at as enrolled_at,
              u.name, u.email, u.document_number as dni,
              c.certificate_code, c.issued_at
       FROM enrollments e
       JOIN users u ON e.user_id = u.id
       LEFT JOIN certificates c ON c.enrollment_id = e.id
       WHERE e.course_id = ?
       ORDER BY e.created_at DESC`,
      [courseId]
    );
    return res.status(200).json({ success: true, data: rows || [] });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al listar participantes.' } });
  }
};

export const listCourseActivities = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId } = req.params;
  try {
    await ensureCourseInteractiveTables();
    const activities = await query(
      `SELECT * FROM course_activities WHERE course_id = ? ORDER BY created_at DESC`,
      [courseId]
    );
    const userId = req.user?.id;
    const isAdminOrTeacher = ['admin', 'super_admin', 'docente', 'subdirector', 'admin_institucional'].includes(req.user?.role || '');

    const enriched = [];
    for (const act of activities || []) {
      let config: any = {};
      try {
        config = act.config_json ? JSON.parse(act.config_json) : {};
      } catch {
        config = {};
      }
      const mySubmission = userId
        ? await getOne(`SELECT * FROM course_submissions WHERE activity_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 1`, [act.id, userId])
        : null;
      const subCountRow = isAdminOrTeacher
        ? await getOne(`SELECT COUNT(*) as cnt FROM course_submissions WHERE activity_id = ?`, [act.id])
        : null;

      enriched.push({
        ...act,
        config,
        mySubmission: mySubmission || null,
        submissionCount: subCountRow ? Number(subCountRow.cnt || 0) : undefined,
      });
    }

    return res.status(200).json({ success: true, data: enriched });
  } catch (err) {
    console.error('listCourseActivities error:', err);
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al listar actividades del curso.' } });
  }
};

export const createCourseActivity = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId } = req.params;
  const { module_id, title, type, description, config, max_score, due_date } = req.body;
  if (!title || !type) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Título y tipo de actividad son obligatorios.' } });
  }
  try {
    await ensureCourseInteractiveTables();
    const id = `cact_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    await run(
      `INSERT INTO course_activities (id, course_id, module_id, title, type, description, config_json, max_score, due_date, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, courseId, module_id || null, title, type, description || null, JSON.stringify(config || {}), max_score || 20, due_date || null, req.user?.id || null, now, now]
    );
    return res.status(201).json({ success: true, message: 'Actividad creada con éxito.', data: { id } });
  } catch (err) {
    console.error('createCourseActivity error:', err);
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al crear actividad.' } });
  }
};

export const deleteCourseActivity = async (req: AuthenticatedRequest, res: Response) => {
  const { activityId } = req.params;
  try {
    await ensureCourseInteractiveTables();
    await run(`DELETE FROM course_submissions WHERE activity_id = ?`, [activityId]);
    await run(`DELETE FROM course_activities WHERE id = ?`, [activityId]);
    return res.status(200).json({ success: true, message: 'Actividad eliminada.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al eliminar actividad.' } });
  }
};

export const submitCourseActivity = async (req: AuthenticatedRequest, res: Response) => {
  const { activityId } = req.params;
  const { answer, attachment_url } = req.body;
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'No autenticado.' } });
  }

  try {
    await ensureCourseInteractiveTables();
    const act = await getOne(`SELECT * FROM course_activities WHERE id = ?`, [activityId]);
    if (!act) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Actividad no encontrada.' } });
    }

    let score: number | null = null;
    let status = 'submitted';
    let feedback: string | null = null;

    if (act.type === 'quiz') {
      let config: any = {};
      try {
        config = act.config_json ? JSON.parse(act.config_json) : {};
      } catch {
        config = {};
      }
      const questions: any[] = Array.isArray(config.questions) ? config.questions : [];
      const answersObj = answer || {};
      if (questions.length > 0) {
        let correct = 0;
        questions.forEach((q: any, idx: number) => {
          if (String(answersObj[idx]) === String(q.correctIndex)) {
            correct++;
          }
        });
        score = Math.round(((correct / questions.length) * (act.max_score || 20)) * 10) / 10;
        status = 'graded';
        feedback = `Calificación automática: ${correct} de ${questions.length} respuestas correctas.`;
      }
    }

    const now = new Date().toISOString();
    const existing = await getOne(`SELECT id FROM course_submissions WHERE activity_id = ? AND user_id = ?`, [activityId, userId]);
    if (existing) {
      await run(
        `UPDATE course_submissions SET answer_json = ?, attachment_url = ?, score = ?, feedback = ?, status = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify(answer || {}), attachment_url || null, score, feedback, status, now, existing.id]
      );
    } else {
      const subId = `csub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      await run(
        `INSERT INTO course_submissions (id, activity_id, course_id, user_id, user_name, answer_json, attachment_url, score, feedback, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [subId, activityId, act.course_id, userId, req.user?.name || 'Participante', JSON.stringify(answer || {}), attachment_url || null, score, feedback, status, now, now]
      );
    }

    if (score !== null) {
      await run(`UPDATE enrollments SET score = ?, updated_at = ? WHERE user_id = ? AND course_id = ?`, [score, now, userId, act.course_id]);
    }

    return res.status(200).json({
      success: true,
      message: score !== null ? `Cuestionario enviado. Puntaje: ${score} / ${act.max_score || 20}` : 'Entrega registrada con éxito.',
      data: { score, status, feedback },
    });
  } catch (err) {
    console.error('submitCourseActivity error:', err);
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al enviar actividad.' } });
  }
};

export const listActivitySubmissions = async (req: AuthenticatedRequest, res: Response) => {
  const { activityId } = req.params;
  try {
    await ensureCourseInteractiveTables();
    const rows = await query(
      `SELECT cs.*, u.email as user_email
       FROM course_submissions cs
       LEFT JOIN users u ON cs.user_id = u.id
       WHERE cs.activity_id = ?
       ORDER BY cs.updated_at DESC`,
      [activityId]
    );
    return res.status(200).json({ success: true, data: rows || [] });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al listar entregas.' } });
  }
};

export const gradeCourseSubmission = async (req: AuthenticatedRequest, res: Response) => {
  const { submissionId } = req.params;
  const { score, feedback } = req.body;
  try {
    await ensureCourseInteractiveTables();
    const sub = await getOne(`SELECT * FROM course_submissions WHERE id = ?`, [submissionId]);
    if (!sub) {
      return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Entrega no encontrada.' } });
    }
    const now = new Date().toISOString();
    await run(
      `UPDATE course_submissions SET score = ?, feedback = ?, status = 'graded', updated_at = ? WHERE id = ?`,
      [parseFloat(score), feedback || null, now, submissionId]
    );
    await run(
      `UPDATE enrollments SET score = ?, updated_at = ? WHERE user_id = ? AND course_id = ?`,
      [parseFloat(score), now, sub.user_id, sub.course_id]
    );
    return res.status(200).json({ success: true, message: 'Calificación guardada con éxito.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al calificar entrega.' } });
  }
};

export const listCourseMessages = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId } = req.params;
  try {
    await ensureCourseInteractiveTables();
    const rows = await query(
      `SELECT * FROM course_messages WHERE course_id = ? ORDER BY created_at ASC LIMIT 100`,
      [courseId]
    );
    return res.status(200).json({ success: true, data: rows || [] });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al cargar mensajes del curso.' } });
  }
};

export const postCourseMessage = async (req: AuthenticatedRequest, res: Response) => {
  const { courseId } = req.params;
  const { message } = req.body;
  if (!req.user || !message || !String(message).trim()) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'El mensaje no puede estar vacío.' } });
  }
  try {
    await ensureCourseInteractiveTables();
    const id = `cmsg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    await run(
      `INSERT INTO course_messages (id, course_id, user_id, user_name, user_role, message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, courseId, req.user.id, req.user.name, req.user.role, String(message).trim(), now]
    );
    return res.status(201).json({
      success: true,
      data: { id, course_id: courseId, user_id: req.user.id, user_name: req.user.name, user_role: req.user.role, message: String(message).trim(), created_at: now },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al publicar mensaje.' } });
  }
};

export const myCertificates = async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'No autenticado.' } });
  }
  try {
    const rows = await query(
      `SELECT cert.*, c.title as course_title, u.name as student_name
       FROM certificates cert
       JOIN courses c ON cert.course_id = c.id
       JOIN users u ON cert.user_id = u.id
       WHERE cert.user_id = ?
       ORDER BY cert.issued_at DESC`,
      [req.user.id]
    );
    return res.status(200).json({ success: true, data: rows || [] });
  } catch (err) {
    return res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Error al listar certificados.' } });
  }
};
