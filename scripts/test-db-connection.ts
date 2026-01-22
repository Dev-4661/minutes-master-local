// ============================================================================
// MINUTESMASTER - DATABASE CONNECTION TEST SCRIPT
// ============================================================================
// Run with: npx tsx scripts/test-db-connection.ts
// ============================================================================

import 'dotenv/config';
import { Pool } from 'pg';

console.log('\n============================================================');
console.log('   POSTGRESQL CONNECTION TEST');
console.log('============================================================\n');

// Display configuration (hide password)
console.log('📋 Configuration:');
console.log(`   Host:     ${process.env.DB_HOST || 'localhost'}`);
console.log(`   Port:     ${process.env.DB_PORT || '5432'}`);
console.log(`   Database: ${process.env.DB_NAME || 'minutesmaster'}`);
console.log(`   User:     ${process.env.DB_USER || 'postgres'}`);
console.log(`   Password: ${process.env.DB_PASSWORD ? '******** (set)' : '⚠️  NOT SET!'}`);
console.log('');

// Create connection pool
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'minutesmaster',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
});

async function testConnection() {
  try {
    console.log('🔄 Testing connection...\n');
    
    // Test 1: Basic connection
    const client = await pool.connect();
    console.log('✅ Step 1: Connected to PostgreSQL server');
    
    // Test 2: Query current time
    const timeResult = await client.query('SELECT NOW() as current_time');
    console.log(`✅ Step 2: Server time: ${timeResult.rows[0].current_time}`);
    
    // Test 3: Check if database exists
    const dbResult = await client.query(
      "SELECT datname FROM pg_database WHERE datname = $1",
      [process.env.DB_NAME || 'minutesmaster']
    );
    if (dbResult.rows.length > 0) {
      console.log(`✅ Step 3: Database "${process.env.DB_NAME || 'minutesmaster'}" exists`);
    } else {
      console.log(`⚠️  Step 3: Database "${process.env.DB_NAME || 'minutesmaster'}" not found`);
    }
    
    // Test 4: Check tables
    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `);
    
    if (tablesResult.rows.length > 0) {
      console.log(`✅ Step 4: Found ${tablesResult.rows.length} tables:`);
      tablesResult.rows.forEach((row, i) => {
        console.log(`   ${i + 1}. ${row.table_name}`);
      });
    } else {
      console.log('⚠️  Step 4: No tables found in database');
    }
    
    // Test 5: Check users table
    try {
      const usersResult = await client.query('SELECT COUNT(*) as count FROM users');
      console.log(`✅ Step 5: Users table has ${usersResult.rows[0].count} record(s)`);
    } catch (e) {
      console.log('⚠️  Step 5: Users table not accessible');
    }
    
    client.release();
    
    console.log('\n------------------------------------------------------------');
    console.log('🎉 DATABASE CONNECTION SUCCESSFUL!');
    console.log('------------------------------------------------------------');
    console.log('Your PostgreSQL database is ready to use.');
    console.log('You can now start the backend server: npm run server');
    console.log('------------------------------------------------------------\n');
    
  } catch (error: any) {
    console.log('\n------------------------------------------------------------');
    console.log('❌ DATABASE CONNECTION FAILED');
    console.log('------------------------------------------------------------');
    console.log('Error:', error);
    console.log('');
    console.log('Error Message:', error?.message || 'Unknown error');
    console.log('Error Code:', error?.code || 'N/A');
    console.log('');
    
    // Provide helpful troubleshooting
    if (error.message.includes('password')) {
      console.log('💡 FIX: Check your DB_PASSWORD in .env file');
    } else if (error.message.includes('does not exist')) {
      console.log('💡 FIX: Create the database first:');
      console.log('   CREATE DATABASE minutesmaster;');
    } else if (error.message.includes('Connection refused') || error.message.includes('ECONNREFUSED')) {
      console.log('💡 FIX: Make sure PostgreSQL is running');
      console.log('   - Check if PostgreSQL service is started');
      console.log('   - Verify the port (default: 5432)');
    } else if (error.message.includes('authentication failed')) {
      console.log('💡 FIX: Wrong username or password');
      console.log('   - Check DB_USER and DB_PASSWORD in .env');
    }
    
    console.log('------------------------------------------------------------\n');
  } finally {
    await pool.end();
    process.exit();
  }
}

testConnection();
