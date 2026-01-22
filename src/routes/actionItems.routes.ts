// ============================================================================
// MINUTESMASTER - ACTION ITEMS ROUTES
// ============================================================================

import { Router, Response } from 'express';
import { 
  AuthenticatedRequest, 
  ApiResponse,
  ActionItem,
  ActionItemWithDetails,
  ActionItemRemark,
  CreateActionItemRequest,
  UpdateActionItemRequest,
  AddRemarkRequest,
  LogType,
  ActionStatus
} from '../types';
import { query, queryOne, transaction } from '../config/database';
import { authenticate } from '../middleware/auth';

const router = Router();

// ============================================================================
// GET /api/action-items - List all action items (with filters)
// ============================================================================

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItemWithDetails[]>>) => {
  try {
    const { status, owner_id, meeting_id, overdue } = req.query;
    
    let whereClause = 'WHERE 1=1';
    const params: unknown[] = [];
    
    if (status) {
      params.push(status);
      whereClause += ` AND ai.status = $${params.length}`;
    }
    
    if (owner_id) {
      params.push(owner_id);
      whereClause += ` AND ai.owner_id = $${params.length}`;
    }
    
    if (meeting_id) {
      params.push(meeting_id);
      whereClause += ` AND ai.meeting_id = $${params.length}`;
    }
    
    if (overdue === 'true') {
      whereClause += ` AND ai.status IN ('OPEN', 'IN_PROGRESS') AND ai.due_date < CURRENT_DATE`;
    }
    
    const actionItems = await query<ActionItem & {
      owner_name: string;
      owner_email: string;
      meeting_title: string;
      related_discussion_point: string;
    }>(
      `SELECT ai.*,
              COALESCE(ai.owner_name, u.full_name) as owner_name,
              COALESCE(ai.owner_email, u.email) as owner_email,
              m.title as meeting_title,
              dp.content as related_discussion_point
       FROM action_items ai
       LEFT JOIN users u ON ai.owner_id = u.id
       JOIN meetings m ON ai.meeting_id = m.id
       LEFT JOIN discussion_points dp ON ai.related_discussion_point_id = dp.id
       ${whereClause}
       ORDER BY 
         CASE WHEN ai.status = 'OVERDUE' THEN 0
              WHEN ai.status = 'OPEN' THEN 1
              WHEN ai.status = 'IN_PROGRESS' THEN 2
              ELSE 3 END,
         ai.due_date ASC NULLS LAST`,
      params
    );
    
    // Get latest remark for each action item
    const actionItemsWithRemarks = await Promise.all(
      actionItems.map(async (ai) => {
        const latestRemark = await queryOne<ActionItemRemark>(
          `SELECT * FROM action_item_remarks 
           WHERE action_item_id = $1 
           ORDER BY created_at DESC 
           LIMIT 1`,
          [ai.id]
        );
        
        return {
          ...ai,
          latest_remark: latestRemark?.content,
          remarks: []
        } as ActionItemWithDetails;
      })
    );
    
    return res.status(200).json({
      success: true,
      data: actionItemsWithRemarks
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] List error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch action items.'
    });
  }
});

// ============================================================================
// GET /api/action-items/my-tasks - Get current user's action items
// ============================================================================

router.get('/my-tasks', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItemWithDetails[]>>) => {
  try {
    const actionItems = await query<ActionItem & {
      meeting_title: string;
      related_discussion_point: string;
    }>(
      `SELECT ai.*,
              m.title as meeting_title,
              dp.content as related_discussion_point
       FROM action_items ai
       JOIN meetings m ON ai.meeting_id = m.id
       LEFT JOIN discussion_points dp ON ai.related_discussion_point_id = dp.id
       WHERE ai.owner_id = $1
       ORDER BY 
         CASE WHEN ai.status = 'OVERDUE' THEN 0
              WHEN ai.status = 'OPEN' THEN 1
              WHEN ai.status = 'IN_PROGRESS' THEN 2
              ELSE 3 END,
         ai.due_date ASC NULLS LAST`,
      [req.user!.id]
    );
    
    return res.status(200).json({
      success: true,
      data: actionItems.map(ai => ({
        ...ai,
        owner_name: req.user!.full_name,
        owner_email: req.user!.email,
        remarks: []
      })) as ActionItemWithDetails[]
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] My tasks error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch your action items.'
    });
  }
});

// ============================================================================
// GET /api/action-items/:id - Get single action item with remarks
// ============================================================================

router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItemWithDetails>>) => {
  try {
    const { id } = req.params;
    
    const actionItem = await queryOne<ActionItem & {
      owner_name: string;
      owner_email: string;
      meeting_title: string;
      related_discussion_point: string;
    }>(
      `SELECT ai.*,
              COALESCE(ai.owner_name, u.full_name) as owner_name,
              COALESCE(ai.owner_email, u.email) as owner_email,
              m.title as meeting_title,
              dp.content as related_discussion_point
       FROM action_items ai
       LEFT JOIN users u ON ai.owner_id = u.id
       JOIN meetings m ON ai.meeting_id = m.id
       LEFT JOIN discussion_points dp ON ai.related_discussion_point_id = dp.id
       WHERE ai.id = $1`,
      [id]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    // Get all remarks
    const remarks = await query<ActionItemRemark & { user_name: string }>(
      `SELECT air.*, u.full_name as user_name
       FROM action_item_remarks air
       LEFT JOIN users u ON air.user_id = u.id
       WHERE air.action_item_id = $1
       ORDER BY air.created_at DESC`,
      [id]
    );
    
    return res.status(200).json({
      success: true,
      data: {
        ...actionItem,
        remarks
      } as ActionItemWithDetails
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] Get error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch action item.'
    });
  }
});

// ============================================================================
// POST /api/meetings/:meetingId/action-items - Create action item
// ============================================================================

router.post('/meeting/:meetingId', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItem>>) => {
  try {
    const { meetingId } = req.params;
    const { 
      description, 
      owner_id,
      owner_name,
      owner_email,
      due_date, 
      status,
      related_discussion_point_id 
    }: CreateActionItemRequest = req.body;
    
    // Validation
    if (!description) {
      return res.status(400).json({
        success: false,
        error: 'Description is required.'
      });
    }
    
    // Verify meeting exists
    const meeting = await queryOne<{ id: string; title: string }>(
      'SELECT id, title FROM meetings WHERE id = $1',
      [meetingId]
    );
    
    if (!meeting) {
      return res.status(404).json({
        success: false,
        error: 'Meeting not found.'
      });
    }
    
    const actionItem = await transaction(async (client) => {
      // Create action item (with owner_name and owner_email for external users)
      const newItem = await client.queryOne<ActionItem>(
        `INSERT INTO action_items (meeting_id, description, owner_id, owner_name, owner_email, due_date, status, related_discussion_point_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          meetingId, 
          description, 
          owner_id || null,
          owner_name || null,
          owner_email || null,
          due_date || null, 
          status || ActionStatus.OPEN,
          related_discussion_point_id || null
        ]
      );
      
      // Log activity
      await client.query(
        `INSERT INTO activity_logs (meeting_id, user_id, action_item_id, log_type, message)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          meetingId, 
          req.user!.id, 
          newItem!.id, 
          LogType.INFO, 
          `Action item created: "${description.substring(0, 50)}..."`
        ]
      );
      
      return newItem;
    });
    
    console.log(`✅ [ACTION ITEMS] Created in meeting: ${meeting.title}`);
    
    return res.status(201).json({
      success: true,
      data: actionItem!,
      message: 'Action item created successfully.'
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] Create error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to create action item.'
    });
  }
});

// ============================================================================
// PUT /api/action-items/:id - Update action item
// ============================================================================

router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItem>>) => {
  try {
    const { id } = req.params;
    const { description, owner_id, owner_name, owner_email, due_date, status }: UpdateActionItemRequest = req.body;
    
    // Get existing item
    const existing = await queryOne<ActionItem>(
      'SELECT * FROM action_items WHERE id = $1',
      [id]
    );
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    const updated = await transaction(async (client) => {
      // Update action item (including owner_name and owner_email)
      const updatedItem = await client.queryOne<ActionItem>(
        `UPDATE action_items 
         SET description = COALESCE($1, description),
             owner_id = COALESCE($2, owner_id),
             owner_name = COALESCE($3, owner_name),
             owner_email = COALESCE($4, owner_email),
             due_date = COALESCE($5, due_date),
             status = COALESCE($6, status),
             updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [description, owner_id, owner_name, owner_email, due_date, status, id]
      );
      
      // Build change log message
      const changes: string[] = [];
      if (description && description !== existing.description) {
        changes.push('description updated');
      }
      if (owner_name && owner_name !== existing.owner_name) {
        changes.push(`owner changed to ${owner_name}`);
      }
      if (owner_email && owner_email !== existing.owner_email) {
        changes.push('owner email updated');
      }
      if (due_date && due_date !== existing.due_date?.toString()) {
        changes.push(`due date changed to ${due_date}`);
      }
      if (status && status !== existing.status) {
        changes.push(`status changed: ${existing.status} → ${status}`);
      }
      
      if (changes.length > 0) {
        await client.query(
          `INSERT INTO activity_logs (meeting_id, user_id, action_item_id, log_type, message)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            existing.meeting_id,
            req.user!.id,
            id,
            LogType.UPDATE,
            `Action item updated: ${changes.join(', ')}`
          ]
        );
      }
      
      return updatedItem;
    });
    
    console.log(`✅ [ACTION ITEMS] Updated: ${id}`);
    
    return res.status(200).json({
      success: true,
      data: updated!,
      message: 'Action item updated successfully.'
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] Update error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update action item.'
    });
  }
});

// ============================================================================
// DELETE /api/action-items/:id - Delete action item
// ============================================================================

router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { id } = req.params;
    
    const existing = await queryOne<ActionItem>(
      'SELECT * FROM action_items WHERE id = $1',
      [id]
    );
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    await transaction(async (client) => {
      // Log before deletion
      await client.query(
        `INSERT INTO activity_logs (meeting_id, user_id, log_type, message)
         VALUES ($1, $2, $3, $4)`,
        [
          existing.meeting_id,
          req.user!.id,
          LogType.ALERT,
          `Action item deleted: "${existing.description.substring(0, 50)}..."`
        ]
      );
      
      // Delete action item (cascades to remarks)
      await client.query('DELETE FROM action_items WHERE id = $1', [id]);
    });
    
    return res.status(200).json({
      success: true,
      message: 'Action item deleted successfully.'
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] Delete error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete action item.'
    });
  }
});

// ============================================================================
// POST /api/action-items/:id/remarks - Add remark to action item
// ============================================================================

router.post('/:id/remarks', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItemRemark>>) => {
  try {
    const { id } = req.params;
    const { content }: AddRemarkRequest = req.body;
    
    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Remark content is required.'
      });
    }
    
    // Verify action item exists
    const actionItem = await queryOne<ActionItem>(
      'SELECT * FROM action_items WHERE id = $1',
      [id]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    const remark = await transaction(async (client) => {
      // Create remark
      const newRemark = await client.queryOne<ActionItemRemark>(
        `INSERT INTO action_item_remarks (action_item_id, user_id, content, is_external)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [id, req.user!.id, content.trim(), false]
      );
      
      // Log activity
      await client.query(
        `INSERT INTO activity_logs (meeting_id, user_id, action_item_id, log_type, message)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          actionItem.meeting_id,
          req.user!.id,
          id,
          LogType.INFO,
          `Remark added by ${req.user!.full_name}`
        ]
      );
      
      return newRemark;
    });
    
    return res.status(201).json({
      success: true,
      data: remark!,
      message: 'Remark added successfully.'
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] Add remark error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to add remark.'
    });
  }
});

// ============================================================================
// GET /api/action-items/:id/remarks - Get all remarks for action item
// ============================================================================

router.get('/:id/remarks', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<ActionItemRemark[]>>) => {
  try {
    const { id } = req.params;
    
    const remarks = await query<ActionItemRemark & { user_name: string }>(
      `SELECT air.*, u.full_name as user_name
       FROM action_item_remarks air
       LEFT JOIN users u ON air.user_id = u.id
       WHERE air.action_item_id = $1
       ORDER BY air.created_at DESC`,
      [id]
    );
    
    return res.status(200).json({
      success: true,
      data: remarks
    });
    
  } catch (error) {
    console.error('❌ [ACTION ITEMS] Get remarks error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch remarks.'
    });
  }
});

// ============================================================================
// EXPORT
// ============================================================================

export default router;
