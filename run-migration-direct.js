const { createClient } = require('@supabase/supabase-js')

console.log('Running Phase 2 Migration (Direct Approach)...')

// Load environment variables
require('dotenv').config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function runMigration() {
  try {
    console.log('🔄 Adding file_size column to documents table...')
    
    // First, let's check if the column already exists by trying to select it
    console.log('🔍 Checking if file_size column already exists...')
    
    const { data: testData, error: testError } = await supabase
      .from('documents')
      .select('file_size')
      .limit(1)
    
    if (!testError) {
      console.log('✅ file_size column already exists!')
      return
    }
    
    if (testError.code !== 'PGRST116') { // PGRST116 is the "column doesn't exist" error
      console.error('❌ Unexpected error checking column:', testError)
      return
    }
    
    console.log('📝 Column doesn\'t exist, need to add it manually...')
    console.log('')
    console.log('⚠️  I cannot directly execute ALTER TABLE statements through the Supabase JavaScript client.')
    console.log('📋 Please run the following SQL manually in your Supabase SQL Editor:')
    console.log('')
    console.log('-- Phase 2 Migration: Add support for multi-file uploads')
    console.log('ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_size BIGINT;')
    console.log('ALTER TABLE documents ADD COLUMN IF NOT EXISTS markdown_path TEXT;')
    console.log('ALTER TABLE documents ADD COLUMN IF NOT EXISTS conversion_status TEXT DEFAULT \'completed\';')
    console.log('ALTER TABLE documents ADD COLUMN IF NOT EXISTS conversion_error TEXT;')
    console.log('')
    console.log('-- Add indexes for better performance')
    console.log('CREATE INDEX IF NOT EXISTS idx_documents_file_type ON documents(file_type);')
    console.log('CREATE INDEX IF NOT EXISTS idx_documents_processing_status ON documents(processing_status);')
    console.log('CREATE INDEX IF NOT EXISTS idx_documents_upload_date ON documents(upload_date);')
    console.log('')
    console.log('💡 Go to: https://supabase.com/dashboard/project/[your-project]/sql')
    console.log('   Paste the SQL above and click "Run"')
    
  } catch (err) {
    console.error('❌ Migration check failed:', err.message)
  }
}

runMigration()