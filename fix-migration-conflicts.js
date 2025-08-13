#!/usr/bin/env node

/**
 * Fix Migration Conflicts
 * Handle duplicate entries that are causing conflicts
 */

require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function fixMigrationConflicts() {
  console.log('🔧 Fixing Migration Conflicts...\n');
  
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  
  try {
    // Step 1: Check current state
    console.log('📊 Step 1: Checking current framework controls...');
    const { data: currentControls, error } = await supabase
      .from('framework_controls')
      .select('framework_id');
    
    if (error) {
      throw new Error(`Failed to check current controls: ${error.message}`);
    }
    
    // Group by framework
    const frameworkCounts = {};
    if (currentControls) {
      currentControls.forEach(control => {
        frameworkCounts[control.framework_id] = (frameworkCounts[control.framework_id] || 0) + 1;
      });
    }
    
    console.log('   Current framework controls:');
    Object.entries(frameworkCounts).forEach(([framework, count]) => {
      console.log(`     ${framework}: ${count} controls`);
    });
    console.log('');
    
    // Step 2: Load missing frameworks with INSERT IGNORE approach
    const missingFrameworks = ['cisv8', 'soc2', 'hipaa_v2'];
    
    for (const frameworkId of missingFrameworks) {
      console.log(`🔄 Step 2: Loading ${frameworkId} with conflict handling...`);
      
      const filePath = path.join(__dirname, 'data', `${frameworkId}.json`);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const frameworkData = JSON.parse(fileContent);
      
      const controls = [];
      
      for (const item of frameworkData) {
        if (item.subcontrols && item.subcontrols.length > 0) {
          // Framework with subcontrols (like CIS)
          for (const subcontrol of item.subcontrols) {
            controls.push(createControlRecord(frameworkId, item, subcontrol));
          }
        } else {
          // Framework without subcontrols
          controls.push(createControlRecord(frameworkId, item));
        }
      }
      
      console.log(`   Loading ${controls.length} controls for ${frameworkId}...`);
      
      // Insert controls one by one to handle conflicts better
      let successCount = 0;
      let skipCount = 0;
      
      for (const control of controls) {
        const { error } = await supabase
          .from('framework_controls')
          .insert(control);
        
        if (error) {
          if (error.code === '23505') { // Unique constraint violation
            skipCount++;
          } else {
            console.log(`     Warning: ${error.message}`);
          }
        } else {
          successCount++;
        }
      }
      
      console.log(`     ✅ ${successCount} controls inserted, ${skipCount} skipped (already exist)`);
    }
    
    // Step 3: Verify final state
    console.log('\n📊 Step 3: Verifying final state...');
    const { data: finalControls, count: totalCount } = await supabase
      .from('framework_controls')
      .select('framework_id, count', { count: 'exact' });
    
    console.log(`   Total controls in database: ${totalCount}`);
    
    // Get count by framework
    const { data: frameworkControlCounts } = await supabase
      .from('framework_controls')
      .select('framework_id')
      .then(result => {
        const counts = {};
        result.data?.forEach(item => {
          counts[item.framework_id] = (counts[item.framework_id] || 0) + 1;
        });
        return { data: counts };
      });
    
    console.log('   Controls by framework:');
    Object.entries(frameworkControlCounts || {}).forEach(([framework, count]) => {
      console.log(`     ${framework}: ${count} controls`);
    });
    
    console.log('\n🎉 Migration conflicts fixed successfully!');
    
  } catch (error) {
    console.error('\n💥 Fix failed:', error.message);
    process.exit(1);
  }
}

function createControlRecord(frameworkId, item, subcontrol = null) {
  const isSubcontrol = !!subcontrol;
  const controlData = subcontrol || item;
  
  const record = {
    framework_id: frameworkId,
    control_id: item.ref_code,
    control_name: item.name,
    subcontrol_id: isSubcontrol ? controlData.ref_code : null,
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
    case 'cisv8':
      if (controlData.implementation_group) {
        record.implementation_level = `IG${controlData.implementation_group}`;
        record.priority = controlData.implementation_group === 1 ? 'High' : 'Medium';
      }
      break;
      
    case 'iso27001':
      record.control_type = item.control_type;
      record.operational_capability = item.operational_capability;
      break;
      
    case 'hipaa_v2':
      record.implementation_spec = deriveHIPAAImplementationSpec(item.ref_code);
      record.safeguard_type = deriveHIPAASafeguardType(item.category);
      if (record.implementation_spec === 'Required') {
        record.priority = 'High';
      }
      break;
      
    case 'soc2':
      record.trust_service_principle = item.trust_service_principle;
      break;
  }
  
  return record;
}

// Helper functions for HIPAA
function deriveHIPAAImplementationSpec(refCode) {
  const addressableCodes = [
    '164.308(a)(1)(ii)',
    '164.308(a)(5)(ii)',
    '164.308(a)(6)(ii)',
    '164.308(a)(7)(ii)',
    '164.310(a)(2)(ii)',
    '164.310(a)(2)(iii)',
    '164.310(a)(2)(iv)',
    '164.312(a)(2)(ii)',
    '164.312(a)(2)(iii)',
    '164.312(a)(2)(iv)',
    '164.312(a)(2)(v)'
  ];
  
  return addressableCodes.some(code => refCode.includes(code)) ? 'Addressable' : 'Required';
}

function deriveHIPAASafeguardType(category) {
  if (!category) return 'administrative';
  
  const categoryLower = category.toLowerCase();
  if (categoryLower.includes('physical')) return 'physical';
  if (categoryLower.includes('technical')) return 'technical';
  return 'administrative';
}

if (require.main === module) {
  fixMigrationConflicts().catch(console.error);
}

module.exports = { fixMigrationConflicts };