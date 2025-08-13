#!/usr/bin/env node

/**
 * Supabase Multi-Framework Migration Runner
 * Simplified version that works with your Supabase setup
 */

require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs').promises;
const path = require('path');

// Supabase configuration
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing required environment variables:');
  console.error('   NEXT_PUBLIC_SUPABASE_URL:', SUPABASE_URL ? '✅' : '❌');
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', SUPABASE_SERVICE_KEY ? '✅' : '❌');
  console.error('\n💡 Please update your .env.local file with your service role key');
  console.error('   Get it from: https://supabase.com/dashboard → Settings → API');
  process.exit(1);
}

async function runSupabaseMigration() {
  console.log('🚀 Starting Supabase Multi-Framework Migration...\n');
  
  // Create Supabase client with service role
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
  
  try {
    // Step 1: Run database schema migration
    console.log('📋 Step 1: Creating multi-framework database schema...');
    await runSchemaMigration(supabase);
    console.log('✅ Schema migration completed\n');
    
    // Step 2: Load framework data
    console.log('📚 Step 2: Loading framework data from JSON files...');
    const loadResults = await loadAllFrameworkData(supabase);
    console.log('✅ Framework data loaded\n');
    
    // Step 3: Migrate existing data
    console.log('🔄 Step 3: Migrating existing CIS v8 data...');
    const migrationResults = await migrateExistingData(supabase);
    console.log('✅ Existing data migrated\n');
    
    // Step 4: Verify migration
    console.log('🔍 Step 4: Verifying migration...');
    await verifyMigration(supabase);
    console.log('✅ Migration verified\n');
    
    // Report summary
    console.log('📊 Migration Summary:');
    console.log('═'.repeat(50));
    loadResults.forEach((result, framework) => {
      if (result.errors && result.errors.length > 0) {
        console.log(`${framework}: ❌ ${result.errors.join(', ')}`);
      } else {
        console.log(`${framework}: ✅ ${result.controlsLoaded} controls loaded`);
      }
    });
    console.log(`CIS v8 mappings migrated: ${migrationResults.mappingsMigrated || 0}`);
    console.log(`Projects associated: ${migrationResults.projectsAssociated || 0}`);
    
    console.log('\n🎉 Multi-framework migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Test framework selection UI in your app');
    console.log('   2. Verify multi-framework analysis works');
    console.log('   3. Test scoring and heat map generation');
    
  } catch (error) {
    console.error('\n💥 Migration failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  }
}

/**
 * Run the database schema migration using Supabase
 */
async function runSchemaMigration(supabase) {
  const migrationPath = path.join(__dirname, 'phase3-multi-framework-migration.sql');
  const migrationSQL = await fs.readFile(migrationPath, 'utf-8');
  
  // Split SQL into individual statements and execute them
  const statements = migrationSQL
    .split(';')
    .map(stmt => stmt.trim())
    .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));
  
  for (const statement of statements) {
    if (statement.trim()) {
      const { error } = await supabase.rpc('exec_sql', { sql: statement + ';' });
      if (error && !error.message.includes('already exists')) {
        // Create exec_sql function if it doesn't exist
        if (error.message.includes('function exec_sql does not exist')) {
          console.log('   Creating exec_sql function...');
          await createExecSqlFunction(supabase);
          // Retry the statement
          const { error: retryError } = await supabase.rpc('exec_sql', { sql: statement + ';' });
          if (retryError && !retryError.message.includes('already exists')) {
            console.warn(`   Warning: ${retryError.message}`);
          }
        } else {
          console.warn(`   Warning: ${error.message}`);
        }
      }
    }
  }
}

/**
 * Create the exec_sql function for running raw SQL
 */
async function createExecSqlFunction(supabase) {
  const createFunctionSQL = `
    CREATE OR REPLACE FUNCTION exec_sql(sql text)
    RETURNS void
    LANGUAGE plpgsql
    SECURITY DEFINER
    AS $$
    BEGIN
      EXECUTE sql;
    END;
    $$;
  `;
  
  const { error } = await supabase.rpc('exec_sql', { sql: createFunctionSQL });
  if (error) {
    // Try direct query if RPC fails
    const { error: queryError } = await supabase.query(createFunctionSQL);
    if (queryError) {
      throw new Error(`Could not create exec_sql function: ${queryError.message}`);
    }
  }
}

/**
 * Load all framework data from JSON files
 */
async function loadAllFrameworkData(supabase) {
  const dataPath = path.resolve(__dirname, 'data');
  const results = new Map();
  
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
      console.log(`  Loading ${id}...`);
      const filePath = path.join(dataPath, file);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const frameworkData = JSON.parse(fileContent);
      
      const result = await loadFrameworkData(supabase, id, frameworkData);
      results.set(id, result);
      console.log(`    ✅ ${id}: ${result.controlsLoaded} controls`);
      
    } catch (error) {
      console.log(`    ❌ ${id}: ${error.message}`);
      results.set(id, { controlsLoaded: 0, errors: [error.message] });
    }
  }
  
  return results;
}

/**
 * Load a single framework's data
 */
async function loadFrameworkData(supabase, frameworkId, data) {
  const metadata = getFrameworkMetadata(frameworkId);
  
  // Insert framework metadata
  const framework = {
    id: frameworkId,
    name: metadata.name,
    version: metadata.version,
    description: metadata.description,
    total_controls: getTotalControlsCount(data, frameworkId),
    implementation_levels: metadata.implementationLevels || null,
    categories: extractCategories(data)
  };
  
  const { error: frameworkError } = await supabase
    .from('frameworks')
    .upsert(framework);
  
  if (frameworkError) {
    throw new Error(`Failed to insert framework: ${frameworkError.message}`);
  }
  
  // Insert controls
  const controls = [];
  
  for (const item of data) {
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
      throw new Error(`Failed to insert controls batch: ${error.message}`);
    }
    
    totalInserted += count || batch.length;
  }
  
  return { controlsLoaded: totalInserted };
}

/**
 * Migrate existing CIS v8 data to new structure
 */
async function migrateExistingData(supabase) {
  let mappingsMigrated = 0;
  let projectsAssociated = 0;
  
  try {
    // Update existing safeguard_mappings with framework_id and control_ref
    const { error: updateError, count: updateCount } = await supabase.rpc('exec_sql', { 
      sql: `
        UPDATE safeguard_mappings 
        SET framework_id = 'cisv8',
            control_ref = cs.control_id || CASE WHEN cs.safeguard_id IS NOT NULL THEN '.' || cs.safeguard_id ELSE '' END
        FROM cis_safeguards cs
        WHERE safeguard_mappings.safeguard_id = cs.id
          AND safeguard_mappings.framework_id IS NULL;
      `
    });
    
    if (!updateError) {
      mappingsMigrated = updateCount || 0;
    }
    
    // Associate all existing projects with CIS v8
    const { data: projects } = await supabase.from('documents').select('id');
    if (projects && projects.length > 0) {
      const associations = projects.map(p => ({ 
        project_id: p.id, 
        framework_id: 'cisv8',
        enabled: true 
      }));
      
      const { error: assocError, count } = await supabase
        .from('project_frameworks')
        .upsert(associations, { onConflict: 'project_id,framework_id' });
      
      if (!assocError) {
        projectsAssociated = count || associations.length;
      }
    }
    
  } catch (error) {
    console.warn(`Migration warning: ${error.message}`);
  }
  
  return { mappingsMigrated, projectsAssociated };
}

/**
 * Verify the migration was successful
 */
async function verifyMigration(supabase) {
  const [fResult, cResult, mResult] = await Promise.all([
    supabase.from('frameworks').select('id, name, total_controls'),
    supabase.from('framework_controls').select('framework_id').not('framework_id', 'is', null),
    supabase.from('safeguard_mappings').select('framework_id').not('framework_id', 'is', null)
  ]);
  
  const frameworks = fResult.data || [];
  const controls = cResult.data || [];
  const mappings = mResult.data || [];
  
  console.log(`   Frameworks loaded: ${frameworks.length}`);
  console.log(`   Controls loaded: ${controls.length}`);
  console.log(`   Mappings with framework_id: ${mappings.length}`);
  
  frameworks.forEach(f => {
    console.log(`     ${f.id}: ${f.name} (${f.total_controls} controls)`);
  });
  
  if (frameworks.length === 0) {
    throw new Error('No frameworks loaded - migration may have failed');
  }
}

// Helper functions (same as original script)
function getFrameworkMetadata(frameworkId) {
  const metadata = {
    cisv8: {
      name: 'CIS Controls v8',
      version: '8.0',
      description: 'Essential cyber hygiene practices',
      implementationLevels: ['IG1', 'IG2', 'IG3']
    },
    iso27001: {
      name: 'ISO 27001:2022',
      version: '2022',
      description: 'Information security management systems'
    },
    soc2: {
      name: 'SOC 2 Type II',
      version: 'Type II',
      description: 'Service organization controls'
    },
    hipaa_v2: {
      name: 'HIPAA Security Rule v2',
      version: 'v2',
      description: 'Protected Health Information safeguards'
    },
    nist_800_53_v4: {
      name: 'NIST 800-53 v4',
      version: 'Revision 4',
      description: 'Security controls for federal information systems'
    },
    nist_csf_v2: {
      name: 'NIST Cybersecurity Framework v2.0',
      version: '2.0',
      description: 'Cybersecurity risk management framework'
    }
  };
  
  return metadata[frameworkId] || {
    name: frameworkId,
    version: '1.0',
    description: 'Compliance framework'
  };
}

function getTotalControlsCount(data, frameworkId) {
  return data.reduce((total, item) => {
    if (item.subcontrols && item.subcontrols.length > 0) {
      return total + item.subcontrols.length;
    }
    return total + 1;
  }, 0);
}

function extractCategories(data) {
  const categories = new Set();
  data.forEach(item => {
    if (item.category) categories.add(item.category);
  });
  return Array.from(categories);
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
    '164.308(a)(1)(ii)',    // Assigned security responsibility
    '164.308(a)(5)(ii)',    // Response and reporting
    '164.308(a)(6)(ii)',    // Data access management
    '164.308(a)(7)(ii)',    // Transmission security
    '164.310(a)(2)(ii)',    // Facility access controls
    '164.310(a)(2)(iii)',   // Workstation use
    '164.310(a)(2)(iv)',    // Device and media controls
    '164.312(a)(2)(ii)',    // Access control
    '164.312(a)(2)(iii)',   // Audit controls
    '164.312(a)(2)(iv)',    // Integrity
    '164.312(a)(2)(v)'      // Transmission security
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
  runSupabaseMigration().catch(console.error);
}

module.exports = { runSupabaseMigration };