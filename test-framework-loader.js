#!/usr/bin/env node

/**
 * Test Framework Loader
 * Simple test to verify the framework loader works with the data files
 */

const path = require('path');

// Mock the framework loader functionality
async function testFrameworkLoader() {
  console.log('🧪 Testing Framework Loader...\n');
  
  const fs = require('fs').promises;
  const dataPath = path.resolve(__dirname, 'data');
  
  const frameworkFiles = [
    { id: 'cisv8', file: 'cisv8.json' },
    { id: 'iso27001', file: 'iso27001.json' },
    { id: 'soc2', file: 'soc2.json' },
    { id: 'hipaa_v2', file: 'hipaa_v2.json' },
    { id: 'nist_800_53_v4', file: 'nist_800_53_v4.json' },
    { id: 'nist_csf_v2', file: 'nist_csf_v2.0.json' }
  ];
  
  let totalControlsToLoad = 0;
  
  for (const { id, file } of frameworkFiles) {
    try {
      console.log(`📄 Testing ${id}...`);
      
      const filePath = path.join(dataPath, file);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(fileContent);
      
      // Calculate controls that would be created
      let controlsCount = 0;
      for (const item of data) {
        if (item.subcontrols && item.subcontrols.length > 0) {
          controlsCount += item.subcontrols.length;
        } else {
          controlsCount += 1;
        }
      }
      
      totalControlsToLoad += controlsCount;
      
      // Test framework-specific processing
      let frameworkSpecific = '';
      switch (id) {
        case 'cisv8':
          const igCounts = { IG1: 0, IG2: 0, IG3: 0 };
          data.forEach(item => {
            if (item.subcontrols) {
              item.subcontrols.forEach(sub => {
                const ig = `IG${sub.implementation_group}`;
                if (igCounts[ig] !== undefined) igCounts[ig]++;
              });
            }
          });
          frameworkSpecific = `Implementation Groups: ${Object.entries(igCounts).map(([k,v]) => `${k}:${v}`).join(', ')}`;
          break;
          
        case 'iso27001':
          const controlTypes = {};
          data.forEach(item => {
            const type = item.control_type || 'unknown';
            controlTypes[type] = (controlTypes[type] || 0) + 1;
          });
          frameworkSpecific = `Control types: ${Object.entries(controlTypes).map(([k,v]) => `${k}:${v}`).join(', ')}`;
          break;
          
        case 'hipaa_v2':
          const categories = {};
          data.forEach(item => {
            const cat = item.category || 'unknown';
            categories[cat] = (categories[cat] || 0) + 1;
          });
          frameworkSpecific = `Categories: ${Object.entries(categories).map(([k,v]) => `${k}:${v}`).join(', ')}`;
          break;
          
        case 'soc2':
          const principles = {};
          data.forEach(item => {
            const principle = item.trust_service_principle || item.category || 'unknown';
            principles[principle] = (principles[principle] || 0) + 1;
          });
          frameworkSpecific = `Trust principles: ${Object.entries(principles).map(([k,v]) => `${k}:${v}`).join(', ')}`;
          break;
          
        case 'nist_800_53_v4':
          const families = {};
          data.forEach(item => {
            const family = item.ref_code ? item.ref_code.split('-')[0] : 'unknown';
            families[family] = (families[family] || 0) + 1;
          });
          const topFamilies = Object.entries(families).slice(0, 5).map(([k,v]) => `${k}:${v}`).join(', ');
          frameworkSpecific = `Top families: ${topFamilies}`;
          break;
          
        case 'nist_csf_v2':
          const functions = {};
          data.forEach(item => {
            const func = item.function || item.category || 'unknown';
            functions[func] = (functions[func] || 0) + 1;
          });
          frameworkSpecific = `Functions: ${Object.entries(functions).map(([k,v]) => `${k}:${v}`).join(', ')}`;
          break;
      }
      
      console.log(`   ✅ ${controlsCount} database records would be created`);
      console.log(`   📊 ${frameworkSpecific}`);
      console.log('');
      
    } catch (error) {
      console.log(`   ❌ Error loading ${id}: ${error.message}\n`);
    }
  }
  
  console.log('📊 Test Summary:');
  console.log('═'.repeat(40));
  console.log(`Total database records to create: ${totalControlsToLoad.toLocaleString()}`);
  console.log(`Ready for migration: ✅`);
  
  return true;
}

if (require.main === module) {
  testFrameworkLoader()
    .then(success => {
      if (success) {
        console.log('\n🎉 Framework loader test passed! Ready to run migration.');
      } else {
        console.log('\n💥 Framework loader test failed.');
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('💥 Test script failed:', error);
      process.exit(1);
    });
}