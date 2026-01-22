// ============================================================================
// MINUTESMASTER - EMAIL SERVICE
// ============================================================================

import nodemailer from 'nodemailer';
import { query } from '../config/database';

// ============================================================================
// CONFIGURATION
// ============================================================================

const EMAIL_FROM = process.env.EMAIL_FROM || 'divyeshboddu2003@gmail.com';
const EMAIL_PASSWORD = process.env.EMAIL_PASSWORD || '';
const APP_URL = process.env.APP_URL || 'http://localhost:5173';

// ============================================================================
// TRANSPORTER SETUP
// ============================================================================

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: EMAIL_FROM,
    pass: EMAIL_PASSWORD
  }
});

// ============================================================================
// VERIFY CONNECTION
// ============================================================================

export const verifyEmailConnection = async (): Promise<boolean> => {
  try {
    await transporter.verify();
    console.log('✅ [EMAIL] SMTP connection verified');
    return true;
  } catch (error) {
    console.error('❌ [EMAIL] SMTP connection failed:', error);
    console.warn('⚠️  Email notifications will not work until credentials are fixed.');
    return false;
  }
};

// ============================================================================
// SEND EMAIL FUNCTION
// ============================================================================

interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  actionItemId?: string;
  meetingId?: string;
}

export const sendEmail = async (params: SendEmailParams): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
}> => {
  const { to, subject, html, actionItemId, meetingId } = params;
  
  console.log(`📧 [EMAIL] Sending to: ${to}`);
  console.log(`📧 [EMAIL] Subject: ${subject}`);
  
  try {
    // Build update link if actionItemId and meetingId provided
    let finalHtml = html;
    
    if (actionItemId && meetingId) {
      const updateLink = `${APP_URL}/#/update-action-item?meetingId=${meetingId}&actionItemId=${actionItemId}`;
      
      finalHtml = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          ${html}
          <br/><br/>
          <a
            href="${updateLink}"
            target="_blank"
            style="
              display: inline-block;
              padding: 12px 18px;
              background-color: #2563eb;
              color: #ffffff;
              text-decoration: none;
              border-radius: 6px;
              font-weight: 600;
            "
          >
            Update Action Item
          </a>
          <br/><br/>
          <p style="font-size: 12px; color: #666;">
            This link will expire in 72 hours for security.
          </p>
        </div>
      `;
    }
    
    const info = await transporter.sendMail({
      from: `"MinutesMaster AI" <${EMAIL_FROM}>`,
      to,
      subject,
      html: finalHtml,
      headers: {
        'X-Action-Item-ID': actionItemId || 'N/A',
        'X-Meeting-ID': meetingId || 'N/A'
      }
    });
    
    console.log(`✅ [EMAIL] Sent successfully. Message ID: ${info.messageId}`);
    
    // Log to database
    await query(
      `INSERT INTO email_notifications (action_item_id, recipient_email, subject, message_id, status, sent_at)
       VALUES ($1, $2, $3, $4, $5, NOW())`,
      [actionItemId || null, to, subject, info.messageId, 'sent']
    );
    
    return {
      success: true,
      messageId: info.messageId
    };
    
  } catch (error: any) {
    console.error(`❌ [EMAIL] Failed to send to ${to}:`, error.message);
    
    // Log failure to database
    await query(
      `INSERT INTO email_notifications (action_item_id, recipient_email, subject, status, error_message)
       VALUES ($1, $2, $3, $4, $5)`,
      [actionItemId || null, to, subject, 'failed', error.message]
    );
    
    return {
      success: false,
      error: error.message
    };
  }
};

// ============================================================================
// EMAIL TEMPLATES
// ============================================================================

export const buildActionItemReminderEmail = (params: {
  ownerName: string;
  meetingTitle: string;
  description: string;
  dueDate: string;
  status: string;
  context?: string;
}): string => {
  const { ownerName, meetingTitle, description, dueDate, status, context } = params;
  
  return `
    <div style="font-family: sans-serif; color: #333; max-width: 600px; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px;">
      <h2 style="color: #2563eb; margin-top: 0;">Task Notification</h2>
      <p>Hi <strong>${ownerName}</strong>,</p>
      <p>You have an assigned action item from the meeting: <strong>${meetingTitle}</strong>.</p>
      <div style="background-color: #f9fafb; padding: 16px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; font-weight: bold; color: #111827;">${description}</p>
        <p style="margin: 8px 0 0 0; font-size: 14px; color: #4b5563;"><strong>Due Date:</strong> ${dueDate}</p>
        <p style="margin: 4px 0 0 0; font-size: 14px; color: #4b5563;"><strong>Current Status:</strong> ${status}</p>
      </div>
      ${context ? `<p style="font-size: 14px; color: #6b7280; font-style: italic;">Context: ${context}</p>` : ''}
      <p>Please click the button below to update your progress.</p>
    </div>
  `;
};

export const buildBulkReminderEmail = (params: {
  meetingTitle: string;
  meetingDate: string;
}): string => {
  const { meetingTitle, meetingDate } = params;
  
  return `
    <div style="font-family: sans-serif; color: #333; max-width: 600px;">
      <h2 style="color: #2563eb;">Meeting Action Items Reminder</h2>
      <p>Hello Team,</p>
      <p>This is an automated reminder regarding the action items from our meeting: <strong>${meetingTitle}</strong> held on ${meetingDate}.</p>
      <p>Please log in to the MinutesMaster repository to update your task status.</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
      <p style="font-size: 12px; color: #666;">This email was sent automatically by the MinutesMaster AI System.</p>
    </div>
  `;
};

// ============================================================================
// EXPORT
// ============================================================================

export default {
  verifyEmailConnection,
  sendEmail,
  buildActionItemReminderEmail,
  buildBulkReminderEmail
};
