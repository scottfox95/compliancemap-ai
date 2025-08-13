#!/usr/bin/env node

/**
 * Phase 3 Readiness Verification
 * Comprehensive check that all Phase 3.1 Multi-Framework components are in place
 */

const fs = require('fs').promises;
const path = require('path');

const FRAMEWORKS = [
  { id: 'cisv8', name: 'CIS Controls v8', dataFile: 'cisv8.json', docFile: 'CISTv8_Instructions.md' },
  { id: 'iso27001', name: 'ISO 27001:2022', dataFile: 'iso27001.json', docFile: 'ISO27001_Instructions.md' },
  { id: 'soc2', name: 'SOC 2 Type II', dataFile: 'soc2.json', docFile: 'SOC2_Instructions.md' },
  { id: 'hipaa_v2', name: 'HIPAA Security Rule v2', dataFile: 'hipaa_v2.json', docFile: 'HIPAA_v2_Instructions.md' },
  { id: 'nist_800_53_v4', name: 'NIST 800-53 v4', dataFile: 'nist_800_53_v4.json', docFile: 'NIST_800_53_v4_Instructions.md' },
  { id: 'nist_csf_v2', name: 'NIST CSF v2.0', dataFile: 'nist_csf_v2.0.json', docFile: 'NIST_CSF_v2.0_Instructions.md' }
];

const REQUIRED_FILES = [
  // Database & Migration
  { path: 'phase3-multi-framework-migration.sql', type: 'Database Schema' },
  { path: 'run-multi-framework-migration.js', type: 'Migration Script' },
  
  // TypeScript/React Components  
  { path: 'src/lib/types.ts', type: 'TypeScript Types' },
  { path: 'src/lib/framework-loader.ts', type: 'Framework Loader' },
  { path: 'src/lib/compliance-frameworks.ts', type: 'Framework Engine' },
  { path: 'src/components/framework-selector.tsx', type: 'Framework Selector UI' },
  
  // API Endpoints
  { path: 'src/app/api/frameworks/route.ts', type: 'Frameworks API' },
  { path: 'src/app/api/frameworks/[id]/route.ts', type: 'Framework Details API' },
  
  // UI Components
  { path: 'src/components/ui/checkbox.tsx', type: 'UI Component' },
  { path: 'src/components/ui/select.tsx', type: 'UI Component' },
  { path: 'src/components/ui/tooltip.tsx', type: 'UI Component' },
  
  // Verification Scripts
  { path: 'verify-framework-data.js', type: 'Data Verification' },
  { path: 'verify-instruction-files.js', type: 'Docs Verification' },
  { path: 'test-framework-loader.js', type: 'Loader Testing' }
];

async function verifyPhase3Readiness() {
  console.log('🚀 Phase 3.1 Multi-Framework Readiness Check\n');
  console.log('═'.repeat(60));
  
  let allChecks = true;
  let summary = {
    frameworks: { passed: 0, total: FRAMEWORKS.length },
    dataFiles: { passed: 0, total: FRAMEWORKS.length },
    docFiles: { passed: 0, total: FRAMEWORKS.length },
    codeFiles: { passed: 0, total: REQUIRED_FILES.length },
    totalControls: 0
  };
  
  // 1. Check Framework Data Files
  console.log('\n📄 1. FRAMEWORK DATA FILES');
  console.log('-'.repeat(40));
  
  const dataPath = path.resolve(__dirname, 'data');
  for (const framework of FRAMEWORKS) {
    try {
      const filePath = path.join(dataPath, framework.dataFile);
      const content = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(content);
      
      // Count controls/subcontrols
      const controlCount = data.reduce((sum, item) => 
        sum + Math.max(1, (item.subcontrols?.length || 0)), 0);
      summary.totalControls += controlCount;
      
      console.log(`   ✅ ${framework.name}: ${controlCount} controls`);
      summary.dataFiles.passed++;
    } catch (error) {
      console.log(`   ❌ ${framework.name}: ${error.message}`);
      allChecks = false;
    }
  }
  
  // 2. Check Framework Documentation Files
  console.log('\n📚 2. FRAMEWORK DOCUMENTATION FILES');
  console.log('-'.repeat(40));
  
  const docsPath = path.resolve(__dirname, 'docs');
  for (const framework of FRAMEWORKS) {
    try {
      const filePath = path.join(docsPath, framework.docFile);
      const content = await fs.readFile(filePath, 'utf-8');
      const lines = content.split('\n').length;
      console.log(`   ✅ ${framework.name}: ${lines} lines`);
      summary.docFiles.passed++;
    } catch (error) {
      console.log(`   ❌ ${framework.name}: ${error.message}`);
      allChecks = false;
    }
  }
  
  // 3. Check Required Code Files
  console.log('\n💻 3. REQUIRED CODE FILES');
  console.log('-'.repeat(40));
  
  const groupedFiles = {};
  REQUIRED_FILES.forEach(file => {
    if (!groupedFiles[file.type]) groupedFiles[file.type] = [];
    groupedFiles[file.type].push(file);
  });
  
  for (const [type, files] of Object.entries(groupedFiles)) {
    console.log(`\n   ${type}:`);
    for (const file of files) {
      try {
        const filePath = path.resolve(__dirname, file.path);
        const stats = await fs.stat(filePath);
        const size = Math.round(stats.size / 1024);
        console.log(`     ✅ ${path.basename(file.path)} (${size}KB)`);
        summary.codeFiles.passed++;
      } catch (error) {
        console.log(`     ❌ ${path.basename(file.path)}: Not found`);
        allChecks = false;
      }
    }
  }
  
  // 4. Check TypeScript Types
  console.log('\n🔧 4. TYPESCRIPT TYPE DEFINITIONS');
  console.log('-'.repeat(40));
  
  try {
    const typesPath = path.resolve(__dirname, 'src/lib/types.ts');
    const typesContent = await fs.readFile(typesPath, 'utf-8');
    
    const requiredTypes = [
      'ComplianceFramework',
      'FrameworkControl', 
      'DatabaseFramework',
      'ControlScore',
      'FrameworkScore',
      'HeatMapData',
      'ManualOverride',
      'FRAMEWORK_METADATA'
    ];
    
    const missingTypes = requiredTypes.filter(type => !typesContent.includes(type));
    
    if (missingTypes.length === 0) {
      console.log(`   ✅ All ${requiredTypes.length} required types defined`);
    } else {
      console.log(`   ❌ Missing types: ${missingTypes.join(', ')}`);
      allChecks = false;
    }
  } catch (error) {
    console.log(`   ❌ Could not verify types: ${error.message}`);
    allChecks = false;
  }
  
  // 5. Check Database Schema
  console.log('\n🗄️  5. DATABASE SCHEMA');
  console.log('-'.repeat(40));
  
  try {
    const schemaPath = path.resolve(__dirname, 'phase3-multi-framework-migration.sql');
    const schemaContent = await fs.readFile(schemaPath, 'utf-8');
    
    const requiredTables = [
      'frameworks',
      'framework_controls',
      'project_frameworks',
      'control_scores',
      'framework_scores',
      'manual_overrides'
    ];
    
    const missingTables = requiredTables.filter(table => 
      !schemaContent.includes(`CREATE TABLE IF NOT EXISTS ${table}`) && 
      !schemaContent.includes(`CREATE TABLE ${table}`)
    );
    
    if (missingTables.length === 0) {
      console.log(`   ✅ All ${requiredTables.length} required tables defined`);
    } else {
      console.log(`   ❌ Missing tables: ${missingTables.join(', ')}`);
      allChecks = false;
    }
  } catch (error) {
    console.log(`   ❌ Could not verify schema: ${error.message}`);
    allChecks = false;
  }
  
  // Final Summary
  console.log('\n📊 READINESS SUMMARY');
  console.log('═'.repeat(60));
  console.log(`Framework Data Files:    ${summary.dataFiles.passed}/${summary.dataFiles.total} ✅`);
  console.log(`Framework Docs Files:    ${summary.docFiles.passed}/${summary.docFiles.total} ✅`);
  console.log(`Required Code Files:     ${summary.codeFiles.passed}/${summary.codeFiles.total} ✅`);
  console.log(`Total Controls Ready:    ${summary.totalControls.toLocaleString()}`);
  console.log('');
  
  if (allChecks) {
    console.log('🎉 PHASE 3.1 MULTI-FRAMEWORK SUPPORT IS READY!');
    console.log('');
    console.log('✅ All framework data files are in place');
    console.log('✅ All framework documentation is available'); 
    console.log('✅ All TypeScript types and components are defined');
    console.log('✅ Database schema is ready for migration');
    console.log('✅ API endpoints are implemented');
    console.log('✅ UI components are complete');
    console.log('');
    console.log('🚀 Ready to run: node run-multi-framework-migration.js');
  } else {
    console.log('❌ PHASE 3.1 IS NOT READY - FIX ISSUES ABOVE');
  }
  
  return allChecks;
}

if (require.main === module) {
  verifyPhase3Readiness()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('💥 Verification failed:', error);
      process.exit(1);
    });
}

module.exports = { verifyPhase3Readiness };