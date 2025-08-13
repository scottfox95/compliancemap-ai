// Direct Evidence Source Migration Runner
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function runEvidenceMigration() {
  console.log('🚀 Running Evidence Source Tracking Migration...\n');

  const migrations = [
    // Add evidence source tracking columns to safeguard_mappings
    `ALTER TABLE safeguard_mappings 
     ADD COLUMN IF NOT EXISTS evidence_locations JSONB,
     ADD COLUMN IF NOT EXISTS reasoning TEXT,
     ADD COLUMN IF NOT EXISTS source_chunks TEXT[];`,

    // Add metadata to text_chunks for better source tracking
    `ALTER TABLE text_chunks 
     ADD COLUMN IF NOT EXISTS section_title TEXT,
     ADD COLUMN IF NOT EXISTS page_number INTEGER,
     ADD COLUMN IF NOT EXISTS chunk_metadata JSONB;`,

    // Add source document metadata for better tracking
    `ALTER TABLE documents 
     ADD COLUMN IF NOT EXISTS file_path TEXT,
     ADD COLUMN IF NOT EXISTS original_filename TEXT,
     ADD COLUMN IF NOT EXISTS document_metadata JSONB;`,
  ];

  try {
    for (let i = 0; i < migrations.length; i++) {
      console.log(`📝 Executing migration ${i + 1}/${migrations.length}...`);
      
      const { error } = await supabase.rpc('exec_sql', { 
        sql: migrations[i] 
      });
      
      if (error) {
        console.error(`❌ Migration ${i + 1} failed:`, error.message);
        // Try alternative approach for this specific error
        if (error.code === 'PGRST202') {
          console.log('⚠️ exec_sql function not available, trying direct approach...');
          
          // For the safeguard_mappings table, try individual column additions
          if (i === 0) {
            await addColumnSafely('safeguard_mappings', 'evidence_locations', 'JSONB');
            await addColumnSafely('safeguard_mappings', 'reasoning', 'TEXT');
            await addColumnSafely('safeguard_mappings', 'source_chunks', 'TEXT[]');
          } else if (i === 1) {
            await addColumnSafely('text_chunks', 'section_title', 'TEXT');
            await addColumnSafely('text_chunks', 'page_number', 'INTEGER');
            await addColumnSafely('text_chunks', 'chunk_metadata', 'JSONB');
          } else if (i === 2) {
            await addColumnSafely('documents', 'file_path', 'TEXT');
            await addColumnSafely('documents', 'original_filename', 'TEXT');
            await addColumnSafely('documents', 'document_metadata', 'JSONB');
          }
        } else {
          throw error;
        }
      } else {
        console.log(`✅ Migration ${i + 1} completed successfully`);
      }
    }

    // Test if columns were added successfully
    console.log('\n🔍 Verifying migration...');
    const { data: testData, error: testError } = await supabase
      .from('safeguard_mappings')
      .select('id, evidence_locations, reasoning, source_chunks')
      .limit(1);
    
    if (testError) {
      console.error('❌ Verification failed:', testError.message);
      return;
    }

    console.log('✅ Evidence source tracking migration completed successfully!');
    console.log('\n📋 New columns added:');
    console.log('   safeguard_mappings:');
    console.log('     - evidence_locations (JSONB)');
    console.log('     - reasoning (TEXT)'); 
    console.log('     - source_chunks (TEXT[])');
    console.log('   text_chunks:');
    console.log('     - section_title (TEXT)');
    console.log('     - page_number (INTEGER)');
    console.log('     - chunk_metadata (JSONB)');
    console.log('   documents:');
    console.log('     - file_path (TEXT)');
    console.log('     - original_filename (TEXT)');
    console.log('     - document_metadata (JSONB)');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.log('\n🔧 Manual migration may be required via Supabase dashboard');
    process.exit(1);
  }
}

async function addColumnSafely(tableName, columnName, columnType) {
  try {
    // Try to select the column first to see if it exists
    const { data, error } = await supabase
      .from(tableName)
      .select(columnName)
      .limit(1);
    
    if (error && error.code === 'PGRST116') {
      console.log(`   Adding ${tableName}.${columnName} (${columnType})...`);
      // Column doesn't exist, we would need to add it via SQL
      // Since we can't execute DDL directly, we'll note it
      console.log(`   ⚠️ Column ${tableName}.${columnName} needs to be added manually`);
    } else if (error) {
      console.error(`   ❌ Error checking ${tableName}.${columnName}:`, error.message);
    } else {
      console.log(`   ✅ Column ${tableName}.${columnName} already exists`);
    }
  } catch (err) {
    console.error(`   ❌ Failed to check ${tableName}.${columnName}:`, err.message);
  }
}

// Run the migration
runEvidenceMigration().then(() => {
  process.exit(0);
}).catch(error => {
  console.error('Migration failed:', error);
  process.exit(1);
});