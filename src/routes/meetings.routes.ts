// ============================================================================
// MINUTESMASTER - MEETINGS ROUTES
// ============================================================================

import { Router, Response } from 'express';
import { 
  AuthenticatedRequest, 
  ApiResponse,
  Meeting,
  MeetingWithDetails,
  CreateMeetingRequest,
  UpdateMeetingRequest,
  DiscussionPoint,
  ActionItem,
  ActionItemRemark,
  ActionItemWithDetails,
  ActivityLog,
  DashboardStats,
  LogType
} from '../types';
import { query, queryOne, transaction } from '../config/database';
import { authenticate } from '../middleware/auth';

const router = Router();

// ============================================================================
// GET /api/meetings - List all meetings
// ============================================================================

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<MeetingWithDetails[]>>) => {
  try {
    const { page = 1, limit = 20, search, archived } = req.query;
    const offset = (Number(page) - 1) * Number(limit);
    
    let whereClause = 'WHERE m.is_archived = $1';
    const params: unknown[] = [archived === 'true'];
    
    if (search) {
      whereClause += ` AND (m.title ILIKE $${params.length + 1} OR m.agenda ILIKE $${params.length + 1})`;
      params.push(`%${search}%`);
    }
    
    // Get meetings with organizer info
    const meetings = await query<Meeting & { organizer_name: string; organizer_email: string }>(
      `SELECT m.*, u.full_name as organizer_name, u.email as organizer_email
       FROM meetings m
       JOIN users u ON m.organizer_id = u.id
       ${whereClause}
       ORDER BY m.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, Number(limit), offset]
    );
    
    // Get total count
    const countResult = await queryOne<{ count: string }>(
      `SELECT COUNT(*) as count FROM meetings m ${whereClause}`,
      params
    );
    
    // Fetch related data for each meeting
    const meetingsWithDetails: MeetingWithDetails[] = await Promise.all(
      meetings.map(async (meeting) => {
        const [attendees, discussionPoints, actionItems] = await Promise.all([
          query<{ id: string; full_name: string; email: string }>(
            `SELECT u.id, u.full_name, u.email
             FROM meeting_attendees ma
             JOIN users u ON ma.user_id = u.id
             WHERE ma.meeting_id = $1`,
            [meeting.id]
          ),
          query<DiscussionPoint>(
            `SELECT * FROM discussion_points WHERE meeting_id = $1 ORDER BY display_order`,
            [meeting.id]
          ),
          // Fetch action items with owner info (using COALESCE for direct owner_name/owner_email)
          query<ActionItem & { owner_name: string; owner_email: string; related_discussion_point: string }>(
            `SELECT ai.*, 
                    COALESCE(ai.owner_name, u.full_name) as owner_name, 
                    COALESCE(ai.owner_email, u.email) as owner_email,
                    dp.content as related_discussion_point
             FROM action_items ai
             LEFT JOIN users u ON ai.owner_id = u.id
             LEFT JOIN discussion_points dp ON ai.related_discussion_point_id = dp.id
             WHERE ai.meeting_id = $1
             ORDER BY ai.created_at`,
            [meeting.id]
          )
        ]);
        
        // Get latest remark for each action item
        const actionItemsWithRemarks = await Promise.all(
          actionItems.map(async (ai) => {
            const latestRemark = await queryOne<{ content: string }>(
              `SELECT content FROM action_item_remarks 
               WHERE action_item_id = $1 
               ORDER BY created_at DESC 
               LIMIT 1`,
              [ai.id]
            );
            return {
              ...ai,
              remarks: [],
              latest_remark: latestRemark?.content || null
            };
          })
        );
        
        return {
          ...meeting,
          attendees,
          discussion_points: discussionPoints,
          action_items: actionItemsWithRemarks as any,
          activity_logs: []
        } as MeetingWithDetails;
      })
    );
    
    return res.status(200).json({
      success: true,
      data: meetingsWithDetails,
      message: `Found ${meetings.length} meetings.`
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] List error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch meetings.'
    });
  }
});

// ============================================================================
// GET /api/meetings/dashboard - Get dashboard statistics
// ============================================================================

router.get('/dashboard', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<DashboardStats>>) => {
  try {
    // Get action item stats
    const stats = await queryOne<{
      total_meetings: string;
      total_actions: string;
      open_actions: string;
      in_progress_actions: string;
      completed_actions: string;
      overdue_actions: string;
    }>(`
      SELECT 
        (SELECT COUNT(*) FROM meetings WHERE is_archived = false) as total_meetings,
        (SELECT COUNT(*) FROM action_items) as total_actions,
        (SELECT COUNT(*) FROM action_items WHERE status = 'OPEN') as open_actions,
        (SELECT COUNT(*) FROM action_items WHERE status = 'IN_PROGRESS') as in_progress_actions,
        (SELECT COUNT(*) FROM action_items WHERE status = 'COMPLETED') as completed_actions,
        (SELECT COUNT(*) FROM action_items WHERE status = 'OVERDUE') as overdue_actions
    `);
    
    // Get recent meetings
    const recentMeetings = await query<Meeting & { organizer_name: string; organizer_email: string }>(
      `SELECT m.*, u.full_name as organizer_name, u.email as organizer_email
       FROM meetings m
       JOIN users u ON m.organizer_id = u.id
       WHERE m.is_archived = false
       ORDER BY m.created_at DESC
       LIMIT 5`
    );
    
    return res.status(200).json({
      success: true,
      data: {
        totalMeetings: parseInt(stats?.total_meetings || '0'),
        totalActionItems: parseInt(stats?.total_actions || '0'),
        openActions: parseInt(stats?.open_actions || '0'),
        inProgressActions: parseInt(stats?.in_progress_actions || '0'),
        completedActions: parseInt(stats?.completed_actions || '0'),
        overdueActions: parseInt(stats?.overdue_actions || '0'),
        recentMeetings: recentMeetings.map(m => ({
          ...m,
          attendees: [],
          discussion_points: [],
          action_items: [],
          activity_logs: []
        })) as MeetingWithDetails[]
      }
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Dashboard error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch dashboard stats.'
    });
  }
});

// ============================================================================
// GET /api/meetings/:id - Get single meeting with all details
// ============================================================================

router.get('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<MeetingWithDetails>>) => {
  try {
    const { id } = req.params;
    
    // Get meeting with organizer
    const meeting = await queryOne<Meeting & { organizer_name: string; organizer_email: string }>(
      `SELECT m.*, u.full_name as organizer_name, u.email as organizer_email
       FROM meetings m
       JOIN users u ON m.organizer_id = u.id
       WHERE m.id = $1`,
      [id]
    );
    
    if (!meeting) {
      return res.status(404).json({
        success: false,
        error: 'Meeting not found.'
      });
    }
    
    // Get all related data
    const [attendees, discussionPoints, actionItems, activityLogs] = await Promise.all([
      query<{ id: string; full_name: string; email: string }>(
        `SELECT u.id, u.full_name, u.email
         FROM meeting_attendees ma
         JOIN users u ON ma.user_id = u.id
         WHERE ma.meeting_id = $1`,
        [id]
      ),
      query<DiscussionPoint>(
        `SELECT * FROM discussion_points WHERE meeting_id = $1 ORDER BY display_order`,
        [id]
      ),
      query<ActionItem & { owner_name: string; owner_email: string; related_discussion_point: string }>(
        `SELECT ai.*, 
                COALESCE(ai.owner_name, u.full_name) as owner_name, 
                COALESCE(ai.owner_email, u.email) as owner_email,
                dp.content as related_discussion_point
         FROM action_items ai
         LEFT JOIN users u ON ai.owner_id = u.id
         LEFT JOIN discussion_points dp ON ai.related_discussion_point_id = dp.id
         WHERE ai.meeting_id = $1
         ORDER BY ai.created_at`,
        [id]
      ),
      query<ActivityLog>(
        `SELECT * FROM activity_logs WHERE meeting_id = $1 ORDER BY created_at DESC`,
        [id]
      )
    ]);
    
    // Get remarks for each action item (include latest_remark as string for frontend)
    const actionItemsWithRemarks = await Promise.all(
      actionItems.map(async (ai) => {
        const remarks = await query<ActionItemRemark & { user_name: string }>(
          `SELECT air.*, u.full_name as user_name
           FROM action_item_remarks air
           LEFT JOIN users u ON air.user_id = u.id
           WHERE air.action_item_id = $1
           ORDER BY air.created_at DESC`,
          [ai.id]
        );
        // Include latest_remark as a string (first remark since ordered DESC)
        const latestRemark = remarks.length > 0 ? remarks[0].content : null;
        return { 
          ...ai, 
          remarks,
          latest_remark: latestRemark  // Frontend expects this as a string
        } as ActionItemWithDetails & { latest_remark: string | null };
      })
    );
    
    const meetingWithDetails: MeetingWithDetails = {
      ...meeting,
      attendees,
      discussion_points: discussionPoints,
      action_items: actionItemsWithRemarks as any,  // Has additional latest_remark field for frontend
      activity_logs: activityLogs
    };
    
    return res.status(200).json({
      success: true,
      data: meetingWithDetails
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Get error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch meeting.'
    });
  }
});

// ============================================================================
// POST /api/meetings - Create new meeting
// ============================================================================

router.post('/', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<Meeting>>) => {
  try {
    const { 
      title, 
      meeting_date, 
      agenda, 
      attendee_ids, 
      discussion_points,
      original_file_name 
    }: CreateMeetingRequest = req.body;
    
    // Validation
    if (!title || !meeting_date) {
      return res.status(400).json({
        success: false,
        error: 'Title and meeting date are required.'
      });
    }
    
    const meeting = await transaction(async (client) => {
      // Create meeting
      const newMeeting = await client.queryOne<Meeting>(
        `INSERT INTO meetings (title, meeting_date, organizer_id, agenda, original_file_name)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [title, meeting_date, req.user!.id, agenda || null, original_file_name || null]
      );
      
      if (!newMeeting) {
        throw new Error('Failed to create meeting');
      }
      
      // Add attendees
      if (attendee_ids && attendee_ids.length > 0) {
        for (const userId of attendee_ids) {
          await client.query(
            `INSERT INTO meeting_attendees (meeting_id, user_id) VALUES ($1, $2)
             ON CONFLICT (meeting_id, user_id) DO NOTHING`,
            [newMeeting.id, userId]
          );
        }
      }
      
      // Add discussion points
      if (discussion_points && discussion_points.length > 0) {
        for (let i = 0; i < discussion_points.length; i++) {
          await client.query(
            `INSERT INTO discussion_points (meeting_id, content, display_order)
             VALUES ($1, $2, $3)`,
            [newMeeting.id, discussion_points[i], i]
          );
        }
      }
      
      // Log activity
      await client.query(
        `INSERT INTO activity_logs (meeting_id, user_id, log_type, message)
         VALUES ($1, $2, $3, $4)`,
        [newMeeting.id, req.user!.id, LogType.INFO, `Meeting created: ${title}`]
      );
      
      return newMeeting;
    });
    
    console.log(`✅ [MEETINGS] Created: ${meeting!.title}`);
    
    return res.status(201).json({
      success: true,
      data: meeting!,
      message: 'Meeting created successfully.'
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Create error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to create meeting.'
    });
  }
});

// ============================================================================
// PUT /api/meetings/:id - Update meeting
// ============================================================================

router.put('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<Meeting>>) => {
  try {
    const { id } = req.params;
    const { title, meeting_date, agenda, is_archived }: UpdateMeetingRequest = req.body;
    
    // Check if meeting exists
    const existing = await queryOne<Meeting>(
      'SELECT * FROM meetings WHERE id = $1',
      [id]
    );
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Meeting not found.'
      });
    }
    
    // Update meeting
    const updated = await queryOne<Meeting>(
      `UPDATE meetings 
       SET title = COALESCE($1, title),
           meeting_date = COALESCE($2, meeting_date),
           agenda = COALESCE($3, agenda),
           is_archived = COALESCE($4, is_archived),
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [title, meeting_date, agenda, is_archived, id]
    );
    
    // Log activity
    await query(
      `INSERT INTO activity_logs (meeting_id, user_id, log_type, message)
       VALUES ($1, $2, $3, $4)`,
      [id, req.user!.id, LogType.UPDATE, `Meeting updated by ${req.user!.full_name}`]
    );
    
    return res.status(200).json({
      success: true,
      data: updated!,
      message: 'Meeting updated successfully.'
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Update error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update meeting.'
    });
  }
});

// ============================================================================
// DELETE /api/meetings/:id - Delete meeting
// ============================================================================

router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { id } = req.params;
    
    const existing = await queryOne<Meeting>(
      'SELECT * FROM meetings WHERE id = $1',
      [id]
    );
    
    if (!existing) {
      return res.status(404).json({
        success: false,
        error: 'Meeting not found.'
      });
    }
    
    // Delete meeting (cascades to related tables)
    await query('DELETE FROM meetings WHERE id = $1', [id]);
    
    console.log(`✅ [MEETINGS] Deleted: ${existing.title}`);
    
    return res.status(200).json({
      success: true,
      message: 'Meeting deleted successfully.'
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Delete error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete meeting.'
    });
  }
});

// ============================================================================
// POST /api/meetings/:id/attendees - Add attendee to meeting
// ============================================================================

router.post('/:id/attendees', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { id } = req.params;
    const { user_id } = req.body;
    
    if (!user_id) {
      return res.status(400).json({
        success: false,
        error: 'User ID is required.'
      });
    }
    
    await query(
      `INSERT INTO meeting_attendees (meeting_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (meeting_id, user_id) DO NOTHING`,
      [id, user_id]
    );
    
    return res.status(201).json({
      success: true,
      message: 'Attendee added successfully.'
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Add attendee error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to add attendee.'
    });
  }
});

// ============================================================================
// DELETE /api/meetings/:id/attendees/:userId - Remove attendee
// ============================================================================

router.delete('/:id/attendees/:userId', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
  try {
    const { id, userId } = req.params;
    
    await query(
      'DELETE FROM meeting_attendees WHERE meeting_id = $1 AND user_id = $2',
      [id, userId]
    );
    
    return res.status(200).json({
      success: true,
      message: 'Attendee removed successfully.'
    });
    
  } catch (error) {
    console.error('❌ [MEETINGS] Remove attendee error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to remove attendee.'
    });
  }
});

// ============================================================================
// EXPORT
// ============================================================================

export default router;
