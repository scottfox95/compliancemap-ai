#!/usr/bin/env node

/**
 * Simplified Supabase Multi-Framework Migration
 * Uses direct table operations instead of raw SQL
 */

require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

// Supabase configuration
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing required environment variables');
  process.exit(1);
}

async function runSimpleMigration() {
  console.log('🚀 Starting Simplified Multi-Framework Migration...\n');
  
  // Create Supabase client with service role
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  
  try {
    // Step 1: Create tables manually using Supabase SQL editor
    console.log('📋 Step 1: Checking if tables exist...');
    await checkTables(supabase);
    console.log('✅ Tables checked\n');
    
    // Step 2: Load framework metadata
    console.log('📚 Step 2: Loading framework metadata...');
    await loadFrameworkMetadata(supabase);
    console.log('✅ Framework metadata loaded\n');
    
    // Step 3: Load framework controls
    console.log('🔧 Step 3: Loading framework controls...');
    const controlsLoaded = await loadFrameworkControls(supabase);
    console.log('✅ Framework controls loaded\n');
    
    // Step 4: Associate projects with CIS v8
    console.log('🔄 Step 4: Associating existing projects with CIS v8...');
    const projectsAssociated = await associateProjects(supabase);
    console.log('✅ Projects associated\n');
    
    // Step 5: Verify migration
    console.log('🔍 Step 5: Verifying migration...');
    await verifyMigration(supabase);
    
    console.log('\n📊 Migration Summary:');
    console.log('═'.repeat(50));
    Object.entries(controlsLoaded).forEach(([framework, count]) => {
      console.log(`${framework}: ✅ ${count} controls loaded`);
    });
    console.log(`Projects associated with CIS v8: ${projectsAssociated}`);
    
    console.log('\n🎉 Multi-framework migration completed successfully!');
    
  } catch (error) {
    console.error('\n💥 Migration failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

async function checkTables(supabase) {
  // Check if frameworks table exists
  const { data, error } = await supabase
    .from('frameworks')
    .select('count', { count: 'exact' })
    .limit(0);
  
  if (error && error.code === '42P01') {
    console.log('   ❌ frameworks table does not exist');
    console.log('   📝 Please run the schema migration first:');
    console.log('   1. Go to your Supabase Dashboard → SQL Editor');
    console.log('   2. Copy and paste the contents of phase3-multi-framework-migration.sql');
    console.log('   3. Run the SQL to create the tables');
    throw new Error('Tables not found. Run schema migration first.');
  }
  
  console.log('   ✅ Tables appear to exist');
}

async function loadFrameworkMetadata(supabase) {
  const frameworks = [
    {
      id: 'cisv8',
      name: 'CIS Controls v8',
      version: '8.0',
      description: 'Essential cyber hygiene practices',
      total_controls: 153,
      implementation_levels: ['IG1', 'IG2', 'IG3'],
      categories: ['Basic Cyber Hygiene', 'Asset Management', 'Data Protection', 'Security Configuration']
    },
    {
      id: 'iso27001',
      name: 'ISO 27001:2022',
      version: '2022',
      description: 'Information security management systems',
      total_controls: 93,
      implementation_levels: null,
      categories: ['organizational control', 'people control', 'physical control', 'technological control']
    },
    {
      id: 'soc2',
      name: 'SOC 2 Type II',
      version: 'Type II',
      description: 'Service organization controls',
      total_controls: 297,
      implementation_levels: null,
      categories: ['Common Criteria', 'Security', 'Availability', 'Processing Integrity', 'Confidentiality', 'Privacy']
    },
    {
      id: 'hipaa_v2',
      name: 'HIPAA Security Rule v2',
      version: 'v2',
      description: 'Protected Health Information safeguards',
      total_controls: 92,
      implementation_levels: null,
      categories: ['Administrative', 'Physical', 'Technical']
    },
    {
      id: 'nist_800_53_v4',
      name: 'NIST 800-53 v4',
      version: 'Revision 4',
      description: 'Security controls for federal information systems',
      total_controls: 1129,
      implementation_levels: null,
      categories: ['Access Control', 'Awareness and Training', 'Audit and Accountability', 'Configuration Management']
    },
    {
      id: 'nist_csf_v2',
      name: 'NIST Cybersecurity Framework v2.0',
      version: '2.0',
      description: 'Cybersecurity risk management framework',
      total_controls: 105,
      implementation_levels: null,
      categories: ['Govern', 'Identify', 'Protect', 'Detect', 'Respond', 'Recover']
    }
  ];
  
  for (const framework of frameworks) {
    const { error } = await supabase
      .from('frameworks')
      .upsert(framework, { onConflict: 'id' });
    
    if (error) {
      throw new Error(`Failed to insert framework ${framework.id}: ${error.message}`);
    }
    
    console.log(`   ✅ ${framework.name} metadata loaded`);
  }
}

async function loadFrameworkControls(supabase) {
  const dataPath = path.resolve(__dirname, 'data');
  const results = {};
  
  const frameworkFiles = [
    { id: 'cisv8', file: 'cisv8.json' },
    { id: 'iso27001', file: 'iso27001.json' },
    { id: 'soc2', file: 'soc2.json' },
    { id: 'hipaa_v2', file: 'hipaa_v2.json' },
    { id: 'nist_800_53_v4', file: 'nist_800_53_v4.json' },
    { id: 'nist_csf_v2', file: 'nist_csf_v2.0.json' }
  ];
  
  for (const { id, file } of frameworkFiles) {
    try {
      console.log(`   Loading ${id} controls...`);
      
      const filePath = path.join(dataPath, file);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const frameworkData = JSON.parse(fileContent);
      
      const controls = [];
      
      for (const item of frameworkData) {
        if (item.subcontrols && item.subcontrols.length > 0) {
          // Framework with subcontrols (like CIS)
          for (const subcontrol of item.subcontrols) {
            controls.push(createControlRecord(id, item, subcontrol));
          }
        } else {
          // Framework without subcontrols
          controls.push(createControlRecord(id, item));
        }
      }
      
      // Insert controls in batches
      const batchSize = 100;
      let totalInserted = 0;
      
      for (let i = 0; i < controls.length; i += batchSize) {
        const batch = controls.slice(i, i + batchSize);
        
        const { error, count } = await supabase
          .from('framework_controls')
          .upsert(batch, { 
            onConflict: 'framework_id,control_id,subcontrol_id',
            ignoreDuplicates: false 
          });
        
        if (error) {
          console.error(`Error inserting batch for ${id}:`, error.message);
          // Continue with next batch
        } else {
          totalInserted += count || batch.length;
        }
      }
      
      results[id] = totalInserted;
      console.log(`     ✅ ${totalInserted} controls inserted`);
      
    } catch (error) {
      console.log(`     ❌ Error loading ${id}: ${error.message}`);
      results[id] = 0;
    }
  }
  
  return results;
}

async function associateProjects(supabase) {
  // Get all existing projects
  const { data: projects, error: projectsError } = await supabase
    .from('documents')
    .select('id');
  
  if (projectsError) {
    console.log(`   ⚠️ Could not get projects: ${projectsError.message}`);
    return 0;
  }
  
  if (!projects || projects.length === 0) {
    console.log('   ℹ️  No existing projects found');
    return 0;
  }
  
  // Associate all projects with CIS v8
  const associations = projects.map(project => ({
    project_id: project.id,
    framework_id: 'cisv8',
    enabled: true
  }));
  
  const { error, count } = await supabase
    .from('project_frameworks')
    .upsert(associations, { 
      onConflict: 'project_id,framework_id',
      ignoreDuplicates: true 
    });
  
  if (error) {
    console.log(`   ⚠️ Could not associate projects: ${error.message}`);
    return 0;
  }
  
  console.log(`   ✅ ${projects.length} projects associated with CIS v8`);
  return count || projects.length;
}

async function verifyMigration(supabase) {
  const [fResult, cResult] = await Promise.all([
    supabase.from('frameworks').select('id, name, total_controls'),
    supabase.from('framework_controls').select('framework_id', { count: 'exact' })
  ]);
  
  const frameworks = fResult.data || [];
  const controlsCount = cResult.count || 0;
  
  console.log(`   Frameworks loaded: ${frameworks.length}`);
  console.log(`   Total controls loaded: ${controlsCount}`);
  
  frameworks.forEach(f => {
    console.log(`     ${f.id}: ${f.name} (${f.total_controls} expected)`);
  });
  
  if (frameworks.length === 0) {
    throw new Error('No frameworks loaded - migration failed');
  }
  
  if (controlsCount === 0) {
    throw new Error('No controls loaded - migration failed');
  }
  
  console.log('✅ Migration verified successfully');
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
      
    case 'nist_800_53_v4':
      record.baseline_low = item.baseline_low || false;
      record.baseline_moderate = item.baseline_moderate || false;
      record.baseline_high = item.baseline_high || false;
      if (item.baseline_low) {
        record.priority = 'High';
      }
      break;
      
    case 'soc2':
      record.trust_service_principle = item.trust_service_principle;
      break;
      
    case 'nist_csf_v2':
      record.function_category = item.function;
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

// Run the migration
if (require.main === module) {
  runSimpleMigration().catch(console.error);
}

module.exports = { runSimpleMigration };