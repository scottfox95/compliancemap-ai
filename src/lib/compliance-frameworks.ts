// Import comprehensive types from types.ts
import {
  ComplianceFramework,
  FrameworkCategory,
  FrameworkControl,
  FrameworkSubcontrol,
  DatabaseFramework,
  DatabaseFrameworkControl,
  FrameworkScore,
  ControlScore,
  HeatMapData,
  ManualOverride,
  SafeguardMapping,
  FrameworkLoadResult,
  FRAMEWORK_METADATA,
  FrameworkPromptTemplate
} from './types';

export interface CrossFrameworkMapping {
  sourceFramework: string;
  sourceControl: string;
  targetFramework: string;
  targetControl: string;
  mappingStrength: number; // 0-1, how closely related
  notes?: string;
}

export class ComplianceFrameworkEngine {
  private frameworks: Map<string, ComplianceFramework> = new Map();
  private crossMappings: CrossFrameworkMapping[] = [];
  private promptTemplates: Map<string, FrameworkPromptTemplate> = new Map();

  constructor() {
    this.initializeFrameworkPrompts();
    this.initializeCrossMappings();
  }

  /**
   * Initialize framework-specific prompt templates
   */
  private initializeFrameworkPrompts() {
    // Initialize framework-specific Claude prompt templates
    const FRAMEWORK_PROMPTS: Record<string, FrameworkPromptTemplate> = {
      cisv8: {
        frameworkId: 'cisv8',
        analysisPrompt: `You are analyzing evidence for CIS v8 safeguard {safeguardId}.
Focus on: Implementation, Documentation, Monitoring, and Review evidence.
Consider Implementation Group level: {implementationGroup}
Key indicators: {keyIndicators}`,
        evidencePrompt: `For safeguard {safeguardId} – {safeguardName}, supply documents or screenshots proving: {requirement}.`,
        scoringPrompt: `Given the evidence excerpts below, decide if the org fully, partially, or does not meet safeguard {safeguardId}. Explain in ≤75 words.`,
        keyIndicators: ['implemented', 'documented', 'monitored', 'reviewed', 'evidence']
      },
      iso27001: {
        frameworkId: 'iso27001',
        analysisPrompt: `You are analyzing evidence for ISO 27001:2022 control {controlId}.
Focus on: Risk-based approach, PDCA methodology, documented procedures.
Consider: Management commitment, resource allocation, competence requirements.
Key indicators: {keyIndicators}`,
        evidencePrompt: `For control {controlId} – {controlName}, supply documents or screenshots proving: {requirement}.`,
        scoringPrompt: `Given the evidence excerpts below, decide if the org fully, partially, or does not meet ISO 27001 control {controlId}. Use ISMS principles and explain in ≤75 words.`,
        keyIndicators: ['risk assessment', 'PDCA', 'documented procedures', 'management commitment', 'competence']
      },
      soc2: {
        frameworkId: 'soc2',
        analysisPrompt: `You are analyzing evidence for SOC 2 {trustPrinciple} criterion {criterionId}.
Focus on: Design effectiveness, Operating effectiveness, Evidence of monitoring.
Consider: Service delivery impact, third-party relationships, change management.
Key indicators: {keyIndicators}`,
        evidencePrompt: `For control {controlId} – {controlName}, supply evidence of design and operating effectiveness proving: {requirement}.`,
        scoringPrompt: `Given the evidence below, assess if SOC 2 control {controlId} is designed effectively and operating effectively. Consider both design adequacy and operational consistency over the examination period. Explain in ≤75 words.`,
        keyIndicators: ['design effectiveness', 'operating effectiveness', 'monitoring', 'service delivery']
      },
      hipaa_v2: {
        frameworkId: 'hipaa_v2',
        analysisPrompt: `You are analyzing evidence for HIPAA safeguard {controlId}.
Focus on: PHI protection, implementation specifications, risk assessment.
Consider: Required vs Addressable specifications, administrative/physical/technical safeguards.
Key indicators: {keyIndicators}`,
        evidencePrompt: `For safeguard {controlId} – {controlName}, supply documentation proving PHI protection measures: {requirement}.`,
        scoringPrompt: `Given the evidence below, assess if HIPAA safeguard {controlId} adequately protects PHI confidentiality, integrity, and availability. Consider required vs addressable specifications. Explain in ≤75 words.`,
        keyIndicators: ['PHI protection', 'implementation specification', 'risk assessment', 'safeguards']
      },
      nist_800_53_v4: {
        frameworkId: 'nist_800_53_v4',
        analysisPrompt: `You are analyzing evidence for NIST 800-53 control {controlId}.
Focus on: RMF lifecycle, baseline requirements, control implementation.
Consider: Security categorization, assessment procedures, continuous monitoring.
Key indicators: {keyIndicators}`,
        evidencePrompt: `For control {controlId} – {controlName}, supply implementation evidence proving: {requirement}. Include assessment evidence per SP 800-53A.`,
        scoringPrompt: `Given the evidence below, assess NIST 800-53 control {controlId} implementation status per RMF guidance. Consider control objectives and assessment procedures. Explain in ≤75 words.`,
        keyIndicators: ['implementation', 'assessment', 'authorization', 'monitoring', 'RMF']
      },
      nist_csf_v2: {
        frameworkId: 'nist_csf_v2',
        analysisPrompt: `You are analyzing evidence for NIST CSF subcategory {controlId}.
Focus on: Core function outcomes, implementation tier maturity, cybersecurity risk management.
Consider: Current state vs target state, organizational capabilities.
Key indicators: {keyIndicators}`,
        evidencePrompt: `For subcategory {controlId} – {controlName}, supply evidence demonstrating: {requirement}. Include current state assessment and target state definition.`,
        scoringPrompt: `Given the evidence below, assess achievement of NIST CSF subcategory {controlId}. Consider implementation tier maturity and cybersecurity outcome. Explain in ≤75 words.`,
        keyIndicators: ['outcomes', 'implementation tier', 'risk management', 'capabilities']
      }
    };

    // Store prompt templates
    Object.values(FRAMEWORK_PROMPTS).forEach(template => {
      this.promptTemplates.set(template.frameworkId, template);
    });
  }

  /**
   * Initialize cross-framework mappings
   */
  private initializeCrossMappings() {
    this.crossMappings = [
      // Asset Management mappings
      { sourceFramework: 'cis-v8', sourceControl: '1.1', targetFramework: 'nist-csf', targetControl: 'ID.AM-1', mappingStrength: 0.95 },
      { sourceFramework: 'cis-v8', sourceControl: '1.1', targetFramework: 'iso-27001', targetControl: 'A.8.1', mappingStrength: 0.90 },
      
      // Software Management mappings  
      { sourceFramework: 'cis-v8', sourceControl: '2.1', targetFramework: 'nist-csf', targetControl: 'ID.AM-2', mappingStrength: 0.95 },
      
      // Access Control mappings
      { sourceFramework: 'cis-v8', sourceControl: '5.1', targetFramework: 'nist-csf', targetControl: 'PR.AC-1', mappingStrength: 0.85 },
      { sourceFramework: 'cis-v8', sourceControl: '6.1', targetFramework: 'soc2', targetControl: 'CC6.1', mappingStrength: 0.80 },
      
      // Training mappings
      { sourceFramework: 'cis-v8', sourceControl: '14.1', targetFramework: 'iso-27001', targetControl: 'A.5.1', mappingStrength: 0.70, notes: 'Partial mapping - policies support training but are broader' }
    ];
  }

  /**
   * Load framework data from JSON files and database
   */
  public async loadFrameworkFromFile(frameworkId: string, filePath: string): Promise<FrameworkLoadResult> {
    try {
      const fs = await import('fs/promises');
      const path = await import('path');
      
      const fullPath = path.resolve(filePath);
      const fileContent = await fs.readFile(fullPath, 'utf-8');
      const frameworkData = JSON.parse(fileContent);
      
      const framework = this.parseFrameworkData(frameworkId, frameworkData);
      this.frameworks.set(frameworkId, framework);
      
      return {
        framework,
        controlsLoaded: this.countTotalControls(framework),
        errors: []
      };
    } catch (error) {
      return {
        framework: this.createEmptyFramework(frameworkId),
        controlsLoaded: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error']
      };
    }
  }

  /**
   * Parse framework data into unified structure
   */
  private parseFrameworkData(frameworkId: string, data: any[]): ComplianceFramework {
    const metadata = FRAMEWORK_METADATA[frameworkId as keyof typeof FRAMEWORK_METADATA];
    
    const framework: ComplianceFramework = {
      id: frameworkId,
      name: metadata?.name || frameworkId,
      version: this.getFrameworkVersion(frameworkId),
      description: this.getFrameworkDescription(frameworkId),
      totalControls: data.length,
      categories: this.groupControlsByCategory(data, frameworkId),
      implementationLevels: metadata?.implementationLevels || undefined
    };
    
    return framework;
  }

  /**
   * Group controls by their categories
   */
  private groupControlsByCategory(data: any[], frameworkId: string): FrameworkCategory[] {
    const categoryMap = new Map<string, any[]>();
    
    data.forEach(item => {
      const category = item.category || 'General';
      if (!categoryMap.has(category)) {
        categoryMap.set(category, []);
      }
      categoryMap.get(category)!.push(item);
    });
    
    return Array.from(categoryMap.entries()).map(([categoryName, items]) => ({
      id: categoryName.toLowerCase().replace(/\s+/g, '_'),
      name: categoryName,
      controls: items.map(item => this.parseControl(item, frameworkId))
    }));
  }

  /**
   * Parse individual control data
   */
  private parseControl(item: any, frameworkId: string): FrameworkControl {
    const control: FrameworkControl = {
      id: item.ref_code,
      name: item.name,
      description: item.description,
      subcontrols: this.parseSubcontrols(item.subcontrols || [], frameworkId),
      category: item.category,
      priority: this.determinePriority(item, frameworkId),
      implementationLevel: this.getImplementationLevel(item, frameworkId)
    };
    
    // Add framework-specific fields
    if (frameworkId === 'iso27001') {
      control.controlType = item.control_type;
      control.operationalCapability = item.operational_capability;
    } else if (frameworkId === 'hipaa_v2') {
      control.implementationSpec = item.implementation_spec;
      control.safeguardType = item.safeguard_type;
    } else if (frameworkId === 'nist_800_53_v4') {
      control.baselineLow = item.baseline_low;
      control.baselineModerate = item.baseline_moderate;
      control.baselineHigh = item.baseline_high;
    } else if (frameworkId === 'soc2') {
      control.trustServicePrinciple = item.trust_service_principle;
    } else if (frameworkId === 'nist_csf_v2') {
      control.functionCategory = item.function;
    }
    
    return control;
  }

  /**
   * Parse subcontrols (mainly for CIS)
   */
  private parseSubcontrols(subcontrols: any[], frameworkId: string): FrameworkSubcontrol[] {
    return subcontrols.map(sub => ({
      id: sub.ref_code,
      name: sub.name,
      description: sub.description,
      requirement: sub.description, // Use description as requirement
      implementationLevel: frameworkId === 'cisv8' ? `IG${sub.implementation_group}` : undefined,
      priority: this.determinePriority(sub, frameworkId)
    }));
  }

  /**
   * Get all supported frameworks
   */
  public getSupportedFrameworks(): ComplianceFramework[] {
    return Array.from(this.frameworks.values());
  }

  /**
   * Get framework prompt template
   */
  public getPromptTemplate(frameworkId: string): FrameworkPromptTemplate | undefined {
    return this.promptTemplates.get(frameworkId);
  }

  /**
   * Calculate control score using enhanced algorithm
   */
  public calculateControlScore(subcontrolScores: SubcontrolScore[]): number {
    const applicableControls = subcontrolScores.filter(s => s.status !== 'Not Applicable');
    
    if (applicableControls.length === 0) return 0;
    
    const weightedSum = applicableControls.reduce((sum, score) => {
      let statusWeight = 0;
      switch (score.status) {
        case 'Compliant': statusWeight = 100; break;
        case 'Partially Compliant': statusWeight = 50; break;
        case 'Not Implemented': statusWeight = 0; break;
      }
      
      // Weight by confidence and evidence quality
      const confidenceWeight = score.confidence / 100;
      const qualityWeight = score.evidenceQuality / 100;
      const overallWeight = (confidenceWeight + qualityWeight) / 2;
      
      return sum + (statusWeight * overallWeight);
    }, 0);
    
    return Math.round(weightedSum / applicableControls.length);
  }

  // Helper methods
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

  private determinePriority(item: any, frameworkId: string): 'High' | 'Medium' | 'Low' {
    if (frameworkId === 'cisv8' && item.implementation_group === 1) return 'High';
    if (frameworkId === 'hipaa_v2' && item.implementation_spec === 'Required') return 'High';
    if (frameworkId === 'nist_800_53_v4' && item.baseline_low) return 'High';
    return 'Medium';
  }

  private getImplementationLevel(item: any, frameworkId: string): string | undefined {
    if (frameworkId === 'cisv8') {
      return item.implementation_group ? `IG${item.implementation_group}` : undefined;
    }
    return undefined;
  }

  private countTotalControls(framework: ComplianceFramework): number {
    return framework.categories.reduce((total, category) => 
      total + category.controls.reduce((catTotal, control) => 
        catTotal + Math.max(1, control.subcontrols.length), 0), 0);
  }

  private createEmptyFramework(frameworkId: string): ComplianceFramework {
    return {
      id: frameworkId,
      name: frameworkId,
      version: '1.0',
      description: 'Framework not loaded',
      totalControls: 0,
      categories: []
    };
  }

  /**
   * Get a specific framework by ID
   */
  public getFramework(frameworkId: string): ComplianceFramework | undefined {
    return this.frameworks.get(frameworkId);
  }

  /**
   * Find cross-framework mappings for a control
   */
  public findCrossMappings(frameworkId: string, controlId: string): CrossFrameworkMapping[] {
    return this.crossMappings.filter(mapping => 
      (mapping.sourceFramework === frameworkId && mapping.sourceControl === controlId) ||
      (mapping.targetFramework === frameworkId && mapping.targetControl === controlId)
    );
  }

  /**
   * Generate compliance gap analysis across multiple frameworks
   */
  public generateGapAnalysis(
    evidenceResults: Map<string, unknown>, // Results from evidence analysis
    targetFrameworks: string[]
  ): FrameworkGapAnalysis {
    const analysis: FrameworkGapAnalysis = {
      frameworks: [],
      crossFrameworkInsights: [],
      overallScore: 0,
      recommendations: []
    };

    let totalScore = 0;
    let totalControls = 0;

    for (const frameworkId of targetFrameworks) {
      const framework = this.frameworks.get(frameworkId);
      if (!framework) continue;

      const frameworkAnalysis: FrameworkAnalysis = {
        frameworkId,
        frameworkName: framework.name,
        totalControls: 0,
        implementedControls: 0,
        partiallyImplementedControls: 0,
        notImplementedControls: 0,
        compliancePercentage: 0,
        categoryBreakdown: []
      };

      // Analyze each category
      for (const category of framework.categories) {
        const categoryAnalysis = {
          categoryId: category.id,
          categoryName: category.name,
          controls: category.controls.length,
          implemented: 0,
          partiallyImplemented: 0,
          notImplemented: 0
        };

        for (const control of category.controls) {
          frameworkAnalysis.totalControls++;
          totalControls++;

          // Check if we have evidence for this control (either direct or via cross-mapping)
          const directEvidence = evidenceResults.get(control.id);
          const mappedEvidence = this.findMappedEvidence(evidenceResults, frameworkId, control.id);
          
          const evidence = directEvidence || mappedEvidence;
          
          if (evidence && typeof evidence === 'object' && 'status' in evidence) {
            switch ((evidence as { status: string }).status) {
              case 'Compliant':
                categoryAnalysis.implemented++;
                frameworkAnalysis.implementedControls++;
                totalScore += 100;
                break;
              case 'Partially Compliant':
                categoryAnalysis.partiallyImplemented++;
                frameworkAnalysis.partiallyImplementedControls++;
                totalScore += 50;
                break;
              default:
                categoryAnalysis.notImplemented++;
                frameworkAnalysis.notImplementedControls++;
                break;
            }
          } else {
            categoryAnalysis.notImplemented++;
            frameworkAnalysis.notImplementedControls++;
          }
        }

        frameworkAnalysis.categoryBreakdown.push(categoryAnalysis);
      }

      // Calculate compliance percentage
      if (frameworkAnalysis.totalControls > 0) {
        frameworkAnalysis.compliancePercentage = 
          ((frameworkAnalysis.implementedControls + frameworkAnalysis.partiallyImplementedControls * 0.5) / 
           frameworkAnalysis.totalControls) * 100;
      }

      analysis.frameworks.push(frameworkAnalysis);
    }

    // Calculate overall score
    analysis.overallScore = totalControls > 0 ? (totalScore / (totalControls * 100)) * 100 : 0;

    // Generate recommendations
    analysis.recommendations = this.generateRecommendations(analysis.frameworks);

    return analysis;
  }

  /**
   * Find evidence for a control via cross-framework mappings
   */
  private findMappedEvidence(evidenceResults: Map<string, unknown>, frameworkId: string, controlId: string): unknown {
    const mappings = this.findCrossMappings(frameworkId, controlId);
    
    for (const mapping of mappings) {
      const sourceControl = mapping.sourceFramework === frameworkId ? 
        mapping.targetControl : mapping.sourceControl;
      
      const evidence = evidenceResults.get(sourceControl);
      if (evidence && mapping.mappingStrength > 0.7 && typeof evidence === 'object' && 'gap_summary' in evidence) {
        return {
          ...evidence,
          gap_summary: `${(evidence as { gap_summary: string }).gap_summary} (Mapped from ${mapping.sourceFramework}:${mapping.sourceControl})`
        };
      }
    }
    
    return null;
  }

  /**
   * Generate actionable recommendations based on gap analysis
   */
  private generateRecommendations(frameworks: FrameworkAnalysis[]): string[] {
    const recommendations: string[] = [];

    for (const framework of frameworks) {
      if (framework.compliancePercentage < 50) {
        recommendations.push(`${framework.frameworkName}: Focus on foundational controls - compliance is below 50%`);
      } else if (framework.compliancePercentage < 80) {
        recommendations.push(`${framework.frameworkName}: Address partially implemented controls to reach 80%+ compliance`);
      }

      // Category-specific recommendations
      for (const category of framework.categoryBreakdown) {
        const categoryCompliance = ((category.implemented + category.partiallyImplemented * 0.5) / category.controls) * 100;
        if (categoryCompliance < 30) {
          recommendations.push(`Priority: Implement ${category.categoryName} controls in ${framework.frameworkName}`);
        }
      }
    }

    return recommendations;
  }
}

export interface FrameworkGapAnalysis {
  frameworks: FrameworkAnalysis[];
  crossFrameworkInsights: string[];
  overallScore: number;
  recommendations: string[];
}

export interface FrameworkAnalysis {
  frameworkId: string;
  frameworkName: string;
  totalControls: number;
  implementedControls: number;
  partiallyImplementedControls: number;
  notImplementedControls: number;
  compliancePercentage: number;
  categoryBreakdown: CategoryAnalysis[];
}

export interface CategoryAnalysis {
  categoryId: string;
  categoryName: string;
  controls: number;
  implemented: number;
  partiallyImplemented: number;
  notImplemented: number;
}