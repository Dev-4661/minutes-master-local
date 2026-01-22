// ============================================================================
// MINUTESMASTER - MAIN SERVER ENTRY POINT
// ============================================================================

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import 'dotenv/config';

// Database
import { testConnection, closePool } from './config/database';

// Routes
import authRoutes from './routes/auth.routes';
import usersRoutes from './routes/users.routes';
import meetingsRoutes from './routes/meetings.routes';
import actionItemsRoutes from './routes/actionItems.routes';
import externalRoutes from './routes/external.routes';
import emailRoutes from './routes/email.routes';

// Services
import { verifyEmailConnection, sendEmail } from './services/email.service';

// ============================================================================
// APP CONFIGURATION
// ============================================================================

const app = express();
const PORT = parseInt(process.env.PORT || '3001');

// ============================================================================
// MIDDLEWARE
// ============================================================================

// CORS - Allow frontend origins
app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    process.env.FRONTEND_URL || ''
  ].filter(Boolean),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging (development)
if (process.env.NODE_ENV !== 'production') {
  app.use((req: Request, res: Response, next: NextFunction) => {
    console.log(`📥 ${req.method} ${req.path}`);
    next();
  });
}

// ============================================================================
// HEALTH CHECK ENDPOINTS
// ============================================================================

app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'MinutesMaster API',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

app.get('/api/status', (req: Request, res: Response) => {
  res.json({
    status: 'online',
    service: 'MinutesMaster AI Backend',
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// API ROUTES
// ============================================================================

// Authentication
app.use('/api/auth', authRoutes);

// Users
app.use('/api/users', usersRoutes);

// Meetings
app.use('/api/meetings', meetingsRoutes);

// Action Items
app.use('/api/action-items', actionItemsRoutes);

// External Updates (public, no auth)
app.use('/api/external', externalRoutes);

// Email
app.use('/api/email', emailRoutes);

// ============================================================================
// LEGACY EMAIL ENDPOINT (for backwards compatibility)
// ============================================================================

app.post('/api/send-email', async (req: Request, res: Response) => {
  const { to, subject, body, actionItemId, meetingId } = req.body;
  
  console.log(`[MAILER] Incoming request for: ${to}`);
  
  if (!to || !subject || !body) {
    return res.status(400).json({
      success: false,
      message: 'Missing required email fields (to, subject, or body)'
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
      messageId: result.messageId
    });
  } else {
    return res.status(500).json({
      success: false,
      message: result.error || 'Failed to send email'
    });
  }
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

// 404 Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.path}`
  });
});

// Global Error Handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('❌ [SERVER] Unhandled error:', err);
  
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message
  });
});

// ============================================================================
// SERVER STARTUP
// ============================================================================

const startServer = async () => {
  console.log('\n============================================================');
  console.log('   MINUTESMASTER AI - BACKEND SERVER');
  console.log('============================================================\n');
  
  // Test database connection
  console.log('🔄 [STARTUP] Testing database connection...');
  console.log(`   Host: ${process.env.DB_HOST || 'localhost'}`);
  console.log(`   Port: ${process.env.DB_PORT || '5432'}`);
  console.log(`   Database: ${process.env.DB_NAME || 'minutesmaster'}`);
  console.log(`   User: ${process.env.DB_USER || 'postgres'}`);
  const dbConnected = await testConnection();
  
  if (!dbConnected) {
    console.error('❌ [STARTUP] Database connection failed. Check your credentials.');
    console.error('   Ensure PostgreSQL is running and .env is configured correctly.');
    console.error('   Verify:');
    console.error('   - PostgreSQL service is running');
    console.error('   - Port matches (default: 5432)');
    console.error('   - Database "minutesmaster" exists');
    console.error('   - Credentials in .env are correct');
    process.exit(1);
  }
  
  // Test email connection
  console.log('🔄 [STARTUP] Testing email connection...');
  await verifyEmailConnection();
  
  // Start server
  app.listen(PORT, () => {
    console.log('\n------------------------------------------------------------');
    console.log(`🚀 [SERVER] Running at http://localhost:${PORT}`);
    console.log('------------------------------------------------------------');
    console.log('');
    console.log('📋 API Endpoints:');
    console.log('   POST   /api/auth/register     - Register new user');
    console.log('   POST   /api/auth/login        - Login');
    console.log('   GET    /api/auth/me           - Get current user');
    console.log('   GET    /api/users             - List users');
    console.log('   GET    /api/meetings          - List meetings');
    console.log('   POST   /api/meetings          - Create meeting');
    console.log('   GET    /api/meetings/:id      - Get meeting details');
    console.log('   GET    /api/meetings/dashboard - Dashboard stats');
    console.log('   GET    /api/action-items      - List action items');
    console.log('   POST   /api/action-items/meeting/:id - Create action item');
    console.log('   PUT    /api/action-items/:id  - Update action item');
    console.log('   POST   /api/action-items/:id/remarks - Add remark');
    console.log('   GET    /api/external/action-item - Get via token (public)');
    console.log('   POST   /api/external/update-remarks - Update via token (public)');
    console.log('   POST   /api/send-email        - Send email (legacy)');
    console.log('');
    console.log('------------------------------------------------------------');
    console.log('👉 Frontend should connect to: http://localhost:' + PORT);
    console.log('------------------------------------------------------------\n');
  });
};

// ============================================================================
// GRACEFUL SHUTDOWN
// ============================================================================

const shutdown = async (signal: string) => {
  console.log(`\n⚠️  [SERVER] Received ${signal}. Shutting down gracefully...`);
  
  try {
    await closePool();
    console.log('✅ [SERVER] Database connections closed');
    process.exit(0);
  } catch (error) {
    console.error('❌ [SERVER] Error during shutdown:', error);
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ============================================================================
// START
// ============================================================================

startServer();
