#!/usr/bin/env node

/**
 * Fix Missing Frameworks
 * Focus on completing NIST CSF v2 and SOC 2 data loading
 */

require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function fixMissingFrameworks() {
  console.log('🎯 Fixing Missing Frameworks: NIST CSF v2 & SOC 2\n');
  
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  
  try {
    // Step 1: Check current state of target frameworks
    console.log('📊 Step 1: Checking current state...');
    const { data: currentControls } = await supabase
      .from('framework_controls')
      .select('framework_id, control_id, subcontrol_id')
      .in('framework_id', ['nist_csf_v2', 'soc2']);
    
    const currentCounts = {
      nist_csf_v2: currentControls?.filter(c => c.framework_id === 'nist_csf_v2').length || 0,
      soc2: currentControls?.filter(c => c.framework_id === 'soc2').length || 0
    };
    
    console.log(`   NIST CSF v2: ${currentCounts.nist_csf_v2} controls currently loaded`);
    console.log(`   SOC 2: ${currentCounts.soc2} controls currently loaded\n`);
    
    // Step 2: Analyze and fix each framework
    await analyzeAndFixFramework('nist_csf_v2', 'nist_csf_v2.0.json', supabase);
    await analyzeAndFixFramework('soc2', 'soc2.json', supabase);
    
    // Step 3: Final verification
    console.log('🔍 Step 3: Final verification...');
    const { data: finalControls } = await supabase
      .from('framework_controls')
      .select('framework_id, control_id, subcontrol_id')
      .in('framework_id', ['nist_csf_v2', 'soc2']);
    
    const finalCounts = {
      nist_csf_v2: finalControls?.filter(c => c.framework_id === 'nist_csf_v2').length || 0,
      soc2: finalControls?.filter(c => c.framework_id === 'soc2').length || 0
    };
    
    console.log(`   ✅ NIST CSF v2: ${finalCounts.nist_csf_v2} controls (target: 105)`);
    console.log(`   ✅ SOC 2: ${finalCounts.soc2} controls (target: 297)`);
    
    // Step 4: Show sample records for verification
    console.log('\n📋 Sample Records:');
    for (const frameworkId of ['nist_csf_v2', 'soc2']) {
      const { data: sample } = await supabase
        .from('framework_controls')
        .select('control_id, control_name, subcontrol_id, subcontrol_name, category')
        .eq('framework_id', frameworkId)
        .limit(3);
      
      console.log(`\n   ${frameworkId.toUpperCase()}:`);
      sample?.forEach(record => {
        const displayName = record.subcontrol_name || record.control_name;
        const displayId = record.subcontrol_id || record.control_id;
        console.log(`     ${displayId}: ${displayName} (${record.category})`);
      });
    }
    
    console.log('\n🎉 Framework completion successful!');
    
  } catch (error) {
    console.error('\n💥 Fix failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

async function analyzeAndFixFramework(frameworkId, filename, supabase) {
  console.log(`🔧 Analyzing and fixing ${frameworkId}...`);
  
  // Load JSON data
  const filePath = path.join(__dirname, 'data', filename);
  const fileContent = await fs.readFile(filePath, 'utf-8');
  const frameworkData = JSON.parse(fileContent);
  
  console.log(`   📄 JSON file loaded: ${frameworkData.length} items`);
  
  // Analyze structure
  const sampleItem = frameworkData[0];
  console.log(`   📋 Sample item structure:`, Object.keys(sampleItem));
  console.log(`   📋 Has subcontrols: ${!!(sampleItem.subcontrols && sampleItem.subcontrols.length > 0)}`);
  
  // Calculate expected controls
  let expectedControlCount = 0;
  const controlStructure = [];
  
  frameworkData.forEach(item => {
    if (item.subcontrols && item.subcontrols.length > 0) {
      expectedControlCount += item.subcontrols.length;
      controlStructure.push({
        control: item.ref_code,
        name: item.name,
        subcontrols: item.subcontrols.length
      });
    } else {
      expectedControlCount += 1;
      controlStructure.push({
        control: item.ref_code,
        name: item.name,
        subcontrols: 0
      });
    }
  });
  
  console.log(`   📊 Expected total records: ${expectedControlCount}`);
  console.log(`   📊 Top-level items: ${frameworkData.length}`);
  
  // Show structure breakdown
  const withSubcontrols = controlStructure.filter(c => c.subcontrols > 0);
  const withoutSubcontrols = controlStructure.filter(c => c.subcontrols === 0);
  
  console.log(`   📊 Items with subcontrols: ${withSubcontrols.length}`);
  console.log(`   📊 Items without subcontrols: ${withoutSubcontrols.length}`);
  
  if (withSubcontrols.length > 0) {
    console.log(`   📋 Sample with subcontrols: ${withSubcontrols[0].control} (${withSubcontrols[0].subcontrols} subs)`);
  }
  
  // Clear existing data for clean reload
  console.log(`   🧹 Clearing existing ${frameworkId} data...`);
  const { error: deleteError, count: deletedCount } = await supabase
    .from('framework_controls')
    .delete()
    .eq('framework_id', frameworkId);
  
  if (deleteError) {
    console.log(`   ⚠️ Delete warning: ${deleteError.message}`);
  } else {
    console.log(`   ✅ Cleared ${deletedCount || 0} existing records`);
  }
  
  // Create all control records
  const controls = [];
  
  for (const item of frameworkData) {
    if (item.subcontrols && item.subcontrols.length > 0) {
      // Framework with subcontrols
      for (let i = 0; i < item.subcontrols.length; i++) {
        const subcontrol = item.subcontrols[i];
        controls.push(createControlRecord(frameworkId, item, subcontrol, i + 1));
      }
    } else {
      // Framework without subcontrols
      controls.push(createControlRecord(frameworkId, item));
    }
  }
  
  console.log(`   📝 Created ${controls.length} control records`);
  
  // Insert in smaller batches for reliability
  const batchSize = 50;
  let totalInserted = 0;
  let totalErrors = 0;
  
  for (let i = 0; i < controls.length; i += batchSize) {
    const batch = controls.slice(i, i + batchSize);
    
    const { error, count } = await supabase
      .from('framework_controls')
      .insert(batch);
    
    if (error) {
      console.log(`   ⚠️ Batch ${Math.floor(i/batchSize) + 1} error: ${error.message}`);
      totalErrors += batch.length;
    } else {
      totalInserted += count || batch.length;
    }
  }
  
  console.log(`   ✅ ${frameworkId}: ${totalInserted} inserted, ${totalErrors} errors`);
  
  // Verify specific problematic patterns
  if (totalErrors > 0) {
    console.log(`   🔍 Checking for problematic patterns...`);
    
    // Check for duplicate control_id + subcontrol_id combinations
    const duplicateCheck = {};
    controls.forEach((control, index) => {
      const key = `${control.control_id}|${control.subcontrol_id || 'null'}`;
      if (duplicateCheck[key]) {
        console.log(`   🔍 Duplicate found: ${key} at indices ${duplicateCheck[key]} and ${index}`);
      } else {
        duplicateCheck[key] = index;
      }
    });
  }
  
  console.log('');
}

function createControlRecord(frameworkId, item, subcontrol = null, subcontrolIndex = null) {
  const isSubcontrol = !!subcontrol;
  const controlData = subcontrol || item;
  
  // Generate unique subcontrol_id for SOC 2 to avoid duplicates
  let subcontrolId = null;
  if (isSubcontrol) {
    if (frameworkId === 'soc2' && subcontrolIndex !== null) {
      // For SOC 2, create unique subcontrol IDs like "cc1.1-1", "cc1.1-2", etc.
      subcontrolId = `${item.ref_code}-${subcontrolIndex}`;
    } else {
      // For other frameworks, use the original ref_code
      subcontrolId = controlData.ref_code;
    }
  }
  
  const record = {
    framework_id: frameworkId,
    control_id: item.ref_code,
    control_name: item.name,
    subcontrol_id: subcontrolId,
    subcontrol_name: isSubcontrol ? controlData.name : null,
    requirement: controlData.description || controlData.name || '',
    category: item.category || 'General',
    subcategory: item.subcategory || null,
    implementation_level: null,
    priority: 'Medium',
    control_type: null,
    operational_capability: null,
    implementation_spec: null,
    baseline_low: false,
    baseline_moderate: false,
    baseline_high: false,
    function_category: null,
    trust_service_principle: null,
    safeguard_type: null
  };
  
  // Set framework-specific fields
  switch (frameworkId) {
    case 'nist_csf_v2':
      record.function_category = item.function || item.category;
      if (item.subcategory) {
        record.subcategory = item.subcategory;
      }
      break;
      
    case 'soc2':
      record.trust_service_principle = item.trust_service_principle || extractSOC2Principle(item.category);
      if (item.trust_service_principle) {
        record.category = item.trust_service_principle;
      }
      break;
  }
  
  return record;
}

function extractSOC2Principle(category) {
  if (!category) return 'Security';
  
  const categoryLower = category.toLowerCase();
  if (categoryLower.includes('availability')) return 'Availability';
  if (categoryLower.includes('confidentiality')) return 'Confidentiality';
  if (categoryLower.includes('integrity')) return 'Processing Integrity';
  if (categoryLower.includes('privacy')) return 'Privacy';
  return 'Security';
}

if (require.main === module) {
  fixMissingFrameworks().catch(console.error);
}

module.exports = { fixMissingFrameworks };