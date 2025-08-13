#!/usr/bin/env node

/**
 * Verify Framework Instruction Files
 * Check that all framework instruction markdown files are present and properly formatted
 */

const fs = require('fs').promises;
const path = require('path');

const instructionFiles = [
  { id: 'cisv8', file: 'CISTv8_Instructions.md', framework: 'CIS Controls v8' },
  { id: 'iso27001', file: 'ISO27001_Instructions.md', framework: 'ISO 27001:2022' },
  { id: 'soc2', file: 'SOC2_Instructions.md', framework: 'SOC 2 Type II' },
  { id: 'hipaa_v2', file: 'HIPAA_v2_Instructions.md', framework: 'HIPAA Security Rule v2' },
  { id: 'nist_800_53_v4', file: 'NIST_800_53_v4_Instructions.md', framework: 'NIST 800-53 v4' },
  { id: 'nist_csf_v2', file: 'NIST_CSF_v2.0_Instructions.md', framework: 'NIST CSF v2.0' }
];

async function verifyInstructionFiles() {
  console.log('📚 Verifying Framework Instruction Files...\n');
  
  const docsPath = path.resolve(__dirname, 'docs');
  console.log(`📁 Docs directory: ${docsPath}\n`);
  
  let totalFiles = 0;
  let errors = [];
  
  for (const { id, file, framework } of instructionFiles) {
    try {
      const filePath = path.join(docsPath, file);
      console.log(`📄 Checking ${file}...`);
      
      // Check if file exists and is readable
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const lines = fileContent.split('\n');
      totalFiles++;
      
      // Check basic markdown structure
      let hasTable = false;
      let hasIntent = false;
      let hasGranularity = false;
      let hasOutcome = false;
      let hasReadingSection = false;
      let hasPitfalls = false;
      
      for (const line of lines) {
        if (line.includes('| Fact') || line.includes('Intent')) hasIntent = true;
        if (line.includes('Granularity')) hasGranularity = true;
        if (line.includes('Outcome')) hasOutcome = true;
        if (line.includes('Reading & Using')) hasReadingSection = true;
        if (line.includes('Pitfalls')) hasPitfalls = true;
        if (line.includes('|') && line.includes('Details')) hasTable = true;
      }
      
      console.log(`   ✅ ${framework}`);
      console.log(`      File size: ${Math.round(fileContent.length / 1024)}KB`);
      console.log(`      Lines: ${lines.length}`);
      
      // Validate structure
      const structureChecks = {
        'Framework table': hasTable && hasIntent && hasGranularity && hasOutcome,
        'Reading section': hasReadingSection,
        'Pitfalls section': hasPitfalls
      };
      
      Object.entries(structureChecks).forEach(([check, passed]) => {
        console.log(`      ${passed ? '✅' : '⚠️ '} ${check}`);
        if (!passed) {
          errors.push(`${id}: Missing ${check.toLowerCase()}`);
        }
      });
      
      console.log('');
      
    } catch (error) {
      errors.push(`${id}: ${error.message}`);
      console.log(`   ❌ ${id}: ${error.message}\n`);
    }
  }
  
  console.log('📊 Summary:');
  console.log('═'.repeat(40));
  console.log(`Instruction files verified: ${totalFiles}/${instructionFiles.length}`);
  
  if (errors.length > 0) {
    console.log(`\n⚠️  Issues found:`);
    errors.forEach(error => console.log(`   • ${error}`));
  } else {
    console.log(`\n🎉 All instruction files are properly formatted!`);
  }
  
  // Check directory structure
  console.log('\n📁 Directory Structure:');
  try {
    const files = await fs.readdir(docsPath);
    console.log(`   docs/ contains: ${files.join(', ')}`);
    
    const expectedFiles = instructionFiles.map(f => f.file);
    const missingFiles = expectedFiles.filter(f => !files.includes(f));
    const extraMdFiles = files.filter(f => f.endsWith('.md') && !expectedFiles.includes(f));
    
    if (missingFiles.length > 0) {
      console.log(`   ❌ Missing files: ${missingFiles.join(', ')}`);
    }
    if (extraMdFiles.length > 0) {
      console.log(`   ℹ️  Extra markdown files: ${extraMdFiles.join(', ')}`);
    }
    
  } catch (error) {
    console.log(`   ❌ Could not read docs directory: ${error.message}`);
  }
  
  // Sample content preview
  if (totalFiles > 0) {
    console.log('\n📖 Sample Content Preview:');
    try {
      const sampleFile = path.join(docsPath, 'ISO27001_Instructions.md');
      const sampleContent = await fs.readFile(sampleFile, 'utf-8');
      const firstLines = sampleContent.split('\n').slice(0, 5);
      console.log('   ISO 27001 Instructions (first 5 lines):');
      firstLines.forEach((line, i) => {
        console.log(`   ${i + 1}: ${line.substring(0, 80)}${line.length > 80 ? '...' : ''}`);
      });
    } catch (error) {
      console.log('   Could not preview sample content');
    }
  }
  
  return errors.length === 0;
}

if (require.main === module) {
  verifyInstructionFiles()
    .then(success => {
      if (!success) {
        console.log('\n💥 Verification failed - please fix issues before proceeding');
        process.exit(1);
      }
      console.log('\n✅ Instruction files verification completed successfully');
    })
    .catch(error => {
      console.error('💥 Verification script failed:', error);
      process.exit(1);
    });
}

module.exports = { verifyInstructionFiles };