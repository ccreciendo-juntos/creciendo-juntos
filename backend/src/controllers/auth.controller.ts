import { Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { run, getOne } from '../database/db';
import { AuthenticatedRequest } from '../middleware/auth';
import { logAudit } from '../utils/audit';

const JWT_SECRET = process.env.JWT_SECRET || 'creciendo_juntos_super_secret_key_2026';

export const register = async (req: AuthenticatedRequest, res: Response) => {
  const { name, email, password, phone, document_type, document_number, role } = req.body;

  if (!name || !email || !password) {
    return res.status(420).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Nombre, correo y contraseña son campos obligatorios.' }
    });
  }

  try {
    // Check if user already exists
    const existingUser = await getOne(`SELECT id FROM users WHERE email = ?`, [email]);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: { code: 'USER_EXISTS', message: 'El correo electrónico ya está registrado.' }
      });
    }

    // Determine target role (default to 'docente' if not specified or invalid)
    const targetRole = ['docente', 'estudiante'].includes(role) ? role : 'docente';
    const userId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const hashedPassword = bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();

    // Create User
    await run(
      `INSERT INTO users (id, name, email, password, phone, document_type, document_number, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      [userId, name, email, hashedPassword, phone || null, document_type || null, document_number || null, now, now]
    );

    // Assign Role
    await run(`INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)`, [userId, targetRole]);

    // NOTE: Public self-registration does NOT create an institutional teacher_profile or student_profile.
    // Institutional privileges are granted only when an Admin assigns a teacher to an institution
    // or when a Docente registers a student into a classroom.

    await logAudit(userId, 'REGISTER', 'users', userId, req.ip || null);

    return res.status(201).json({
      success: true,
      message: 'Usuario registrado con éxito. Ahora puede gestionar sus compras, pedidos y pagos.',
      data: {
        id: userId,
        name,
        email,
        role: targetRole,
        is_institutional: false
      }
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor.' }
    });
  }
};

export const login = async (req: AuthenticatedRequest, res: Response) => {
  const { email, password } = req.body;
  const identifier = (email || '').trim();

  if (!identifier || !password) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Correo o DNI y contraseña son requeridos.' }
    });
  }

  try {
    const user = await getOne(
      `SELECT u.*, ur.role_id as role,
              tp.school_id as institution_id, s.name as institution_name, tp.specialty,
              sp.classroom_id as student_classroom_id
       FROM users u
       JOIN user_roles ur ON u.id = ur.user_id
       LEFT JOIN teacher_profiles tp ON u.id = tp.user_id
       LEFT JOIN schools s ON tp.school_id = s.id
       LEFT JOIN student_profiles sp ON u.id = sp.user_id
       WHERE u.email = ? OR (u.document_number IS NOT NULL AND u.document_number != '' AND u.document_number = ?)`,
      [identifier, identifier]
    );

    if (!user || user.status !== 'active') {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas o cuenta inactiva.' }
      });
    }

    const passwordMatch = bcrypt.compareSync(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas.' }
      });
    }

    const isInstitutional =
      ['admin', 'super_admin'].includes(user.role) ||
      (['docente', 'subdirector', 'auxiliar', 'admin_institucional'].includes(user.role) && Boolean(user.institution_id)) ||
      (user.role === 'estudiante' && Boolean(user.student_classroom_id));

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role, is_institutional: isInstitutional },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    await logAudit(user.id, 'LOGIN', 'users', user.id, req.ip || null);

    return res.status(200).json({
      success: true,
      message: 'Inicio de sesión exitoso.',
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          is_institutional: isInstitutional,
          phone: user.phone,
          document_type: user.document_type,
          document_number: user.document_number,
          institution_id: user.institution_id || null,
          institution_name: user.institution_name || null,
          specialty: user.specialty || null
        }
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor.' }
    });
  }
};

export const me = async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'No autenticado.' }
    });
  }

  try {
    const user = await getOne(
      `SELECT u.id, u.name, u.email, u.phone, u.document_type, u.document_number, u.status, ur.role_id as role,
              tp.school_id as institution_id, s.name as institution_name, tp.specialty,
              sp.classroom_id as student_classroom_id
       FROM users u
       JOIN user_roles ur ON u.id = ur.user_id
       LEFT JOIN teacher_profiles tp ON u.id = tp.user_id
       LEFT JOIN schools s ON tp.school_id = s.id
       LEFT JOIN student_profiles sp ON u.id = sp.user_id
       WHERE u.id = ?`,
      [req.user.id]
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'Usuario no encontrado.' }
      });
    }

    const isInstitutional =
      ['admin', 'super_admin'].includes(user.role) ||
      (['docente', 'subdirector', 'auxiliar', 'admin_institucional'].includes(user.role) && Boolean(user.institution_id)) ||
      (user.role === 'estudiante' && Boolean(user.student_classroom_id));

    return res.status(200).json({
      success: true,
      data: {
        ...user,
        is_institutional: isInstitutional
      }
    });
  } catch (err) {
    console.error('Me endpoint error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor.' }
    });
  }
};

export const forgotPassword = async (req: AuthenticatedRequest, res: Response) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Debe ingresar su correo electrónico.' }
    });
  }

  try {
    const user = await getOne(`SELECT id FROM users WHERE email = ?`, [email]);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'Correo no registrado.' }
      });
    }

    // Mock sending recovery email
    return res.status(200).json({
      success: true,
      message: 'Se ha enviado un enlace de recuperación a su correo electrónico.'
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error interno del servidor.' }
    });
  }
};

export const changePassword = async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'No autenticado.' }
    });
  }

  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || String(newPassword).length < 6) {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'La contraseña actual y una nueva contraseña (mínimo 6 caracteres) son obligatorias.' }
    });
  }

  try {
    const user = await getOne(`SELECT id, password FROM users WHERE id = ?`, [req.user.id]);
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'Usuario no encontrado.' }
      });
    }

    const matches = bcrypt.compareSync(String(currentPassword), user.password);
    if (!matches) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_PASSWORD', message: 'La contraseña actual es incorrecta.' }
      });
    }

    const hashed = bcrypt.hashSync(String(newPassword), 10);
    const now = new Date().toISOString();
    await run(`UPDATE users SET password = ?, updated_at = ? WHERE id = ?`, [hashed, now, req.user.id]);
    await logAudit(req.user.id, 'CHANGE_PASSWORD', 'users', req.user.id, req.ip || null);

    return res.status(200).json({
      success: true,
      message: 'Contraseña actualizada con éxito.'
    });
  } catch (err) {
    console.error('changePassword error:', err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Error interno al cambiar la contraseña.' }
    });
  }
};
