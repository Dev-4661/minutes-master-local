// ============================================================================
// MINUTESMASTER - USERS ROUTES
// ============================================================================

import { Router, Response } from 'express';
import { 
  AuthenticatedRequest, 
  ApiResponse,
  User,
  UserRole
} from '../types';
import { query, queryOne } from '../config/database';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();

// ============================================================================
// GET /api/users - List all users
// ============================================================================

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<Partial<User>[]>>) => {
  try {
    const { search, active_only } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params: unknown[] = [];
    
    if (active_only === 'true') {
      whereClause += ' AND is_active = TRUE';
    }
    
    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (full_name ILIKE $${params.length} OR email ILIKE $${params.length})`;
    }
    
    const users = await query<User>(
      `SELECT id, email, full_name, role, department, is_active, last_login_at, created_at
       FROM users
       ${whereClause}
       ORDER BY full_name`,
      params
    );
    
    return res.status(200).json({
      success: true,
      data: users
    });
    
  } catch (error) {
    console.error('❌ [USERS] List error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch users.'
    });
  }
});

// ============================================================================
// GET /api/users/:id - Get single user
// ============================================================================

router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<Partial<User>>>) => {
  try {
    const { id } = req.params;
    
    const user = await queryOne<User>(
      `SELECT id, email, full_name, role, department, is_active, last_login_at, created_at
       FROM users WHERE id = $1`,
      [id]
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
    console.error('❌ [USERS] Get error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch user.'
    });
  }
});

// ============================================================================
// PUT /api/users/:id - Update user (Admin only)
// ============================================================================

router.put('/:id', authenticate, requireRole(UserRole.ADMIN), async (req: AuthenticatedRequest, res: Response<ApiResponse<Partial<User>>>) => {
  try {
    const { id } = req.params;
    const { full_name, department, role, is_active } = req.body;
    
    const existing = await queryOne<User>(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'User not found.'
      });
    }
    
    const updated = await queryOne<User>(
      `UPDATE users 
       SET full_name = COALESCE($1, full_name),
           department = COALESCE($2, department),
           role = COALESCE($3, role),
           is_active = COALESCE($4, is_active),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, email, full_name, role, department, is_active, updated_at`,
      [full_name, department, role, is_active, id]
    );
    
    console.log(`✅ [USERS] Updated: ${updated!.email}`);
    
    return res.status(200).json({
      success: true,
      data: updated!,
      message: 'User updated successfully.'
    });
    
  } catch (error) {
    console.error('❌ [USERS] Update error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update user.'
    });
  }
});

// ============================================================================
// DELETE /api/users/:id - Deactivate user (Admin only)
// ============================================================================

router.delete('/:id', authenticate, requireRole(UserRole.ADMIN), async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { id } = req.params;
    
    // Prevent self-deletion
    if (id === req.user!.id) {
      return res.status(400).json({
        success: false,
        error: 'You cannot deactivate your own account.'
      });
    }
    
    const existing = await queryOne<User>(
      'SELECT * FROM users WHERE id = $1',
      [id]
    );
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'User not found.'
      });
    }
    
    // Soft delete - deactivate instead of hard delete
    await query(
      'UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1',
      [id]
    );
    
    console.log(`✅ [USERS] Deactivated: ${existing.email}`);
    
    return res.status(200).json({
      success: true,
      message: 'User deactivated successfully.'
    });
    
  } catch (error) {
    console.error('❌ [USERS] Delete error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to deactivate user.'
    });
  }
});

// ============================================================================
// GET /api/users/:id/action-items - Get user's action items
// ============================================================================

router.get('/:id/action-items', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { id } = req.params;
    const { status } = req.query;
    
    let whereClause = 'WHERE ai.owner_id = $1';
    const params: unknown[] = [id];
    
    if (status) {
      params.push(status);
      whereClause += ` AND ai.status = $${params.length}`;
    }
    
    const actionItems = await query(
      `SELECT ai.*, m.title as meeting_title
       FROM action_items ai
       JOIN meetings m ON ai.meeting_id = m.id
       ${whereClause}
       ORDER BY ai.due_date ASC NULLS LAST`,
      params
    );
    
    return res.status(200).json({
      success: true,
      data: actionItems
    });
    
  } catch (error) {
    console.error('❌ [USERS] Get action items error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch action items.'
    });
  }
});

// ============================================================================
// EXPORT
// ============================================================================

export default router;
