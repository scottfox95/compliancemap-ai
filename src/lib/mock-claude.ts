import { EvidenceClassificationResult } from './claude'

/**
 * Mock Claude responses for development testing
 * Saves API costs during debugging
 */
export function generateMockResponse(
  controlId: string,
  controlName: string,
  evidenceText: string,
  frameworkName?: string
): EvidenceClassificationResult {
  // Simulate realistic responses based on the test document
  const mockData: Record<string, EvidenceClassificationResult> = {
    '1.1': {
      status: 'Compliant',
      confidence_score: 95,
      gap_summary: 'ServiceNow CMDB and Lansweeper provide comprehensive asset inventory with 2,847 managed assets across 5 locations. Bi-annual reviews scheduled.',
      priority: 'Low'
    },
    '1.2': {
      status: 'Compliant', 
      confidence_score: 92,
      gap_summary: 'Weekly unauthorized asset detection via Lansweeper + Rapid7 InsightIDR. 72-hour remediation SLA with 100% compliance in Q4 2024.',
      priority: 'Low'
    },
    '2.1': {
      status: 'Compliant',
      confidence_score: 88,
      gap_summary: 'SCCM + Flexera FlexNet tracks 847 software titles with comprehensive metadata. Bi-annual review process established.',
      priority: 'Medium'
    },
    '3.6': {
      status: 'Compliant',
      confidence_score: 98,
      gap_summary: 'BitLocker and FileVault deployed on 100% of managed endpoints (1,654 devices). MBAM provides enterprise key recovery.',
      priority: 'Low'
    },
    '5.1': {
      status: 'Compliant',
      confidence_score: 90,
      gap_summary: 'Active Directory manages 2,103 user accounts with ServiceNow HR integration. Quarterly validation with 98.7% completion rate.',
      priority: 'Low'
    },
    '6.3': {
      status: 'Compliant',
      confidence_score: 96,
      gap_summary: 'Azure MFA + Conditional Access enforced on 100% external applications. Zero bypass exceptions implemented.',
      priority: 'Low'
    },
    '14.1': {
      status: 'Compliant',
      confidence_score: 94,
      gap_summary: 'KnowBe4 platform provides security awareness training with 100% completion rate. Quarterly content updates based on threat landscape.',
      priority: 'Low'
    }
  }

  // Return mock data if available for CIS controls, otherwise generate realistic partial/not implemented response
  if (controlId && mockData[controlId]) {
    return mockData[controlId]
  }

  // Generate realistic responses for unmocked controls
  const hasEvidence = evidenceText.length > 100
  const mentionsControl = evidenceText.toLowerCase().includes(controlId.toLowerCase())
  
  if (hasEvidence && mentionsControl) {
    return {
      status: 'Partially Compliant',
      confidence_score: Math.floor(Math.random() * 30) + 60, // 60-90
      gap_summary: `Some evidence found in documentation but implementation appears incomplete. Requires validation of ${controlName.toLowerCase()} controls.`,
      priority: 'Medium'
    }
  }

  const frameworkContext = frameworkName ? `${frameworkName} ` : '';
  return {
    status: 'Not Implemented',
    confidence_score: Math.floor(Math.random() * 40) + 20, // 20-60 confidence in not implemented
    gap_summary: `No evidence found for ${controlName.toLowerCase()}. Implementation required to meet ${frameworkContext}Control ${controlId} requirements.`,
    priority: 'High'
  }
}

/**
 * Check if we should use mock responses for testing
 */
export function shouldUseMockResponse(): boolean {
  return process.env.NODE_ENV === 'development' && process.env.USE_MOCK_CLAUDE === 'true'
}