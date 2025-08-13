const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL, 
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function debugEvidenceTracking() {
  console.log('🔍 Debugging Evidence Source Tracking...\n');
  
  // Get the most recent analysis results
  const { data: results, error } = await supabase
    .from('safeguard_mappings')
    .select('*')
    .order('id', { ascending: false })
    .limit(3);
  
  if (error) {
    console.error('❌ Error fetching results:', error.message);
    return;
  }
  
  console.log('📊 Most Recent Analysis Results:');
  results.forEach((result, i) => {
    console.log(`\nResult ${i+1}:`);
    console.log('  ID:', result.id);
    console.log('  Document ID:', result.document_id);
    console.log('  Status:', result.status);
    console.log('  Confidence:', result.confidence_score);
    console.log('  Has evidence_locations:', !!result.evidence_locations);
    console.log('  Evidence_locations type:', typeof result.evidence_locations);
    console.log('  Has source_chunks:', !!(result.source_chunks && result.source_chunks.length > 0));
    console.log('  Source_chunks length:', result.source_chunks ? result.source_chunks.length : 'null');
    console.log('  Has reasoning:', !!result.reasoning);
    console.log('  Has confidence_factors:', !!result.confidence_factors);
    console.log('  Has evidence_quality:', !!result.evidence_quality);
    
    // Show the actual evidence_locations data if it exists
    if (result.evidence_locations) {
      console.log('  Evidence_locations sample:', JSON.stringify(result.evidence_locations).substring(0, 200) + '...');
    }
  });
  
  // Check text chunks availability
  console.log('\n📄 Checking Text Chunks:');
  if (results.length > 0) {
    const { data: chunks, error: chunkError } = await supabase
      .from('text_chunks')
      .select('id, section_title, page_number')
      .eq('document_id', results[0].document_id)
      .limit(5);
    
    if (chunkError) {
      console.log('  ❌ Error fetching chunks:', chunkError.message);
    } else {
      console.log('  Total chunks for latest document:', chunks.length);
      if (chunks.length > 0) {
        console.log('  Sample chunk has section_title:', !!chunks[0].section_title);
        console.log('  Sample chunk has page_number:', !!chunks[0].page_number);
      }
    }
  }
  
  // Check configuration
  console.log('\n🔧 Configuration Check:');
  console.log('  DEV_TEST_LIMIT:', process.env.DEV_TEST_LIMIT);
  console.log('  USE_MOCK_CLAUDE:', process.env.USE_MOCK_CLAUDE);
  console.log('  NODE_ENV:', process.env.NODE_ENV);
  
  // Determine what might be wrong
  console.log('\n🔍 Analysis:');
  const hasEvidence = results.some(r => r.evidence_locations || (r.source_chunks && r.source_chunks.length > 0));
  
  if (!hasEvidence) {
    console.log('❌ ISSUE FOUND: No evidence tracking data in recent results');
    console.log('💡 POSSIBLE CAUSES:');
    console.log('   1. The enhanced Claude function is not being called');
    console.log('   2. Text chunks are missing or not being processed');
    console.log('   3. The new evidence tracking code has a bug');
    console.log('   4. Mock responses are enabled and not including evidence data');
    
    if (process.env.USE_MOCK_CLAUDE === 'true') {
      console.log('\n⚠️  MOCK MODE DETECTED - Evidence tracking should work in mock mode too');
    }
  } else {
    console.log('✅ Evidence tracking data found in recent results');
  }
}

debugEvidenceTracking().then(() => process.exit(0)).catch(e => { 
  console.error('❌ Debug failed:', e.message); 
  process.exit(1); 
});