// Unified Framework Loader
// Loads all framework data from existing JSON files into the new multi-framework database schema

import fs from 'fs/promises';
import path from 'path';
import { supabase } from './supabase';
import { 
  DatabaseFramework, 
  DatabaseFrameworkControl, 
  FrameworkLoadResult,
  FRAMEWORK_METADATA 
} from './types';

export class FrameworkLoader {
  private readonly frameworksPath = path.resolve(process.cwd(), 'data');
  
  /**
   * Load all frameworks from JSON files
   */
  public async loadAllFrameworks(): Promise<Map<string, FrameworkLoadResult>> {
    const results = new Map<string, FrameworkLoadResult>();
    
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
        const result = await this.loadFramework(id, file);
        results.set(id, result);
        console.log(`✅ Loaded ${id}: ${result.controlsLoaded} controls`);
      } catch (error) {
        console.error(`❌ Failed to load ${id}:`, error);
        results.set(id, {
          framework: this.createEmptyFramework(id),
          controlsLoaded: 0,
          errors: [error instanceof Error ? error.message : 'Unknown error']
        });
      }
    }
    
    return results;
  }
  
  /**
   * Load a single framework from JSON file
   */
  public async loadFramework(frameworkId: string, filename: string): Promise<FrameworkLoadResult> {
    try {
      const filePath = path.join(this.frameworksPath, filename);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const frameworkData = JSON.parse(fileContent);
      
      // Insert framework metadata
      const framework = await this.insertFrameworkMetadata(frameworkId, frameworkData);
      
      // Insert controls
      const controlsLoaded = await this.insertFrameworkControls(frameworkId, frameworkData);
      
      return {
        framework,
        controlsLoaded,
        errors: []
      };
    } catch (error) {
      throw new Error(`Failed to load framework ${frameworkId}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  
  /**
   * Insert framework metadata into database
   */
  private async insertFrameworkMetadata(frameworkId: string, data: any[]): Promise<DatabaseFramework> {
    const metadata = FRAMEWORK_METADATA[frameworkId as keyof typeof FRAMEWORK_METADATA];
    
    const framework: Omit<DatabaseFramework, 'created_at' | 'updated_at'> = {
      id: frameworkId,
      name: metadata?.name || this.getFrameworkName(frameworkId),
      version: this.getFrameworkVersion(frameworkId),
      description: this.getFrameworkDescription(frameworkId),
      total_controls: this.getTotalControlsCount(data, frameworkId),
      implementation_levels: metadata?.implementationLevels || null,
      categories: this.extractCategories(data, frameworkId)
    };
    
    const { data: insertedFramework, error } = await supabase
      .from('frameworks')
      .upsert(framework)
      .select()
      .single();
    
    if (error) {
      throw new Error(`Failed to insert framework metadata: ${error.message}`);
    }
    
    return insertedFramework;
  }
  
  /**
   * Insert framework controls into database
   */
  private async insertFrameworkControls(frameworkId: string, data: any[]): Promise<number> {
    const controls: Omit<DatabaseFrameworkControl, 'id' | 'created_at'>[] = [];
    
    for (const item of data) {
      // Handle frameworks with subcontrols (like CIS)
      if (item.subcontrols && item.subcontrols.length > 0) {
        for (const subcontrol of item.subcontrols) {
          controls.push(this.createControlRecord(frameworkId, item, subcontrol));
        }
      } else {
        // Handle frameworks without subcontrols (ISO, SOC2, etc.)
        controls.push(this.createControlRecord(frameworkId, item));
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
    
    return totalInserted;
  }
  
  /**
   * Create a database control record
   */
  private createControlRecord(
    frameworkId: string, 
    item: any, 
    subcontrol?: any
  ): Omit<DatabaseFrameworkControl, 'id' | 'created_at'> {
    const isSubcontrol = !!subcontrol;
    const controlData = subcontrol || item;
    
    const record: Omit<DatabaseFrameworkControl, 'id' | 'created_at'> = {
      framework_id: frameworkId,
      control_id: item.ref_code,
      control_name: item.name,
      subcontrol_id: isSubcontrol ? controlData.ref_code : null,
      subcontrol_name: isSubcontrol ? controlData.name : null,
      requirement: controlData.description || controlData.name,
      category: item.category || 'General',
      subcategory: item.subcategory || null,
      implementation_level: this.getImplementationLevel(controlData, frameworkId),
      priority: this.determinePriority(controlData, frameworkId),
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
    this.setFrameworkSpecificFields(record, item, controlData, frameworkId);
    
    return record;
  }
  
  /**
   * Set framework-specific fields
   */
  private setFrameworkSpecificFields(
    record: Omit<DatabaseFrameworkControl, 'id' | 'created_at'>,
    item: any,
    controlData: any,
    frameworkId: string
  ) {
    switch (frameworkId) {
      case 'iso27001':
        record.control_type = item.control_type;
        record.operational_capability = item.operational_capability;
        break;
        
      case 'hipaa_v2':
        // HIPAA doesn't have implementation_spec in JSON, derive from ref_code
        record.implementation_spec = this.deriveHIPAAImplementationSpec(item.ref_code);
        record.safeguard_type = this.deriveHIPAASafeguardType(item.category);
        break;
        
      case 'nist_800_53_v4':
        record.baseline_low = item.baseline_low || false;
        record.baseline_moderate = item.baseline_moderate || false;
        record.baseline_high = item.baseline_high || false;
        break;
        
      case 'soc2':
        record.trust_service_principle = item.trust_service_principle;
        break;
        
      case 'nist_csf_v2':
        record.function_category = item.function;
        break;
    }
  }
  
  /**
   * Get implementation level for control
   */
  private getImplementationLevel(controlData: any, frameworkId: string): string | null {
    if (frameworkId === 'cisv8' && controlData.implementation_group) {
      return `IG${controlData.implementation_group}`;
    }
    return null;
  }
  
  /**
   * Determine control priority
   */
  private determinePriority(controlData: any, frameworkId: string): string {
    if (frameworkId === 'cisv8' && controlData.implementation_group === 1) return 'High';
    if (frameworkId === 'hipaa_v2' && controlData.implementation_spec === 'Required') return 'High';
    if (frameworkId === 'nist_800_53_v4' && controlData.baseline_low) return 'High';
    return 'Medium';
  }
  
  /**
   * Extract unique categories from framework data
   */
  private extractCategories(data: any[], frameworkId: string): string[] {
    const categories = new Set<string>();
    
    data.forEach(item => {
      if (item.category) {
        categories.add(item.category);
      }
    });
    
    return Array.from(categories);
  }
  
  /**
   * Get total controls count (including subcontrols)
   */
  private getTotalControlsCount(data: any[], frameworkId: string): number {
    return data.reduce((total, item) => {
      if (item.subcontrols && item.subcontrols.length > 0) {
        return total + item.subcontrols.length;
      }
      return total + 1;
    }, 0);
  }
  
  /**
   * Get framework name
   */
  private getFrameworkName(frameworkId: string): string {
    const names: Record<string, string> = {
      cisv8: 'CIS Controls v8',
      iso27001: 'ISO 27001:2022',
      soc2: 'SOC 2 Type II',
      hipaa_v2: 'HIPAA Security Rule v2',
      nist_800_53_v4: 'NIST 800-53 v4',
      nist_csf_v2: 'NIST Cybersecurity Framework v2.0'
    };
    return names[frameworkId] || frameworkId;
  }
  
  /**
   * Get framework version
   */
  private getFrameworkVersion(frameworkId: string): string {
    const versions: Record<string, string> = {
      cisv8: '8.0',
      iso27001: '2022',
      soc2: 'Type II',
      hipaa_v2: 'v2',
      nist_800_53_v4: 'Revision 4',
      nist_csf_v2: '2.0'
    };
    return versions[frameworkId] || '1.0';
  }
  
  /**
   * Get framework description
   */
  private getFrameworkDescription(frameworkId: string): string {
    const descriptions: Record<string, string> = {
      cisv8: 'Essential cyber hygiene practices',
      iso27001: 'Information security management systems',
      soc2: 'Service organization controls',
      hipaa_v2: 'Protected Health Information safeguards',
      nist_800_53_v4: 'Security controls for federal information systems',
      nist_csf_v2: 'Cybersecurity risk management framework'
    };
    return descriptions[frameworkId] || 'Compliance framework';
  }
  
  /**
   * Derive HIPAA implementation specification from reference code
   * HIPAA has Required and Addressable implementation specifications
   */
  private deriveHIPAAImplementationSpec(refCode: string): string {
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

  /**
   * Derive HIPAA safeguard type from category
   */
  private deriveHIPAASafeguardType(category: string): string {
    if (!category) return 'administrative';
    
    const categoryLower = category.toLowerCase();
    if (categoryLower.includes('physical')) return 'physical';
    if (categoryLower.includes('technical')) return 'technical';
    return 'administrative';
  }

  /**
   * Create empty framework for error cases
   */
  private createEmptyFramework(frameworkId: string): DatabaseFramework {
    return {
      id: frameworkId,
      name: this.getFrameworkName(frameworkId),
      version: this.getFrameworkVersion(frameworkId),
      description: 'Framework not loaded',
      total_controls: 0,
      implementation_levels: null,
      categories: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
  }
  
  /**
   * Migrate existing CIS v8 project associations
   */
  public async migrateExistingProjects(): Promise<number> {
    // Get all existing projects (documents)
    const { data: projects, error: projectsError } = await supabase
      .from('documents')
      .select('id');
    
    if (projectsError) {
      throw new Error(`Failed to get projects: ${projectsError.message}`);
    }
    
    if (!projects || projects.length === 0) {
      return 0;
    }
    
    // Associate all projects with CIS v8 by default
    const projectFrameworks = projects.map(project => ({
      project_id: project.id,
      framework_id: 'cisv8',
      enabled: true
    }));
    
    const { error: insertError, count } = await supabase
      .from('project_frameworks')
      .upsert(projectFrameworks, { 
        onConflict: 'project_id,framework_id',
        ignoreDuplicates: true 
      });
    
    if (insertError) {
      throw new Error(`Failed to migrate project associations: ${insertError.message}`);
    }
    
    return count || 0;
  }
}

// CLI usage
if (require.main === module) {
  async function main() {
    console.log('🚀 Starting multi-framework data migration...');
    
    const loader = new FrameworkLoader();
    
    try {
      // Load all frameworks
      const results = await loader.loadAllFrameworks();
      
      // Report results
      console.log('\n📊 Migration Results:');
      results.forEach((result, frameworkId) => {
        if (result.errors.length > 0) {
          console.log(`❌ ${frameworkId}: ${result.errors.join(', ')}`);
        } else {
          console.log(`✅ ${frameworkId}: ${result.controlsLoaded} controls loaded`);
        }
      });
      
      // Migrate existing projects
      const projectsMigrated = await loader.migrateExistingProjects();
      console.log(`\n🔄 Migrated ${projectsMigrated} existing projects to CIS v8`);
      
      console.log('\n🎉 Multi-framework migration completed successfully!');
      
    } catch (error) {
      console.error('💥 Migration failed:', error);
      process.exit(1);
    }
  }
  
  main();
}