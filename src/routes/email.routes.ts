// ============================================================================
// MINUTESMASTER - EMAIL ROUTES
// ============================================================================

import { Router, Response } from 'express';
import { 
  AuthenticatedRequest, 
  ApiResponse,
  SendEmailRequest
} from '../types';
import { query, queryOne } from '../config/database';
import { authenticate } from '../middleware/auth';
import { 
  sendEmail, 
  buildActionItemReminderEmail, 
  buildBulkReminderEmail 
} from '../services/email.service';

const router = Router();

// ============================================================================
// POST /api/email/send - Send custom email
// ============================================================================

router.post('/send', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<{ messageId: string }>>) => {
  try {
    const { to, subject, body, actionItemId, meetingId }: SendEmailRequest = req.body;
    
    if (!to || !subject || !body) {
      return res.status(400).json({
        success: false,
        error: 'To, subject, and body are required.'
      });
    }
    
    const result = await sendEmail({
      to,
      subject,
      html: body,
      actionItemId,
      meetingId
    });
    
    if (result.success) {
      return res.status(200).json({
        success: true,
        data: { messageId: result.messageId! },
        message: 'Email sent successfully.'
      });
    } else {
      return res.status(500).json({
        success: false,
        error: result.error || 'Failed to send email.'
      });
    }
    
  } catch (error) {
    console.error('❌ [EMAIL] Send error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to send email.'
    });
  }
});

// ============================================================================
// POST /api/email/notify-owner - Send notification to action item owner
// ============================================================================

router.post('/notify-owner', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<{ messageId: string }>>) => {
  try {
    const { actionItemId } = req.body;
    
    if (!actionItemId) {
      return res.status(400).json({
        success: false,
        error: 'Action item ID is required.'
      });
    }
    
    // Get action item with owner and meeting details
    const actionItem = await queryOne<{
      id: string;
      description: string;
      due_date: string;
      status: string;
      meeting_id: string;
      meeting_title: string;
      owner_name: string;
      owner_email: string;
      related_discussion_point: string;
    }>(
      `SELECT ai.id, ai.description, ai.due_date, ai.status, ai.meeting_id,
              m.title as meeting_title,
              u.full_name as owner_name, u.email as owner_email,
              dp.content as related_discussion_point
       FROM action_items ai
       JOIN meetings m ON ai.meeting_id = m.id
       LEFT JOIN users u ON ai.owner_id = u.id
       LEFT JOIN discussion_points dp ON ai.related_discussion_point_id = dp.id
       WHERE ai.id = $1`,
      [actionItemId]
    );
    
    if (!actionItem) {
      return res.status(404).json({
        success: false,
        error: 'Action item not found.'
      });
    }
    
    if (!actionItem.owner_email) {
      return res.status(400).json({
        success: false,
        error: 'Action item has no owner email assigned.'
      });
    }
    
    // Build email
    const emailHtml = buildActionItemReminderEmail({
      ownerName: actionItem.owner_name,
      meetingTitle: actionItem.meeting_title,
      description: actionItem.description,
      dueDate: actionItem.due_date || 'Not set',
      status: actionItem.status,
      context: actionItem.related_discussion_point
    });
    
    const result = await sendEmail({
      to: actionItem.owner_email,
      subject: `[Action Required] Task Reminder: ${actionItem.description.substring(0, 40)}...`,
      html: emailHtml,
      actionItemId: actionItem.id,
      meetingId: actionItem.meeting_id
    });
    
    if (result.success) {
      // Log activity
      await query(
        `INSERT INTO activity_logs (meeting_id, user_id, action_item_id, log_type, message)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          actionItem.meeting_id,
          req.user!.id,
          actionItemId,
          'INFO',
          `Notification sent to ${actionItem.owner_name} (${actionItem.owner_email})`
        ]
      );
      
      return res.status(200).json({
        success: true,
        data: { messageId: result.messageId! },
        message: `Notification sent to ${actionItem.owner_email}`
      });
    } else {
      return res.status(500).json({
        success: false,
        error: result.error || 'Failed to send notification.'
      });
    }
    
  } catch (error) {
    console.error('❌ [EMAIL] Notify owner error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to send notification.'
    });
  }
});

// ============================================================================
// POST /api/email/notify-attendees - Send bulk notification to all attendees
// ============================================================================

router.post('/notify-attendees', authenticate, async (req: AuthenticatedRequest, res: Response<ApiResponse<{ sent: number; failed: number }>>) => {
  try {
    const { meetingId } = req.body;
    
    if (!meetingId) {
      return res.status(400).json({
        success: false,
        error: 'Meeting ID is required.'
      });
    }
    
    // Get meeting details
    const meeting = await queryOne<{
      id: string;
      title: string;
      meeting_date: string;
    }>(
      'SELECT id, title, meeting_date FROM meetings WHERE id = $1',
      [meetingId]
    );
    
    if (!meeting) {
      return res.status(404).json({
        success: false,
        error: 'Meeting not found.'
      });
    }
    
    // Get all attendees
    const attendees = await query<{ email: string; full_name: string }>(
      `SELECT u.email, u.full_name
       FROM meeting_attendees ma
       JOIN users u ON ma.user_id = u.id
       WHERE ma.meeting_id = $1 AND u.is_active = TRUE`,
      [meetingId]
    );
    
    if (attendees.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No attendees found for this meeting.'
      });
    }
    
    // Build email
    const emailHtml = buildBulkReminderEmail({
      meetingTitle: meeting.title,
      meetingDate: meeting.meeting_date
    });
    
    // Send to all attendees
    let sent = 0;
    let failed = 0;
    
    for (const attendee of attendees) {
      const result = await sendEmail({
        to: attendee.email,
        subject: `[MinutesMaster] Reminder: ${meeting.title}`,
        html: emailHtml,
        meetingId: meeting.id
      });
      
      if (result.success) {
        sent++;
      } else {
        failed++;
      }
    }
    
    // Log activity
    await query(
      `INSERT INTO activity_logs (meeting_id, user_id, log_type, message)
       VALUES ($1, $2, $3, $4)`,
      [
        meetingId,
        req.user!.id,
        'INFO',
        `Bulk notification sent to ${sent} attendees (${failed} failed)`
      ]
    );
    
    return res.status(200).json({
      success: true,
      data: { sent, failed },
      message: `Notifications sent: ${sent} successful, ${failed} failed.`
    });
    
  } catch (error) {
    console.error('❌ [EMAIL] Bulk notify error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to send notifications.'
    });
  }
});

// ============================================================================
// EXPORT
// ============================================================================

export default router;
