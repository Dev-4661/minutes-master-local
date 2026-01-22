import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import 'dotenv/config';

const app = express();

// Enable CORS for the Vite development server (port 5173)
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  methods: ['POST', 'GET', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}) as any);

app.use(express.json() as any);

/**
 * Configure Nodemailer transporter for Gmail
 * Note: Office 365 SMTP Auth was disabled by company policy
 * Using personal Gmail as fallback
 */
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'divyeshboddu2003@gmail.com',
    pass: process.env.EMAIL_PASSWORD // Loaded from .env
  }
});

// Verify SMTP connection on startup with detailed logging
console.log('\n--- Initializing MinutesMaster AI Mailer ---');
transporter.verify((error, success) => {
  if (error) {
    console.error('❌ [SMTP ERROR] Connection failed. Please check your EMAIL_PASSWORD in .env');
    console.error('Error details:', error.message);
    console.warn('⚠️  Server will continue running but emails will not be sent until credentials are fixed.');
  } else {
    console.log('✅ [SMTP SUCCESS] Server is ready to relay messages from: divyeshboddu2003@gmail.com');
  }
});

app.post('/api/send-email', async (req, res) => {
  const { to, subject, body, actionItemId } = req.body;

  console.log(`[MAILER] Incoming request for: ${to}`);

  if (!to || !subject || !body) {
    console.warn('[MAILER] Rejecting request: Missing required fields (to, subject, or body)');
    return res.status(400).json({ 
      success: false, 
      message: 'Missing required email fields (to, subject, or body)' 
    });
  }

  try {
    console.log(`[MAILER] Attempting to send email to: ${to}`);
    console.log(`[MAILER] Subject: ${subject}`);
    
    const info = await transporter.sendMail({
      from: '"MinutesMaster AI" <divyeshboddu2003@gmail.com>',
      to: to,
      subject: subject,
      html: body,
      headers: {
        'X-Action-Item-ID': actionItemId || 'N/A'
      }
    });

    console.log('✅ [MAILER SUCCESS] Email sent successfully!');
    console.log(`✅ [MAILER SUCCESS] Message ID: ${info.messageId}`);
    console.log(`✅ [MAILER SUCCESS] Recipient: ${to}`);

    return res.status(200).json({
      success: true,
      messageId: info.messageId
    });

  } catch (error: any) {
    console.error('❌ [MAILER ERROR] Failed to send email');
    console.error('❌ [MAILER ERROR] Details:', error.message);
    console.error('❌ [MAILER ERROR] Recipient:', to);
    
    if (error.message.includes('Invalid login') || error.message.includes('credentials')) {
      console.error('❌ [MAILER ERROR] Authentication failed. Please check EMAIL_PASSWORD in .env');
      console.error('💡 [HINT] Generate a new App Password at: https://myaccount.google.com/apppasswords');
    }
    
    return res.status(500).json({
      success: false,
      message: error.message || 'Internal Server Error during email dispatch'
    });
  }
});

// Health check endpoint for the Vite proxy to verify connectivity
app.get('/api/status', (req, res) => {
  res.json({ 
    status: 'online', 
    service: 'MinutesMaster AI Relay',
    timestamp: new Date().toISOString()
  });
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log('------------------------------------------------------------');
  console.log(`🚀 [BACKEND] Relay Server running at http://localhost:${PORT}`);
  console.log('------------------------------------------------------------');
  console.log(`👉 STEP 1: Keep this terminal open ("npm run server")`);
  console.log(`👉 STEP 2: Run "npm run dev" in another terminal for the UI`);
  console.log('------------------------------------------------------------\n');
});