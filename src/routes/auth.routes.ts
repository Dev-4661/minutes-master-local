// ============================================================================
// MINUTESMASTER - AUTHENTICATION ROUTES
// ============================================================================

import { Router, Response } from 'express';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { 
  AuthenticatedRequest, 
  LoginRequest, 
  RegisterRequest, 
  UserRole,
  ApiResponse,
  User
} from '../types';
import { query, queryOne, transaction } from '../config/database';
import { generateToken, authenticate } from '../middleware/auth';

const router = Router();

// ============================================================================
// CONSTANTS
// ============================================================================

const SALT_ROUNDS = 12;

// ============================================================================
// POST /api/auth/register - Register new user
// ============================================================================

router.post('/register', async (req, res: Response<ApiResponse<{ token: string; user: Partial<User> }>>) => {
  try {
    const { email, password, full_name, department }: RegisterRequest = req.body;
    
    // Validation
    if (!email || !password || !full_name) {
      return res.status(400).json({
        success: false,
        error: 'Email, password, and full name are required.'
      });
    }
    
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters.'
      });
    }
    
    // Check if user already exists
    const existingUser = await queryOne<User>(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );
    
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'An account with this email already exists.'
      });
    }
    
    // Hash password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    
    // Create user
    const newUser = await queryOne<User>(
      `INSERT INTO users (email, password_hash, full_name, department, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, full_name, role, department, created_at`,
      [email.toLowerCase(), passwordHash, full_name, department || null, UserRole.USER]
    );
    
    if (!newUser) {
      throw new Error('Failed to create user');
    }
    
    // Generate JWT token
    const token = generateToken({
      userId: newUser.id,
      email: newUser.email,
      role: newUser.role
    });
    
    // Update last login
    await query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [newUser.id]
    );
    
    console.log(`✅ [AUTH] New user registered: ${newUser.email}`);
    
    return res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: newUser.id,
          email: newUser.email,
          full_name: newUser.full_name,
          role: newUser.role,
          department: newUser.department
        }
      },
      message: 'Registration successful.'
    });
    
  } catch (error) {
    console.error('❌ [AUTH] Registration error:', error);
    return res.status(500).json({
      success: false,
      error: 'Registration failed. Please try again.'
    });
  }
});

// ============================================================================
// POST /api/auth/login - Authenticate user
// ============================================================================

router.post('/login', async (req, res: Response<ApiResponse<{ token: string; user: Partial<User> }>>) => {
  try {
    const { email, password }: LoginRequest = req.body;
    
    // Validation
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Email and password are required.'
      });
    }
    
    // Find user
    const user = await queryOne<User>(
      `SELECT id, email, full_name, password_hash, role, department, is_active
       FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );
    
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.'
      });
    }
    
    if (!user.is_active) {
      return res.status(401).json({
        success: false,
        error: 'Your account has been deactivated. Contact administrator.'
      });
    }
    
    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash || '');
    
    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        error: 'Invalid email or password.'
      });
    }
    
    // Generate JWT token
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role
    });
    
    // Update last login
    await query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );
    
    console.log(`✅ [AUTH] User logged in: ${user.email}`);
    
    return res.status(200).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          role: user.role,
          department: user.department
        }
      },
      message: 'Login successful.'
    });
    
  } catch (error) {
    console.error('❌ [AUTH] Login error:', error);
    return res.status(500).json({
      success: false,
      error: 'Login failed. Please try again.'
    });
  }
});

// ============================================================================
// GET /api/auth/me - Get current user profile
// ============================================================================

router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<Partial<User>>>) => {
  try {
    const user = await queryOne<User>(
      `SELECT id, email, full_name, role, department, is_active, last_login_at, created_at
       FROM users WHERE id = $1`,
      [req.user!.id]
    );
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found.'
      });
    }
    
    return res.status(200).json({
      success: true,
      data: user
    });
    
  } catch (error) {
    console.error('❌ [AUTH] Get profile error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch profile.'
    });
  }
});

// ============================================================================
// PUT /api/auth/me - Update current user profile
// ============================================================================

router.put('/me', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<Partial<User>>>) => {
  try {
    const { full_name, department } = req.body;
    
    const updatedUser = await queryOne<User>(
      `UPDATE users 
       SET full_name = COALESCE($1, full_name),
           department = COALESCE($2, department),
           updated_at = NOW()
       WHERE id = $3
       RETURNING id, email, full_name, role, department, updated_at`,
      [full_name, department, req.user!.id]
    );
    
    return res.status(200).json({
      success: true,
      data: updatedUser!,
      message: 'Profile updated successfully.'
    });
    
  } catch (error) {
    console.error('❌ [AUTH] Update profile error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update profile.'
    });
  }
});

// ============================================================================
// POST /api/auth/change-password - Change password
// ============================================================================

router.post('/change-password', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Current password and new password are required.'
      });
    }
    
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 8 characters.'
      });
    }
    
    // Get current password hash
    const user = await queryOne<User>(
      'SELECT password_hash FROM users WHERE id = $1',
      [req.user!.id]
    );
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found.'
      });
    }
    
    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password_hash || '');
    
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: 'Current password is incorrect.'
      });
    }
    
    // Hash and update new password
    const newPasswordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    
    await query(
      'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
      [newPasswordHash, req.user!.id]
    );
    
    console.log(`✅ [AUTH] Password changed for: ${req.user!.email}`);
    
    return res.status(200).json({
      success: true,
      message: 'Password changed successfully.'
    });
    
  } catch (error) {
    console.error('❌ [AUTH] Change password error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to change password.'
    });
  }
});

// ============================================================================
// POST /api/auth/logout - Logout (for session-based systems)
// ============================================================================

router.post('/logout', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    // For JWT, logout is typically handled client-side by deleting the token
    // If using sessions, we would invalidate the session here
    
    console.log(`✅ [AUTH] User logged out: ${req.user!.email}`);
    
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
    
  } catch (error) {
    console.error('❌ [AUTH] Logout error:', error);
    return res.status(500).json({
      success: false,
      error: 'Logout failed.'
    });
  }
});

// ============================================================================
// EXPORT
// ============================================================================

export default router;
