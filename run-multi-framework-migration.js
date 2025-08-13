#!/usr/bin/env node

/**
 * Multi-Framework Migration Script
 * Phase 3.1: Migrate from CIS-only to multi-framework support
 * 
 * This script:
 * 1. Creates the new multi-framework database schema
 * 2. Loads all framework data from existing JSON files
 * 3. Migrates existing CIS v8 mappings to new structure
 * 4. Associates existing projects with CIS v8 framework
 */

const { Client } = require('pg');
const fs = require('fs').promises;
const path = require('path');

// Database configuration
const dbConfig = {
  host: 'localhost',
  port: 5432,
  database: 'compliancemap',
  user: 'your_username',
  password: 'your_password'
};

// Supabase configuration (if using Supabase)
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

async function runMigration() {
  console.log('🚀 Starting Phase 3 Multi-Framework Migration...\n');
  
  let client;
  
  try {
    // Connect to database
    if (SUPABASE_URL && SUPABASE_KEY) {
      console.log('📡 Using Supabase connection...');
      const { createClient } = require('@supabase/supabase-js');
      client = createClient(SUPABASE_URL, SUPABASE_KEY);
    } else {
      console.log('🐘 Connecting to PostgreSQL...');
      client = new Client(dbConfig);
      await client.connect();
    }
    
    console.log('✅ Database connected');
    
    // Step 1: Run database schema migration
    console.log('\n📋 Step 1: Creating multi-framework database schema...');
    await runSchemaMigration(client);
    console.log('✅ Schema migration completed');
    
    // Step 2: Load framework data
    console.log('\n📚 Step 2: Loading framework data from JSON files...');
    const loadResults = await loadAllFrameworkData(client);
    console.log('✅ Framework data loaded');
    
    // Step 3: Migrate existing data
    console.log('\n🔄 Step 3: Migrating existing CIS v8 data...');
    const migrationResults = await migrateExistingData(client);
    console.log('✅ Existing data migrated');
    
    // Step 4: Verify migration
    console.log('\n🔍 Step 4: Verifying migration...');
    await verifyMigration(client);
    console.log('✅ Migration verified');
    
    // Report summary
    console.log('\n📊 Migration Summary:');
    console.log('═'.repeat(50));
    loadResults.forEach((result, framework) => {
      console.log(`${framework}: ${result.controlsLoaded} controls loaded`);
    });
    console.log(`CIS v8 mappings migrated: ${migrationResults.mappingsMigrated}`);
    console.log(`Projects associated: ${migrationResults.projectsAssociated}`);
    
    console.log('\n🎉 Multi-framework migration completed successfully!');
    console.log('\n📝 Next steps:');
    console.log('   1. Test framework selection UI');
    console.log('   2. Verify multi-framework analysis works');
    console.log('   3. Test scoring and heat map generation');
    
  } catch (error) {
    console.error('\n💥 Migration failed:', error.message);
    console.error('Full error:', error);
    process.exit(1);
  } finally {
    if (client && client.end) {
      await client.end();
    }
  }
}

/**
 * Run the database schema migration
 */
async function runSchemaMigration(client) {
  const migrationPath = path.join(__dirname, 'phase3-multi-framework-migration.sql');
  const migrationSQL = await fs.readFile(migrationPath, 'utf-8');
  
  if (client.rpc) {
    // Supabase client - execute via RPC or raw SQL
    const { error } = await client.rpc('exec_sql', { sql: migrationSQL });
    if (error) throw error;
  } else {
    // PostgreSQL client
    await client.query(migrationSQL);
  }
}

/**
 * Load all framework data from JSON files
 */
async function loadAllFrameworkData(client) {
  const frameworksPath = path.resolve(__dirname, 'data');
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
      const filePath = path.join(frameworksPath, file);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const frameworkData = JSON.parse(fileContent);
      
      const result = await loadFrameworkData(client, id, frameworkData);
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
async function loadFrameworkData(client, frameworkId, data) {
  const metadata = getFrameworkMetadata(frameworkId);
  
  // Insert framework metadata
  const framework = {
    id: frameworkId,
    name: metadata.name,
    version: metadata.version,
    description: metadata.description,
    total_controls: getTotalControlsCount(data, frameworkId),
    implementation_levels: metadata.implementationLevels ? JSON.stringify(metadata.implementationLevels) : null,
    categories: JSON.stringify(extractCategories(data))
  };
  
  if (client.from) {
    // Supabase
    await client.from('frameworks').upsert(framework);
  } else {
    // PostgreSQL
    await client.query(`
      INSERT INTO frameworks (id, name, version, description, total_controls, implementation_levels, categories)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        version = EXCLUDED.version,
        description = EXCLUDED.description,
        total_controls = EXCLUDED.total_controls,
        implementation_levels = EXCLUDED.implementation_levels,
        categories = EXCLUDED.categories,
        updated_at = NOW()
    `, [framework.id, framework.name, framework.version, framework.description, 
        framework.total_controls, framework.implementation_levels, framework.categories]);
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
    
    if (client.from) {
      // Supabase
      const { count } = await client.from('framework_controls').upsert(batch);
      totalInserted += count || batch.length;
    } else {
      // PostgreSQL - build INSERT statement
      const values = batch.map((_, index) => {
        const baseIndex = index * 21; // 21 columns
        return `($${baseIndex + 1}, $${baseIndex + 2}, $${baseIndex + 3}, $${baseIndex + 4}, $${baseIndex + 5}, 
                 $${baseIndex + 6}, $${baseIndex + 7}, $${baseIndex + 8}, $${baseIndex + 9}, $${baseIndex + 10},
                 $${baseIndex + 11}, $${baseIndex + 12}, $${baseIndex + 13}, $${baseIndex + 14}, $${baseIndex + 15},
                 $${baseIndex + 16}, $${baseIndex + 17}, $${baseIndex + 18}, $${baseIndex + 19}, $${baseIndex + 20}, $${baseIndex + 21})`;
      }).join(', ');
      
      const flatParams = batch.flatMap(control => [
        control.framework_id, control.control_id, control.control_name,
        control.subcontrol_id, control.subcontrol_name, control.requirement,
        control.category, control.subcategory, control.implementation_level,
        control.priority, control.control_type, control.operational_capability,
        control.implementation_spec, control.baseline_low, control.baseline_moderate,
        control.baseline_high, control.function_category, control.trust_service_principle,
        control.safeguard_type
      ]);
      
      await client.query(`
        INSERT INTO framework_controls (
          framework_id, control_id, control_name, subcontrol_id, subcontrol_name,
          requirement, category, subcategory, implementation_level, priority,
          control_type, operational_capability, implementation_spec,
          baseline_low, baseline_moderate, baseline_high,
          function_category, trust_service_principle, safeguard_type
        ) VALUES ${values}
        ON CONFLICT (framework_id, control_id, subcontrol_id) DO NOTHING
      `, flatParams);
      
      totalInserted += batch.length;
    }
  }
  
  return { controlsLoaded: totalInserted };
}

/**
 * Migrate existing CIS v8 data to new structure
 */
async function migrateExistingData(client) {
  let mappingsMigrated = 0;
  let projectsAssociated = 0;
  
  try {
    // Update existing safeguard_mappings with framework_id and control_ref
    if (client.from) {
      // Supabase - use RPC function
      const { data } = await client.rpc('migrate_existing_mappings');
      mappingsMigrated = data?.length || 0;
    } else {
      // PostgreSQL
      const result = await client.query(`
        UPDATE safeguard_mappings 
        SET framework_id = 'cisv8',
            control_ref = cs.control_id || CASE WHEN cs.safeguard_id IS NOT NULL THEN '.' || cs.safeguard_id ELSE '' END
        FROM cis_safeguards cs
        WHERE safeguard_mappings.safeguard_id = cs.id
          AND safeguard_mappings.framework_id IS NULL
      `);
      mappingsMigrated = result.rowCount || 0;
    }
    
    // Associate all existing projects with CIS v8
    if (client.from) {
      // Supabase
      const { data: projects } = await client.from('documents').select('id');
      if (projects && projects.length > 0) {
        const associations = projects.map(p => ({ project_id: p.id, framework_id: 'cisv8' }));
        const { count } = await client.from('project_frameworks').upsert(associations);
        projectsAssociated = count || 0;
      }
    } else {
      // PostgreSQL
      const result = await client.query(`
        INSERT INTO project_frameworks (project_id, framework_id, enabled)
        SELECT d.id, 'cisv8', TRUE
        FROM documents d
        ON CONFLICT (project_id, framework_id) DO NOTHING
      `);
      projectsAssociated = result.rowCount || 0;
    }
    
  } catch (error) {
    console.warn(`Migration warning: ${error.message}`);
  }
  
  return { mappingsMigrated, projectsAssociated };
}

/**
 * Verify the migration was successful
 */
async function verifyMigration(client) {
  let frameworks, controls, mappings;
  
  if (client.from) {
    // Supabase
    const [fResult, cResult, mResult] = await Promise.all([
      client.from('frameworks').select('id, name, total_controls'),
      client.from('framework_controls').select('framework_id').not('framework_id', 'is', null),
      client.from('safeguard_mappings').select('framework_id').not('framework_id', 'is', null)
    ]);
    
    frameworks = fResult.data || [];
    controls = cResult.data || [];
    mappings = mResult.data || [];
  } else {
    // PostgreSQL
    const [fResult, cResult, mResult] = await Promise.all([
      client.query('SELECT id, name, total_controls FROM frameworks'),
      client.query('SELECT framework_id FROM framework_controls WHERE framework_id IS NOT NULL'),
      client.query('SELECT framework_id FROM safeguard_mappings WHERE framework_id IS NOT NULL')
    ]);
    
    frameworks = fResult.rows;
    controls = cResult.rows;
    mappings = mResult.rows;
  }
  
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

// Helper functions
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
      // HIPAA doesn't have implementation_spec in JSON, derive from ref_code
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
  // Based on HIPAA Security Rule, most core safeguards are Required
  // Some specific ones are Addressable - this is a simplified mapping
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
  runMigration().catch(console.error);
}

module.exports = { runMigration };