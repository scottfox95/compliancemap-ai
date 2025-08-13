#!/usr/bin/env node

/**
 * Verify Framework Data Files
 * Quick script to check that all framework JSON files are present and valid
 */

const fs = require('fs').promises;
const path = require('path');

const frameworkFiles = [
  { id: 'cisv8', file: 'cisv8.json', expectedStructure: 'CIS with subcontrols' },
  { id: 'iso27001', file: 'iso27001.json', expectedStructure: 'ISO without subcontrols' },
  { id: 'soc2', file: 'soc2.json', expectedStructure: 'SOC 2 controls' },
  { id: 'hipaa_v2', file: 'hipaa_v2.json', expectedStructure: 'HIPAA safeguards' },
  { id: 'nist_800_53_v4', file: 'nist_800_53_v4.json', expectedStructure: 'NIST 800-53 controls' },
  { id: 'nist_csf_v2', file: 'nist_csf_v2.0.json', expectedStructure: 'NIST CSF subcategories' }
];

async function verifyFrameworkData() {
  console.log('🔍 Verifying Framework Data Files...\n');
  
  const dataPath = path.resolve(__dirname, 'data');
  console.log(`📁 Data directory: ${dataPath}\n`);
  
  let totalFiles = 0;
  let totalControls = 0;
  let errors = [];
  
  for (const { id, file, expectedStructure } of frameworkFiles) {
    try {
      const filePath = path.join(dataPath, file);
      console.log(`📄 Checking ${file}...`);
      
      // Check if file exists
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(fileContent);
      
      if (!Array.isArray(data)) {
        throw new Error('Framework data should be an array');
      }
      
      totalFiles++;
      totalControls += data.length;
      
      // Analyze structure
      const sampleItem = data[0];
      const hasSubcontrols = sampleItem?.subcontrols && Array.isArray(sampleItem.subcontrols);
      const subcontrolsCount = data.reduce((sum, item) => sum + (item.subcontrols?.length || 0), 0);
      
      console.log(`   ✅ ${id}: ${data.length} controls${hasSubcontrols ? ` + ${subcontrolsCount} subcontrols` : ''}`);
      console.log(`      Structure: ${expectedStructure}`);
      console.log(`      Sample fields: ${Object.keys(sampleItem || {}).slice(0, 5).join(', ')}`);
      
      // Framework-specific validation (flexible - these can be added during migration)
      if (id === 'cisv8' && !hasSubcontrols) {
        console.log(`   ⚠️  ${id}: Expected subcontrols but none found (will be handled during migration)`);
      }
      if (id === 'iso27001' && !sampleItem?.control_type) {
        console.log(`   ⚠️  ${id}: Expected control_type field but not found (will be handled during migration)`);
      }
      if (id === 'hipaa_v2' && !sampleItem?.implementation_spec) {
        console.log(`   ℹ️  ${id}: implementation_spec field not in root structure (may be derived from requirement text)`);
      }
      
      console.log('');
      
    } catch (error) {
      errors.push(`${id}: ${error.message}`);
      console.log(`   ❌ ${id}: ${error.message}\n`);
    }
  }
  
  console.log('📊 Summary:');
  console.log('═'.repeat(40));
  console.log(`Files verified: ${totalFiles}/${frameworkFiles.length}`);
  console.log(`Total controls: ${totalControls.toLocaleString()}`);
  
  if (errors.length > 0) {
    console.log(`\n⚠️  Issues found:`);
    errors.forEach(error => console.log(`   • ${error}`));
  } else {
    console.log(`\n🎉 All framework files are valid and ready to load!`);
  }
  
  // Check if directories match expected structure
  console.log('\n📁 Directory Structure:');
  try {
    const files = await fs.readdir(dataPath);
    console.log(`   data/ contains: ${files.join(', ')}`);
    
    const expectedFiles = frameworkFiles.map(f => f.file);
    const missingFiles = expectedFiles.filter(f => !files.includes(f));
    const extraJsonFiles = files.filter(f => f.endsWith('.json') && !expectedFiles.includes(f));
    
    if (missingFiles.length > 0) {
      console.log(`   ❌ Missing files: ${missingFiles.join(', ')}`);
    }
    if (extraJsonFiles.length > 0) {
      console.log(`   ℹ️  Extra JSON files: ${extraJsonFiles.join(', ')}`);
    }
    
  } catch (error) {
    console.log(`   ❌ Could not read data directory: ${error.message}`);
  }
  
  return errors.length === 0;
}

if (require.main === module) {
  verifyFrameworkData()
    .then(success => {
      if (!success) {
        console.log('\n💥 Verification failed - please fix issues before running migration');
        process.exit(1);
      }
      console.log('\n✅ Verification completed successfully');
    })
    .catch(error => {
      console.error('💥 Verification script failed:', error);
      process.exit(1);
    });
}

module.exports = { verifyFrameworkData };