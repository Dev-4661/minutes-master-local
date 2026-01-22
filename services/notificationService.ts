// ============================================================================
// MINUTESMASTER - NOTIFICATION SERVICE (PostgreSQL Version)
// ============================================================================
// Handles email notifications via the backend API
// ============================================================================

import { emailApi, getAuthToken } from './apiService';

export interface EmailPayload {
  to: string;
  from?: string;
  subject: string;
  body: string;
  actionItemId?: string;
  meetingId?: string;
}

// ============================================================================
// NOTIFICATION SERVICE CLASS
// ============================================================================

class NotificationService {
  private relayEmail = "divyeshboddu2003@gmail.com";
  
  // API endpoint (now uses the apiService)
  private apiEndpoint = import.meta.env.VITE_API_URL 
    ? `${import.meta.env.VITE_API_URL}/send-email`
    : "http://localhost:3001/api/send-email";

  // ============================================================================
  // SEND EMAIL
  // ============================================================================

  async sendEmail(
    payload: Omit<EmailPayload, 'from'>
  ): Promise<{ success: boolean; messageId: string }> {

    console.log(
      `%c[RELAY INITIATED] To: ${payload.to}`,
      "color: #3b82f6; font-weight: bold;"
    );

    try {
      // Build action link for email (uses HashRouter format)
      const baseUrl = window.location.origin;
      const actionLink = payload.actionItemId && payload.meetingId
        ? `${baseUrl}/#/update-action-item?meetingId=${payload.meetingId}&actionItemId=${payload.actionItemId}`
        : null;

      console.log('🔗 EMAIL LINK GENERATED:');
      console.log('   Meeting ID:', payload.meetingId);
      console.log('   Action Item ID:', payload.actionItemId);
      console.log('   Full URL:', actionLink);

      // Build final email body with action link button
      const finalBody = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto;">
          ${payload.body}

          ${
            actionLink
              ? `
                <br/><br/>
                <table cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0;">
                  <tr>
                    <td style="background-color: #2563eb; border-radius: 6px; padding: 0;">
                      <a
                        href="${actionLink}"
                        target="_blank"
                        style="
                          display: inline-block;
                          padding: 14px 24px;
                          background-color: #2563eb;
                          color: #ffffff;
                          text-decoration: none;
                          border-radius: 6px;
                          font-weight: 600;
                          font-size: 14px;
                        "
                      >
                        📝 Update Action Item
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="color: #6b7280; font-size: 12px; margin-top: 20px;">
                  Can't click the button? Copy this link: ${actionLink}
                </p>
              `
              : ''
          }
          
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;" />
          <p style="color: #9ca3af; font-size: 11px; text-align: center;">
            This email was sent by MinutesMaster. Please do not reply to this email.
          </p>
        </div>
      `;

      // Send via API
      const response = await emailApi.send(
        payload.to,
        payload.subject,
        finalBody,
        payload.actionItemId,
        payload.meetingId
      );

      if (response.success) {
        const messageId = (response.data as any)?.messageId || `msg_${Date.now()}`;
        console.log(
          `%c[RELAY SUCCESS] Message ID: ${messageId}`,
          "color: #10b981; font-weight: bold;"
        );
        return { success: true, messageId };
      }

      // If apiService failed, try direct fetch as fallback
      return await this.sendEmailDirect(payload.to, payload.subject, finalBody, payload.actionItemId);

    } catch (error: any) {
      console.error(
        '%c[RELAY FAILED]',
        "color: #ef4444; font-weight: bold;",
        error.message
      );

      return {
        success: false,
        messageId: `err_${Date.now()}`
      };
    }
  }

  // ============================================================================
  // DIRECT EMAIL (FALLBACK)
  // ============================================================================

  private async sendEmailDirect(
    to: string,
    subject: string,
    body: string,
    actionItemId?: string
  ): Promise<{ success: boolean; messageId: string }> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      const token = getAuthToken();
      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      };

      const response = await fetch(this.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ to, subject, body, actionItemId }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMessage = 'Failed to send email';
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch {
          errorMessage = `Backend Error ${response.status}: ${response.statusText}`;
        }
        throw new Error(errorMessage);
      }

      const result = await response.json();

      return {
        success: true,
        messageId: result.messageId || result.data?.messageId || `msg_${Date.now()}`
      };

    } catch (error: any) {
      const errorMsg = error.name === 'AbortError' ? 'Request timed out' : error.message;

      console.error('%c[DIRECT RELAY FAILED]', "color: #ef4444; font-weight: bold;", errorMsg);

      if (error.message?.includes('Failed to fetch')) {
        console.warn(
          "CRITICAL: Backend server is not running. Run 'npm run server' in a separate terminal."
        );
      }

      return {
        success: false,
        messageId: `err_${Date.now()}`
      };
    }
  }

  // ============================================================================
  // HELPERS
  // ============================================================================

  getSystemRelay() {
    return this.relayEmail;
  }
}

// ============================================================================
// EXPORT
// ============================================================================

export const notificationService = new NotificationService();
