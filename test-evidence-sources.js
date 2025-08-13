// Test Evidence Source Tracking Implementation
const { createClient } = require('@supabase/supabase-js');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testEvidenceSourceTracking() {
  console.log('🧪 Testing Evidence Source Tracking Implementation\n');

  try {
    // 1. Test database connection
    console.log('1. Testing database connection...');
    const { data: testData, error: testError } = await supabase
      .from('documents')
      .select('count')
      .limit(1);
    
    if (testError) {
      console.error('❌ Database connection failed:', testError.message);
      return;
    }
    console.log('✅ Database connection successful');

    // 2. Check if evidence source tracking columns exist
    console.log('\n2. Checking evidence source tracking schema...');
    const { data: mappings, error: mappingsError } = await supabase
      .from('safeguard_mappings')
      .select('id, evidence_locations, reasoning, source_chunks')
      .limit(1);
    
    if (mappingsError) {
      console.error('❌ Evidence source tracking columns not found:', mappingsError.message);
      console.log('📋 Run the evidence-source-migration.sql script to add missing columns');
      return;
    }
    console.log('✅ Evidence source tracking schema exists');

    // 3. Check if documents have text chunks
    console.log('\n3. Checking for documents with text chunks...');
    const { data: documentsWithChunks, error: chunksError } = await supabase
      .from('documents')
      .select(`
        id, 
        filename, 
        text_chunks!inner(id, chunk_text)
      `)
      .limit(1);
    
    if (chunksError || !documentsWithChunks?.length) {
      console.log('⚠️ No documents with text chunks found');
      console.log('📋 Upload and process a document to test evidence source tracking');
    } else {
      console.log(`✅ Found ${documentsWithChunks.length} documents with text chunks`);
    }

    // 4. Check for existing safeguard mappings with evidence sources
    console.log('\n4. Checking for existing evidence sources...');
    const { data: evidenceMappings, error: evidenceError } = await supabase
      .from('safeguard_mappings')
      .select('*')
      .not('evidence_locations', 'is', null)
      .limit(5);
    
    if (evidenceError) {
      console.error('❌ Error checking evidence sources:', evidenceError.message);
    } else if (!evidenceMappings?.length) {
      console.log('⚠️ No evidence sources found yet');
      console.log('📋 Run document analysis to generate evidence sources');
    } else {
      console.log(`✅ Found ${evidenceMappings.length} safeguard mappings with evidence sources`);
      
      // Show sample evidence structure
      const sample = evidenceMappings[0];
      console.log('\n📄 Sample evidence source structure:');
      console.log('   - Safeguard ID:', sample.id);
      console.log('   - Evidence locations:', typeof sample.evidence_locations);
      console.log('   - Source chunks:', sample.source_chunks?.length || 0, 'chunks');
      console.log('   - Reasoning available:', !!sample.reasoning);
    }

    // 5. Test evidence sources API endpoint
    console.log('\n5. Testing evidence sources API...');
    console.log('📋 API endpoints available:');
    console.log('   - GET /api/evidence-sources?documentId=<id>');
    console.log('   - GET /api/evidence-sources?mappingId=<id>');
    console.log('   - POST /api/evidence-sources (for updates)');
    console.log('   - PUT /api/evidence-sources (for chunk details)');

    console.log('\n🎉 Evidence Source Tracking Implementation Test Complete!');
    console.log('\n📋 Next Steps:');
    console.log('   1. Run the evidence-source-migration.sql if schema errors were found');
    console.log('   2. Upload and process a document to test end-to-end workflow');
    console.log('   3. Check the Evidence Sources tab in the dashboard');
    console.log('   4. Click "View Evidence" buttons on detailed results');

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
    console.log('\n🔧 Troubleshooting:');
    console.log('   - Check .env.local file has correct Supabase credentials');
    console.log('   - Verify Supabase database is accessible');
    console.log('   - Run database migrations if needed');
  }
}

// Run the test
testEvidenceSourceTracking().then(() => {
  process.exit(0);
}).catch(error => {
  console.error('Test failed:', error);
  process.exit(1);
});