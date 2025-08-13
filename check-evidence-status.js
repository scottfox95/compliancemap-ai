const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL, 
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

async function checkResults() {
  console.log('🔍 Checking current analysis results...\n');
  
  const { data: results, error } = await supabase
    .from('safeguard_mappings')
    .select('id, evidence_locations, source_chunks, status, confidence_score')
    .limit(5);
    
  if (error) {
    console.error('❌ Error:', error.message);
    return;
  }
    
  console.log('📊 Results Summary:');
  console.log('   Total results:', results?.length || 0);
  console.log('   Results with evidence_locations:', results?.filter(r => r.evidence_locations).length || 0);
  console.log('   Results with source_chunks:', results?.filter(r => r.source_chunks && r.source_chunks.length > 0).length || 0);
  
  if (results && results.length > 0) {
    console.log('\n📄 Sample result:');
    const sample = results[0];
    console.log('   ID:', sample.id);
    console.log('   Status:', sample.status);
    console.log('   Confidence:', sample.confidence_score + '%');
    console.log('   Has evidence_locations:', !!sample.evidence_locations);
    console.log('   Has source_chunks:', !!(sample.source_chunks && sample.source_chunks.length > 0));
    
    if (!sample.evidence_locations && (!sample.source_chunks || sample.source_chunks.length === 0)) {
      console.log('\n⚠️  ISSUE FOUND:');
      console.log('   Your results were created BEFORE evidence source tracking was implemented.');
      console.log('   This is why you don\'t see "View Evidence" buttons.');
      console.log('\n💡 SOLUTION:');
      console.log('   1. Run the MANUAL_EVIDENCE_MIGRATION.sql in Supabase');
      console.log('   2. Re-analyze a document to see the new evidence tracking features');
    } else {
      console.log('\n✅ Evidence tracking data found! You should see "View Evidence" buttons.');
    }
  } else {
    console.log('\n⚠️  No analysis results found. Upload and analyze a document first.');
  }
}

checkResults().then(() => process.exit(0)).catch(e => { 
  console.error('❌ Error:', e.message); 
  process.exit(1); 
});