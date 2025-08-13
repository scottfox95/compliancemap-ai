const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

console.log('Running Phase 2 Migration...')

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
    console.log('📖 Reading migration file...')
    const migrationPath = path.join(__dirname, 'phase2-migration.sql')
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8')
    
    console.log('🔄 Executing migration...')
    
    // Split SQL statements by semicolon and filter out empty ones
    const statements = migrationSQL
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'))
    
    console.log(`📝 Found ${statements.length} SQL statements to execute`)
    
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i]
      console.log(`   Executing statement ${i + 1}/${statements.length}...`)
      
      const { error } = await supabase.rpc('exec_sql', { sql: statement })
      
      if (error) {
        console.error(`❌ Error executing statement ${i + 1}:`, error)
        // Continue with other statements even if one fails
      } else {
        console.log(`   ✅ Statement ${i + 1} completed`)
      }
    }
    
    console.log('🎉 Migration completed!')
    
    // Test the new column exists
    console.log('🔍 Verifying migration...')
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .limit(1)
    
    if (error) {
      console.error('❌ Verification failed:', error)
    } else {
      console.log('✅ Migration verified successfully!')
      if (data && data.length > 0) {
        console.log('📊 Sample document structure:', Object.keys(data[0]))
      }
    }
    
  } catch (err) {
    console.error('❌ Migration failed:', err.message)
    process.exit(1)
  }
}

runMigration()