// Phase 3 Multi-Framework Types
// Enhanced type definitions for multi-framework compliance platform

// Core Framework Types
export interface ComplianceFramework {
  id: string;              // 'cisv8', 'iso27001', 'soc2', etc.
  name: string;            // 'CIS Controls v8', 'ISO 27001:2022', etc.
  version: string;         // '8.0', '2022', 'Type II'
  description: string;
  totalControls: number;
  categories: FrameworkCategory[];
  implementationLevels?: string[];  // CIS has IG1-3, others may differ
}

export interface FrameworkCategory {
  id: string;
  name: string;
  controls: FrameworkControl[];
}

export interface FrameworkControl {
  id: string;              // 'cis1', 'a.5.1', 'CC1.1', etc.
  name: string;
  description: string;
  subcontrols: FrameworkSubcontrol[];
  category: string;
  priority?: 'High' | 'Medium' | 'Low';
  implementationLevel?: string;  // For CIS: 'IG1', 'IG2', 'IG3'
  
  // Framework-specific fields
  controlType?: string;           // ISO: 'preventive'/'detective', HIPAA: 'administrative'
  operationalCapability?: string; // ISO specific
  implementationSpec?: string;    // HIPAA: 'Required'/'Addressable'
  baselineLow?: boolean;         // NIST 800-53 baselines
  baselineModerate?: boolean;
  baselineHigh?: boolean;
  functionCategory?: string;      // NIST CSF: 'Govern', 'Identify', etc.
  trustServicePrinciple?: string; // SOC 2: 'Security', 'Availability', etc.
  safeguardType?: string;        // HIPAA: 'administrative', 'physical', 'technical'
}

export interface FrameworkSubcontrol {
  id: string;              // '1.1', '1.2' for CIS, null for others
  name: string;
  description: string;
  requirement: string;
  implementationLevel?: string;
  priority?: 'High' | 'Medium' | 'Low';
}

// Database Schema Types
export interface DatabaseFramework {
  id: string;
  name: string;
  version: string;
  description: string;
  total_controls: number;
  implementation_levels: string[] | null;
  categories: string[];
  created_at: string;
  updated_at: string;
}

export interface DatabaseFrameworkControl {
  id: string;
  framework_id: string;
  control_id: string;
  control_name: string;
  subcontrol_id: string | null;
  subcontrol_name: string | null;
  requirement: string;
  category: string;
  subcategory: string | null;
  implementation_level: string | null;
  priority: string;
  control_type: string | null;
  operational_capability: string | null;
  implementation_spec: string | null;
  baseline_low: boolean;
  baseline_moderate: boolean;
  baseline_high: boolean;
  function_category: string | null;
  trust_service_principle: string | null;
  safeguard_type: string | null;
  created_at: string;
}

export interface DatabaseProjectFramework {
  id: string;
  project_id: string;
  framework_id: string;
  enabled: boolean;
  created_at: string;
}

// Scoring Types
export interface ControlScore {
  controlId: string;
  frameworkId: string;
  subcontrolScores: SubcontrolScore[];
  overallScore: number;        // 0-100
  confidenceLevel: 'High' | 'Medium' | 'Low';
  evidenceCount: number;
  lastUpdated: Date;
}

export interface SubcontrolScore {
  subcontrolId: string;
  status: 'Compliant' | 'Partially Compliant' | 'Not Implemented' | 'Not Applicable';
  confidence: number;          // 0-100
  evidenceQuality: number;     // 0-100
  manualOverride?: boolean;
}

export interface FrameworkScore {
  frameworkId: string;
  projectId: string;
  overallScore: number;        // 0-100
  categoryScores: CategoryScore[];
  implementationGroupScores?: ImplementationGroupScore[]; // CIS only
  maturityLevel: 'Initial' | 'Developing' | 'Defined' | 'Managed' | 'Optimizing';
  benchmarkPercentile?: number; // Compared to similar organizations
  lastCalculated: Date;
}

export interface CategoryScore {
  categoryId: string;
  categoryName: string;
  score: number;
  controlCount: number;
  implementedCount: number;
  criticalGaps: string[];
}

// CIS-specific Implementation Group scoring
export interface ImplementationGroupScore {
  level: 'IG1' | 'IG2' | 'IG3';
  score: number;
  totalControls: number;
  implementedControls: number;
  requiredForNext: string[];   // Missing controls needed for next IG level
}

// Heat Map Visualization Types
export interface HeatMapData {
  frameworkId: string;
  categories: HeatMapCategory[];
}

export interface HeatMapCategory {
  categoryId: string;
  categoryName: string;
  controls: HeatMapControl[];
}

export interface HeatMapControl {
  controlId: string;
  controlName: string;
  score: number;              // 0-100
  status: 'compliant' | 'partial' | 'missing' | 'override';
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
  evidenceCount: number;
}

// Manual Override Types
export interface ManualOverride {
  mappingId: string;
  originalStatus: string;
  overrideStatus: string;
  originalConfidence: number;
  overrideConfidence: number;
  reason: string;
  justification: string;
  approvedBy: string;
  approvedAt: Date;
  evidenceAttachments?: string[];
}

export enum OverrideStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  NEEDS_REVIEW = 'needs_review'
}

// Enhanced Safeguard Mapping Types
export interface SafeguardMapping {
  id: string;
  document_id: string;
  safeguard_id: string;
  framework_id: string;
  control_ref: string;         // unified reference like 'cis1.1', 'a.5.1'
  status: string;
  confidence_score: number;
  evidence_text: string | null;
  evidence_locations: EvidenceLocation | null;
  reasoning: string | null;
  source_chunks: string[] | null;
  gap_summary: string | null;
  priority: string;
  manual_override: boolean;
  override_reason: string | null;
  override_by: string | null;
  override_at: string | null;
}

export interface EvidenceLocation {
  sources: EvidenceSource[];
  summary: string;
  quality_score: number;
}

export interface EvidenceSource {
  document: string;
  page?: number;
  section?: string;
  text_span: string;
  chunk_id: string;
  confidence: number;
  start_char?: number;
  end_char?: number;
  context?: string;
}

// Framework Loader Types
export interface FrameworkLoadResult {
  framework: ComplianceFramework;
  controlsLoaded: number;
  errors: string[];
}

// Framework Selection UI Types
export interface FrameworkSelectorProps {
  selectedFrameworks: string[];
  onFrameworkToggle: (frameworkId: string) => void;
  showDetails?: boolean;
}

export interface FrameworkInfo {
  id: string;
  name: string;
  description: string;
  totalControls: number;
  totalSafeguards: number;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  focus: string;
}

// Multi-Framework Analysis Types
export interface MultiFrameworkAnalysisRequest {
  projectId: string;
  frameworkIds: string[];
  documentIds: string[];
}

export interface MultiFrameworkAnalysisResult {
  projectId: string;
  frameworks: FrameworkAnalysisResult[];
  crossFrameworkInsights: string[];
  overallComplianceScore: number;
  recommendations: string[];
  processedAt: Date;
}

export interface FrameworkAnalysisResult {
  frameworkId: string;
  frameworkName: string;
  score: FrameworkScore;
  controlResults: ControlAnalysisResult[];
  heatMapData: HeatMapData;
}

export interface ControlAnalysisResult {
  controlId: string;
  controlName: string;
  status: string;
  confidence: number;
  evidenceSources: EvidenceSource[];
  gaps: string[];
  recommendations: string[];
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

export interface FrameworkApiResponse extends ApiResponse<DatabaseFramework[]> {}
export interface ControlsApiResponse extends ApiResponse<DatabaseFrameworkControl[]> {}
export interface ScoresApiResponse extends ApiResponse<FrameworkScore[]> {}
export interface HeatMapApiResponse extends ApiResponse<HeatMapData> {}
export interface OverridesApiResponse extends ApiResponse<ManualOverride[]> {}

// Framework-specific prompt templates
export interface FrameworkPromptTemplate {
  frameworkId: string;
  analysisPrompt: string;
  evidencePrompt: string;
  scoringPrompt: string;
  keyIndicators: string[];
}

// Constants
export const HEAT_MAP_COLORS = {
  compliant: '#10B981',      // Green (90-100%)
  partial: '#F59E0B',        // Yellow (50-89%)
  missing: '#EF4444',        // Red (0-49%)
  override: '#8B5CF6',       // Purple (manual override)
  notApplicable: '#6B7280'   // Gray
} as const;

export const FRAMEWORK_METADATA = {
  cisv8: {
    id: 'cisv8',
    name: 'CIS Controls v8',
    totalControls: 18,
    totalSubcontrols: 153,
    implementationLevels: ['IG1', 'IG2', 'IG3'],
    instructionsFile: 'docs/CISTv8_Instructions.md'
  },
  iso27001: {
    id: 'iso27001',
    name: 'ISO 27001:2022',
    totalControls: 93,
    categories: ['organizational control', 'people control', 'physical control', 'technological control'],
    instructionsFile: 'docs/ISO27001_Instructions.md'
  },
  soc2: {
    id: 'soc2',
    name: 'SOC 2 Type II',
    instructionsFile: 'docs/SOC2_Instructions.md'
  },
  hipaa_v2: {
    id: 'hipaa_v2',
    name: 'HIPAA Security Rule v2',
    instructionsFile: 'docs/HIPAA_v2_Instructions.md'
  },
  nist_800_53_v4: {
    id: 'nist_800_53_v4',
    name: 'NIST 800-53 v4',
    instructionsFile: 'docs/NIST_800_53_v4_Instructions.md'
  },
  nist_csf_v2: {
    id: 'nist_csf_v2',
    name: 'NIST Cybersecurity Framework v2.0',
    instructionsFile: 'docs/NIST_CSF_v2.0_Instructions.md'
  }
} as const;