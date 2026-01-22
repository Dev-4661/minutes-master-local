// ============================================================================
// MINUTESMASTER - EXTERNAL UPDATE ROUTES (EMAIL-BASED, NO AUTH REQUIRED)
// ============================================================================

import { Router, Response, Request } from 'express';
import crypto from 'crypto';
import { 
  ApiResponse,
  ActionItem,
  ActionItemRemark,
  ExternalUpdateToken,
  LogType
} from '../types';
import { query, queryOne, transaction } from '../config/database';

const router = Router();

// ============================================================================
// CONSTANTS
// ============================================================================

const TOKEN_EXPIRY_HOURS = 72; // Token valid for 72 hours

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate a secure random token
 */
const generateSecureToken = (): string => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Hash a token for storage
 */
const hashToken = (token: string): string => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

// ============================================================================
// POST /api/external/generate-token - Generate update token for action item
// (Called internally when sending notification emails)
// ============================================================================

router.post('/generate-token', async (req: Request, res: Response<ApiResponse<{ token: string; expiresAt: Date }>>) => {
  try {
    const { action_item_id, api_key } = req.body;
    
    // Simple API key check for internal calls
    if (api_key !== process.env.INTERNAL_API_KEY) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized.'
      });
    }
    
    if (!action_item_id) {
      return res.status(400).json({
        success: false,
        error: 'Action item ID is required.'
      });
    }
    
    // Verify action item exists
    const actionItem = await queryOne<ActionItem>(
      'SELECT id FROM action_items WHERE id = $1',
      [action_item_id]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    // Generate token
    const token = generateSecureToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + TOKEN_EXPIRY_HOURS * 60 * 60 * 1000);
    
    // Store token
    await query(
      `INSERT INTO external_update_tokens (action_item_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [action_item_id, tokenHash, expiresAt]
    );
    
    console.log(`✅ [EXTERNAL] Token generated for action item: ${action_item_id}`);
    
    return res.status(201).json({
      success: true,
      data: {
        token,
        expiresAt
      }
    });
    
  } catch (error) {
    console.error('❌ [EXTERNAL] Generate token error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to generate token.'
    });
  }
});

// ============================================================================
// GET /api/external/action-item - Get action item details via token
// (Public route - no authentication required)
// ============================================================================

router.get('/action-item', async (req: Request, res: Response<ApiResponse<{
  actionItem: ActionItem & { meeting_title: string; owner_name: string };
  remarks: ActionItemRemark[];
}>>) => {
  try {
    const { token } = req.query;
    
    if (!token || typeof token !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Token is required.'
      });
    }
    
    const tokenHash = hashToken(token);
    
    // Find and validate token
    const tokenRecord = await queryOne<ExternalUpdateToken>(
      `SELECT * FROM external_update_tokens 
       WHERE token_hash = $1 
         AND expires_at > NOW()
         AND used_at IS NULL`,
      [tokenHash]
    );
    
    if (!tokenRecord) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token. Please request a new link.'
      });
    }
    
    // Get action item with meeting details (use COALESCE to prefer direct owner_name/owner_email)
    const actionItem = await queryOne<ActionItem & { 
      meeting_title: string; 
      owner_name: string;
      owner_email: string;
    }>(
      `SELECT ai.*, m.title as meeting_title, 
              COALESCE(ai.owner_name, u.full_name) as owner_name, 
              COALESCE(ai.owner_email, u.email) as owner_email
       FROM action_items ai
       JOIN meetings m ON ai.meeting_id = m.id
       LEFT JOIN users u ON ai.owner_id = u.id
       WHERE ai.id = $1`,
      [tokenRecord.action_item_id]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    // Get remarks history
    const remarks = await query<ActionItemRemark & { user_name: string }>(
      `SELECT air.*, u.full_name as user_name
       FROM action_item_remarks air
       LEFT JOIN users u ON air.user_id = u.id
       WHERE air.action_item_id = $1
       ORDER BY air.created_at DESC
       LIMIT 10`,
      [actionItem.id]
    );
    
    return res.status(200).json({
      success: true,
      data: {
        actionItem,
        remarks
      }
    });
    
  } catch (error) {
    console.error('❌ [EXTERNAL] Get action item error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch action item.'
    });
  }
});

// ============================================================================
// POST /api/external/update-remarks - Update remarks via token
// (Public route - no authentication required)
// ============================================================================

router.post('/update-remarks', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { token, remarks } = req.body;
    
    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Token is required.'
      });
    }
    
    if (!remarks || !remarks.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Remarks content is required.'
      });
    }
    
    const tokenHash = hashToken(token);
    
    // Find and validate token
    const tokenRecord = await queryOne<ExternalUpdateToken>(
      `SELECT * FROM external_update_tokens 
       WHERE token_hash = $1 
         AND expires_at > NOW()
         AND used_at IS NULL`,
      [tokenHash]
    );
    
    if (!tokenRecord) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired token. Please request a new link.'
      });
    }
    
    // Get action item
    const actionItem = await queryOne<ActionItem>(
      'SELECT * FROM action_items WHERE id = $1',
      [tokenRecord.action_item_id]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    await transaction(async (client) => {
      // Add remark (external, no user_id)
      await client.query(
        `INSERT INTO action_item_remarks (action_item_id, user_id, content, is_external)
         VALUES ($1, $2, $3, $4)`,
        [actionItem.id, null, remarks.trim(), true]
      );
      
      // Mark token as used
      await client.query(
        `UPDATE external_update_tokens SET used_at = NOW() WHERE id = $1`,
        [tokenRecord.id]
      );
      
      // Log activity
      await client.query(
        `INSERT INTO activity_logs (meeting_id, user_id, action_item_id, log_type, message)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          actionItem.meeting_id,
          null,
          actionItem.id,
          LogType.UPDATE,
          'Remarks updated via email link (external)'
        ]
      );
    });
    
    console.log(`✅ [EXTERNAL] Remarks updated for action item: ${actionItem.id}`);
    
    return res.status(200).json({
      success: true,
      message: 'Remarks updated successfully. The admin will see your update.'
    });
    
  } catch (error) {
    console.error('❌ [EXTERNAL] Update remarks error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update remarks.'
    });
  }
});

// ============================================================================
// LEGACY ROUTE: Support existing frontend URL pattern
// GET /api/external/validate?meetingId=xxx&actionItemId=xxx
// ============================================================================

router.get('/validate', async (req: Request, res: Response<ApiResponse<{
  actionItem: ActionItem & { meeting_title: string; owner_name: string };
}>>) => {
  try {
    const { meetingId, actionItemId } = req.query;
    
    if (!meetingId || !actionItemId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID and Action Item ID are required.'
      });
    }
    
    // Get action item directly (for legacy support, use COALESCE for owner fields)
    const actionItem = await queryOne<ActionItem & { 
      meeting_title: string; 
      owner_name: string;
      owner_email: string;
    }>(
      `SELECT ai.*, m.title as meeting_title, 
              COALESCE(ai.owner_name, u.full_name) as owner_name, 
              COALESCE(ai.owner_email, u.email) as owner_email
       FROM action_items ai
       JOIN meetings m ON ai.meeting_id = m.id
       LEFT JOIN users u ON ai.owner_id = u.id
       WHERE ai.id = $1 AND ai.meeting_id = $2`,
      [actionItemId, meetingId]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    return res.status(200).json({
      success: true,
      data: { actionItem }
    });
    
  } catch (error) {
    console.error('❌ [EXTERNAL] Validate error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to validate action item.'
    });
  }
});

// ============================================================================
// LEGACY ROUTE: Update remarks directly (for existing frontend)
// POST /api/external/update-direct
// ============================================================================

router.post('/update-direct', async (req: Request, res: Response<ApiResponse>) => {
  try {
    const { meetingId, actionItemId, remarks } = req.body;
    
    if (!meetingId || !actionItemId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID and Action Item ID are required.'
      });
    }
    
    if (!remarks || !remarks.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Remarks content is required.'
      });
    }
    
    // Verify action item exists
    const actionItem = await queryOne<ActionItem>(
      'SELECT * FROM action_items WHERE id = $1 AND meeting_id = $2',
      [actionItemId, meetingId]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    await transaction(async (client) => {
      // Add remark
      await client.query(
        `INSERT INTO action_item_remarks (action_item_id, user_id, content, is_external)
         VALUES ($1, $2, $3, $4)`,
        [actionItem.id, null, remarks.trim(), true]
      );
      
      // Log activity
      await client.query(
        `INSERT INTO activity_logs (meeting_id, user_id, action_item_id, log_type, message)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          actionItem.meeting_id,
          null,
          actionItem.id,
          LogType.UPDATE,
          'Remarks updated via email link (external)'
        ]
      );
    });
    
    return res.status(200).json({
      success: true,
      message: 'Remarks updated successfully.'
    });
    
  } catch (error) {
    console.error('❌ [EXTERNAL] Direct update error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update remarks.'
    });
  }
});

// ============================================================================
// EXPORT
// ============================================================================

export default router;
