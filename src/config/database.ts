// ============================================================================
// MINUTESMASTER - DATABASE CONFIGURATION
// ============================================================================

import { Pool, PoolConfig } from 'pg';

// ============================================================================
// CONNECTION POOL CONFIGURATION
// ============================================================================

const poolConfig: PoolConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'minutesmaster',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'root',
  
  // Connection pool settings for production
  min: 2,                          // Minimum connections in pool
  max: 20,                         // Maximum connections in pool
  idleTimeoutMillis: 30000,        // Close idle connections after 30s
  connectionTimeoutMillis: 5000,   // Timeout for new connections
  
  // SSL configuration (enable for production)
  ssl: process.env.NODE_ENV === 'production' 
    ? { rejectUnauthorized: false } 
    : false
};

// ============================================================================
// CREATE CONNECTION POOL
// ============================================================================

const pool = new Pool(poolConfig);

// ============================================================================
// CONNECTION EVENT HANDLERS
// ============================================================================

pool.on('connect', () => {
  console.log(`✅ [DATABASE] New client connected to PostgreSQL at ${poolConfig.host}:${poolConfig.port}`);
});

pool.on('error', (err) => {
  console.error('❌ [DATABASE] Unexpected error on idle client:', err.message);
  // Don't exit process, let the pool handle reconnection
});

pool.on('remove', () => {
  console.log('🔄 [DATABASE] Client removed from pool');
});

// ============================================================================
// DATABASE HELPER FUNCTIONS
// ============================================================================

/**
 * Test database connection
 */
export const testConnection = async (): Promise<boolean> => {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW() as current_time');
    client.release();
    console.log('✅ [DATABASE] Connection test successful:', result.rows[0].current_time);
    return true;
  } catch (error) {
    console.error('❌ [DATABASE] Connection test failed:', error);
    return false;
  }
};

/**
 * Execute a query with parameters
 */
export const query = async <T = unknown>(
  text: string, 
  params?: unknown[]
): Promise<T[]> => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    
    if (process.env.NODE_ENV !== 'production') {
      console.log('📊 [DATABASE] Query executed:', {
        query: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        duration: `${duration}ms`,
        rowCount: result.rowCount
      });
    }
    
    return result.rows as T[];
  } catch (error) {
    console.error('❌ [DATABASE] Query error:', { text, error });
    throw error;
  }
};

/**
 * Execute a query and return single row
 */
export const queryOne = async <T = unknown>(
  text: string, 
  params?: unknown[]
): Promise<T | null> => {
  const rows = await query<T>(text, params);
  return rows[0] || null;
};

/**
 * Execute a transaction with multiple queries
 */
export const transaction = async <T>(
  callback: (client: {
    query: <R = unknown>(text: string, params?: unknown[]) => Promise<R[]>;
    queryOne: <R = unknown>(text: string, params?: unknown[]) => Promise<R | null>;
  }) => Promise<T>
): Promise<T> => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const result = await callback({
      query: async <R = unknown>(text: string, params?: unknown[]) => {
        const res = await client.query(text, params);
        return res.rows as R[];
      },
      queryOne: async <R = unknown>(text: string, params?: unknown[]) => {
        const res = await client.query(text, params);
        return (res.rows[0] as R) || null;
      }
    });
    
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ [DATABASE] Transaction rolled back:', error);
    throw error;
  } finally {
    client.release();
  }
};

/**
 * Close all pool connections (for graceful shutdown)
 */
export const closePool = async (): Promise<void> => {
  console.log('🔄 [DATABASE] Closing connection pool...');
  await pool.end();
  console.log('✅ [DATABASE] Connection pool closed');
};

/**
 * Get pool statistics
 */
export const getPoolStats = () => ({
  totalCount: pool.totalCount,
  idleCount: pool.idleCount,
  waitingCount: pool.waitingCount
});

// ============================================================================
// EXPORT
// ============================================================================

export default pool;
