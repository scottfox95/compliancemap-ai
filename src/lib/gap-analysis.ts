import { supabase } from './supabase';

export interface GapAnalysis {
  totalSafeguards: number;
  implementedCount: number;
  partiallyImplementedCount: number;
  notImplementedCount: number;
  notApplicableCount: number;
  coveragePercentage: number;
  priorityGaps: PriorityGap[];
  implementationGroupStatus: {
    ig1: ImplementationGroupStatus;
    ig2: ImplementationGroupStatus;
    ig3: ImplementationGroupStatus;
  };
  controlSummary: ControlSummary[];
  riskScore: number;
  recommendations: string[];
}

export interface ImplementationGroupStatus {
  total: number;
  implemented: number;
  partiallyImplemented: number;
  notImplemented: number;
  notApplicable: number;
  coveragePercentage: number;
}

export interface PriorityGap {
  safeguardId: string;
  safeguardName: string;
  controlId: string;
  controlName: string;
  implementationGroup: number;
  currentStatus: 'Not Implemented' | 'Partially Compliant';
  riskLevel: 'Critical' | 'High' | 'Medium' | 'Low';
  businessImpact: string;
  recommendations: string[];
}

export interface ControlSummary {
  controlId: string;
  controlName: string;
  implementationGroup: number;
  totalSafeguards: number;
  implementedSafeguards: number;
  partialSafeguards: number;
  missingRafeguards: number;
  coveragePercentage: number;
  avgConfidenceScore: number;
  riskLevel: 'Critical' | 'High' | 'Medium' | 'Low';
}

// Priority mapping for Implementation Groups
const IG_PRIORITY_WEIGHTS = {
  1: 3, // Foundational - highest priority
  2: 2, // Advanced 
  3: 1  // Specialized - lowest priority for most orgs
};

// Critical safeguards that should always be prioritized
const CRITICAL_SAFEGUARDS = [
  '1.1', '1.2', '2.1', '3.1', '4.1', '5.1', '5.4', '6.3', '6.4', '6.5',
  '7.1', '8.1', '10.1', '11.1', '12.1', '16.1', '17.1', '18.1'
];

export async function performGapAnalysis(documentId: string, selectedFrameworks?: string[]): Promise<GapAnalysis> {
  try {
    // Get project to determine selected frameworks
    const { data: document, error: docError } = await supabase
      .from('documents')
      .select('project_id')
      .eq('id', documentId)
      .single();

    if (docError) {
      throw new Error(`Failed to fetch document: ${docError.message}`);
    }

    // Get project frameworks if not provided
    let frameworkIds = selectedFrameworks;
    if (!frameworkIds) {
      const { data: projectFrameworks, error: pfError } = await supabase
        .from('project_frameworks')
        .select('framework_id')
        .eq('project_id', document.project_id);
      
      if (pfError) {
        throw new Error(`Failed to fetch project frameworks: ${pfError.message}`);
      }
      
      frameworkIds = projectFrameworks?.map(pf => pf.framework_id) || ['cisv8']; // Default to CIS if none selected
    }

    // Get all controls for selected frameworks
    const { data: allControls, error: controlsError } = await supabase
      .from('framework_controls')
      .select('*')
      .in('framework_id', frameworkIds)
      .order('framework_id, control_id');

    if (controlsError) {
      throw new Error(`Failed to fetch controls: ${controlsError.message}`);
    }

    // Get evidence mappings for this document and selected frameworks
    const { data: mappings, error: mappingsError } = await supabase
      .from('evidence_mappings')
      .select(`
        *,
        framework_controls (*)
      `)
      .eq('document_id', documentId)
      .in('framework_id', frameworkIds);

    if (mappingsError) {
      throw new Error(`Failed to fetch mappings: ${mappingsError.message}`);
    }

    // Create mapping lookup by control_id
    const mappingLookup = new Map();
    mappings?.forEach(mapping => {
      if (mapping.framework_controls) {
        const key = `${mapping.framework_id}:${mapping.control_id}`;
        mappingLookup.set(key, mapping);
      }
    });

    // Analyze coverage
    const analysis = analyzeCoverage(allControls || [], mappingLookup, frameworkIds);
    
    // Generate priority gaps
    const priorityGaps = identifyPriorityGaps(allControls || [], mappingLookup, frameworkIds);
    
    // Calculate Implementation Group status (CIS-specific, adapt for other frameworks)
    const igStatus = calculateImplementationGroupStatus(allControls || [], mappingLookup, frameworkIds);
    
    // Generate control summaries
    const controlSummary = generateControlSummaries(allControls || [], mappingLookup, frameworkIds);
    
    // Calculate risk score and recommendations
    const riskScore = calculateRiskScore(analysis, igStatus);
    const recommendations = generateRecommendations(analysis, priorityGaps, igStatus);

    return {
      ...analysis,
      priorityGaps,
      implementationGroupStatus: igStatus,
      controlSummary,
      riskScore,
      recommendations
    };

  } catch (error) {
    console.error('Error performing gap analysis:', error);
    throw error;
  }
}

function analyzeCoverage(allControls: any[], mappingLookup: Map<string, any>, frameworkIds: string[]) {
  let implemented = 0;
  let partiallyImplemented = 0;
  let notImplemented = 0;
  let notApplicable = 0;

  allControls.forEach(control => {
    const key = `${control.framework_id}:${control.control_id}`;
    const mapping = mappingLookup.get(key);
    
    if (!mapping) {
      notImplemented++;
    } else {
      switch (mapping.status) {
        case 'Compliant':
          implemented++;
          break;
        case 'Partially Compliant':
          partiallyImplemented++;
          break;
        case 'Not Implemented':
          notImplemented++;
          break;
        case 'Not Applicable':
          notApplicable++;
          break;
        default:
          notImplemented++;
      }
    }
  });

  const totalControls = allControls.length;
  const implementedTotal = implemented + (partiallyImplemented * 0.5); // Partial counts as 50%
  const coveragePercentage = Math.round((implementedTotal / totalControls) * 100);

  return {
    totalSafeguards: totalControls, // Keep same property name for compatibility
    implementedCount: implemented,
    partiallyImplementedCount: partiallyImplemented,
    notImplementedCount: notImplemented,
    notApplicableCount: notApplicable,
    coveragePercentage
  };
}

function identifyPriorityGaps(allControls: any[], mappingLookup: Map<string, any>, frameworkIds: string[]): PriorityGap[] {
  const gaps: PriorityGap[] = [];

  allControls.forEach(control => {
    const key = `${control.framework_id}:${control.control_id}`;
    const mapping = mappingLookup.get(key);
    
    // For CIS controls, use safeguard_id; for others use control_id
    const controlKey = control.framework_id === 'cisv8' ? control.safeguard_id || control.control_id : control.control_id;
    const isCritical = control.framework_id === 'cisv8' && CRITICAL_SAFEGUARDS.includes(controlKey);
    
    // Only include gaps (not implemented or partially implemented)
    if (!mapping || mapping.status === 'Not Implemented' || mapping.status === 'Partially Compliant') {
      const currentStatus = mapping?.status || 'Not Implemented';
      
      // Calculate risk level based on framework and priority
      let riskLevel: 'Critical' | 'High' | 'Medium' | 'Low' = 'Medium';
      
      if (control.framework_id === 'cisv8') {
        // CIS-specific risk calculation
        const ig = control.implementation_level || control.implementation_group || 2;
        if (isCritical && ig === 1) {
          riskLevel = 'Critical';
        } else if (isCritical || ig === 1) {
          riskLevel = 'High';
        } else if (ig === 2) {
          riskLevel = 'Medium';
        } else {
          riskLevel = 'Low';
        }
      } else {
        // Other frameworks: base on priority field or default
        const priority = control.priority || 'Medium';
        if (priority === 'Critical' || priority === 'High') {
          riskLevel = priority;
        } else if (priority === 'Required' || priority === 'Mandatory') {
          riskLevel = 'High';
        } else if (priority === 'Low' || priority === 'Addressable') {
          riskLevel = 'Low';
        } else {
          riskLevel = 'Medium';
        }
      }

      gaps.push({
        safeguardId: controlKey,
        safeguardName: control.control_name,
        controlId: control.control_id,
        controlName: control.control_name,
        implementationGroup: control.implementation_level || control.implementation_group || 1,
        currentStatus: currentStatus as 'Not Implemented' | 'Partially Compliant',
        riskLevel,
        businessImpact: generateBusinessImpact(control, riskLevel),
        recommendations: generateControlRecommendations(control, currentStatus)
      });
    }
  });

  // Sort by priority: Critical first, then by IG priority, then by confidence score
  return gaps.sort((a, b) => {
    // Risk level priority
    const riskPriority = { 'Critical': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
    if (riskPriority[a.riskLevel] !== riskPriority[b.riskLevel]) {
      return riskPriority[b.riskLevel] - riskPriority[a.riskLevel];
    }
    
    // Implementation Group priority
    if (a.implementationGroup !== b.implementationGroup) {
      return a.implementationGroup - b.implementationGroup;
    }
    
    return a.controlId.localeCompare(b.controlId);
  }).slice(0, 20); // Top 20 priority gaps
}

function calculateImplementationGroupStatus(allControls: any[], mappingLookup: Map<string, any>, frameworkIds: string[]) {
  const igData = { 1: [], 2: [], 3: [] } as any;
  
  // Group controls by implementation level (CIS IG1/2/3 or framework priority)
  allControls.forEach(control => {
    let ig = 1; // Default to IG1/High priority
    
    if (control.framework_id === 'cisv8') {
      ig = control.implementation_level || control.implementation_group || 1;
    } else {
      // For other frameworks, map priority to IG equivalent
      const priority = control.priority || 'Medium';
      if (priority === 'Critical' || priority === 'High' || priority === 'Required') {
        ig = 1;
      } else if (priority === 'Medium' || priority === 'Important') {
        ig = 2;
      } else {
        ig = 3;
      }
    }
    
    if (ig >= 1 && ig <= 3) {
      igData[ig].push(control);
    }
  });

  const result = {} as any;
  
  [1, 2, 3].forEach(ig => {
    const controls = igData[ig];
    let implemented = 0;
    let partiallyImplemented = 0;
    let notImplemented = 0;
    let notApplicable = 0;

    controls.forEach((control: any) => {
      const key = `${control.framework_id}:${control.control_id}`;
      const mapping = mappingLookup.get(key);
      
      if (!mapping) {
        notImplemented++;
      } else {
        switch (mapping.status) {
          case 'Compliant':
            implemented++;
            break;
          case 'Partially Compliant':
            partiallyImplemented++;
            break;
          case 'Not Implemented':
            notImplemented++;
            break;
          case 'Not Applicable':
            notApplicable++;
            break;
          default:
            notImplemented++;
        }
      }
    });

    const total = controls.length;
    const implementedTotal = implemented + (partiallyImplemented * 0.5);
    const coveragePercentage = total > 0 ? Math.round((implementedTotal / total) * 100) : 0;

    result[`ig${ig}`] = {
      total,
      implemented,
      partiallyImplemented,
      notImplemented,
      notApplicable,
      coveragePercentage
    };
  });

  return result;
}

function generateControlSummaries(allControls: any[], mappingLookup: Map<string, any>, frameworkIds: string[]): ControlSummary[] {
  const controlMap = new Map<string, any>();

  allControls.forEach(control => {
    const controlKey = `${control.framework_id}:${control.control_id}`;
    
    if (!controlMap.has(controlKey)) {
      controlMap.set(controlKey, {
        controlId: control.control_id,
        controlName: control.control_name,
        implementationGroup: control.implementation_level || control.implementation_group || 1,
        frameworkId: control.framework_id,
        controls: [],
        mappings: []
      });
    }
    
    const controlGroup = controlMap.get(controlKey);
    controlGroup.controls.push(control);
    
    const mapping = mappingLookup.get(controlKey);
    if (mapping) {
      controlGroup.mappings.push(mapping);
    }
  });

  const summaries: ControlSummary[] = [];
  
  controlMap.forEach(controlGroup => {
    const totalControls = controlGroup.controls.length;
    let implementedControls = 0;
    let partialControls = 0;
    let totalConfidence = 0;
    let confidenceCount = 0;

    controlGroup.mappings.forEach((mapping: any) => {
      if (mapping.status === 'Compliant') {
        implementedControls++;
      } else if (mapping.status === 'Partially Compliant') {
        partialControls++;
      }
      
      if (mapping.confidence_score) {
        totalConfidence += mapping.confidence_score;
        confidenceCount++;
      }
    });

    const missingControls = totalControls - implementedControls - partialControls;
    const implementedTotal = implementedControls + (partialControls * 0.5);
    const coveragePercentage = Math.round((implementedTotal / totalControls) * 100);
    const avgConfidenceScore = confidenceCount > 0 ? Math.round(totalConfidence / confidenceCount) : 0;

    // Determine risk level based on coverage and priority
    let riskLevel: 'Critical' | 'High' | 'Medium' | 'Low' = 'Medium';
    if (coveragePercentage < 25 && controlGroup.implementationGroup === 1) {
      riskLevel = 'Critical';
    } else if (coveragePercentage < 50 && controlGroup.implementationGroup <= 2) {
      riskLevel = 'High';
    } else if (coveragePercentage < 75) {
      riskLevel = 'Medium';
    } else {
      riskLevel = 'Low';
    }

    summaries.push({
      controlId: controlGroup.controlId,
      controlName: controlGroup.controlName,
      implementationGroup: controlGroup.implementationGroup,
      totalSafeguards: totalControls, // Keep original property names for compatibility
      implementedSafeguards: implementedControls,
      partialSafeguards: partialControls,
      missingRafeguards: missingControls,
      coveragePercentage,
      avgConfidenceScore,
      riskLevel
    });
  });

  return summaries.sort((a, b) => {
    // Sort by risk level first, then by IG, then by control ID
    const riskPriority = { 'Critical': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
    if (riskPriority[a.riskLevel] !== riskPriority[b.riskLevel]) {
      return riskPriority[b.riskLevel] - riskPriority[a.riskLevel];
    }
    
    if (a.implementationGroup !== b.implementationGroup) {
      return a.implementationGroup - b.implementationGroup;
    }
    
    return a.controlId.localeCompare(b.controlId);
  });
}

function calculateRiskScore(analysis: any, igStatus: any): number {
  // Risk score from 0-100 (higher = more risk)
  const ig1Weight = 0.6; // IG1 most important
  const ig2Weight = 0.3;
  const ig3Weight = 0.1;

  const ig1Risk = (100 - igStatus.ig1.coveragePercentage) * ig1Weight;
  const ig2Risk = (100 - igStatus.ig2.coveragePercentage) * ig2Weight;
  const ig3Risk = (100 - igStatus.ig3.coveragePercentage) * ig3Weight;

  return Math.round(ig1Risk + ig2Risk + ig3Risk);
}

function generateRecommendations(analysis: any, priorityGaps: PriorityGap[], igStatus: any): string[] {
  const recommendations: string[] = [];

  // Overall coverage recommendations
  if (analysis.coveragePercentage < 50) {
    recommendations.push("🚨 Critical: Overall compliance is below 50%. Focus immediately on Implementation Group 1 controls.");
  } else if (analysis.coveragePercentage < 75) {
    recommendations.push("⚠️ Moderate Risk: Compliance coverage needs improvement. Prioritize remaining IG1 and high-impact IG2 controls.");
  }

  // IG-specific recommendations
  if (igStatus.ig1.coveragePercentage < 80) {
    recommendations.push(`🎯 Priority: Implementation Group 1 coverage is ${igStatus.ig1.coveragePercentage}%. These foundational controls are essential.`);
  }

  if (igStatus.ig2.coveragePercentage < 60) {
    recommendations.push(`📈 Growth: Implementation Group 2 coverage is ${igStatus.ig2.coveragePercentage}%. Consider advancing to these intermediate controls.`);
  }

  // Top gap recommendations
  const criticalGaps = priorityGaps.filter(gap => gap.riskLevel === 'Critical').slice(0, 3);
  if (criticalGaps.length > 0) {
    recommendations.push(`🔴 Critical Gaps: Immediately address ${criticalGaps.map(g => g.safeguardId).join(', ')}`);
  }

  // Partial implementation recommendations
  if (analysis.partiallyImplementedCount > 5) {
    recommendations.push(`🔧 Quick Wins: ${analysis.partiallyImplementedCount} controls are partially implemented. Complete these for fast coverage gains.`);
  }

  return recommendations;
}

function generateBusinessImpact(control: any, riskLevel: string): string {
  // CIS-specific impact mappings
  const cisImpactMap: { [key: string]: string } = {
    '1.1': 'Unknown assets create security blind spots and compliance violations',
    '1.2': 'Unauthorized devices can be attack vectors and data exfiltration points',
    '2.1': 'Unlicensed software creates legal liability and security vulnerabilities',
    '3.1': 'Unmanaged data leads to breaches and regulatory non-compliance',
    '4.1': 'Insecure configurations are the #1 cause of successful cyberattacks',
    '5.1': 'Poor account management enables insider threats and unauthorized access',
    '6.3': 'Missing MFA allows credential-based attacks and account takeovers',
    '10.1': 'Malware infections cause downtime, data loss, and regulatory fines',
    '11.1': 'No backup strategy means business-ending data loss from ransomware',
    '17.1': 'Poor incident response extends breach impact and increases costs'
  };
  
  if (control.framework_id === 'cisv8') {
    const controlKey = control.safeguard_id || control.control_id;
    return cisImpactMap[controlKey] || `${riskLevel} risk to security posture and compliance standing`;
  }
  
  // Generic impact based on control category and risk level
  let impactDescription = `${riskLevel} risk to security posture and compliance standing`;
  
  if (control.control_name) {
    const name = control.control_name.toLowerCase();
    if (name.includes('access') || name.includes('identity')) {
      impactDescription = 'Poor access controls enable unauthorized access and data breaches';
    } else if (name.includes('data') || name.includes('information')) {
      impactDescription = 'Inadequate data protection increases breach risk and regulatory exposure';
    } else if (name.includes('incident') || name.includes('response')) {
      impactDescription = 'Poor incident response extends breach impact and increases recovery costs';
    } else if (name.includes('risk') || name.includes('assess')) {
      impactDescription = 'Incomplete risk assessment leads to unmitigated threats and vulnerabilities';
    }
  }
  
  return impactDescription;
}

function generateControlRecommendations(control: any, currentStatus: string): string[] {
  const recommendations: string[] = [];
  
  if (currentStatus === 'Not Implemented') {
    recommendations.push(`Implement ${control.control_name}`);
    if (control.framework_id === 'cisv8') {
      recommendations.push(`Review CIS Control ${control.control_id} implementation guide`);
    } else {
      recommendations.push(`Review ${control.framework_id.toUpperCase()} control ${control.control_id} implementation guidance`);
    }
  } else {
    recommendations.push(`Complete partial implementation of ${control.control_name}`);
    recommendations.push('Review existing evidence and identify missing components');
  }

  // Add framework-specific priority recommendations
  const ig = control.implementation_level || control.implementation_group || 1;
  if (control.framework_id === 'cisv8') {
    if (ig === 1) {
      recommendations.push('This is a foundational CIS control - prioritize for immediate implementation');
    } else if (ig === 2) {
      recommendations.push('Consider implementing after IG1 controls are complete');
    } else {
      recommendations.push('Advanced CIS control - implement based on organizational risk profile');
    }
  } else {
    const priority = control.priority || 'Medium';
    if (priority === 'Critical' || priority === 'High' || priority === 'Required') {
      recommendations.push('This is a high-priority control - prioritize for immediate implementation');
    } else if (priority === 'Medium' || priority === 'Important') {
      recommendations.push('Consider implementing after critical controls are complete');
    } else {
      recommendations.push('Lower priority control - implement based on organizational risk profile');
    }
  }

  return recommendations;
}