/**
 * Intelligent Evidence Extractor
 * 
 * This module extracts MEANINGFUL compliance evidence, filtering out noise like:
 * - Document metadata
 * - Section headers  
 * - URL/reference information
 * - Formatting artifacts
 * 
 * Focus: Extract substantive implementation details, policies, procedures, and controls
 */

export interface QualityEvidenceSource {
  document: string
  section: string
  evidence_type: 'implementation' | 'policy' | 'procedure' | 'tool' | 'process' | 'measurement'
  text_span: string
  context: string
  confidence: number
  substantive_content: boolean
  page?: number
  chunk_id?: string
}

export interface EvidenceQualityMetrics {
  substance_score: number // How substantive vs metadata/noise
  implementation_depth: number // How detailed the implementation description
  actionable_content: number // Contains specific actions/requirements  
  tool_mentions: number // References to specific tools/systems
  policy_content: number // Contains policy/procedure details
}

export class IntelligentEvidenceExtractor {
  
  // Patterns that indicate LOW-QUALITY evidence (metadata, noise)
  private readonly NOISE_PATTERNS = [
    /^(Asset\s*\(s?\)\s*impacted|URL|Link|Reference|See|Page \d+):/i,
    /^https?:\/\//,
    /^[A-Z\s]+:$/,  // All caps headers like "EXECUTIVE SUMMARY:"
    /^\d+\.\s*$/,   // Just numbers like "1. "
    /^(Figure|Table|Chart|Diagram)\s+\d+/i,
    /^(Source|From|By|Date|Time|Version):/i,
    /^\w+\.\w+$/, // File extensions
    /^[A-Z]{2,}\d+/, // IDs like "REF123", "DOC456"
  ];

  // Patterns that indicate HIGH-QUALITY evidence (implementation details)
  private readonly IMPLEMENTATION_PATTERNS = [
    /\b(implemented|configured|deployed|established|maintained|monitored|reviewed|tested|validated)\b/i,
    /\b(policy|procedure|process|workflow|system|tool|platform|solution|control)\s+\w+/i,
    /\b(requires?|ensures?|provides?|includes?|supports?|enables?|prevents?|detects?)\b/i,
    /\b(daily|weekly|monthly|quarterly|annually|continuously|automatically|manually)\b/i,
    /\b(responsible for|assigned to|managed by|overseen by|performed by)\b/i,
    /\b(documented|recorded|logged|tracked|measured|reported|audited)\b/i,
  ];

  // Tool/technology patterns that suggest real implementation
  private readonly TOOL_PATTERNS = [
    /\b(Active Directory|LDAP|SAML|OAuth|SSO)\b/i,
    /\b(Splunk|LogRhythm|ArcSight|QRadar|SIEM)\b/i,
    /\b(Nessus|Rapid7|Qualys|OpenVAS|vulnerability scanner)\b/i,
    /\b(ServiceNow|Remedy|Jira|ticketing system)\b/i,
    /\b(BitLocker|FileVault|encryption|TLS|SSL)\b/i,
    /\b(WSUS|SCCM|patch management|update)\b/i,
    /\b(KnowBe4|security awareness|training platform)\b/i,
    /\b(firewall|IDS|IPS|network segmentation)\b/i,
  ];

  /**
   * Extract high-quality evidence sources from document chunks
   */
  public extractQualityEvidence(
    chunks: Array<{ id: string; chunk_text: string; section_title?: string; page_number?: number }>,
    controlRequirement: string,
    controlKeywords: string[],
    documentName: string
  ): QualityEvidenceSource[] {
    const qualityEvidence: QualityEvidenceSource[] = [];

    for (const chunk of chunks) {
      const sentences = this.segmentIntoSentences(chunk.chunk_text);
      
      for (const sentence of sentences) {
        if (this.isSubstantiveEvidence(sentence)) {
          const relevanceScore = this.calculateRelevanceScore(sentence, controlRequirement, controlKeywords);
          
          if (relevanceScore > 0.3) { // Only include relevant evidence
            const qualityMetrics = this.assessEvidenceQuality(sentence);
            
            if (qualityMetrics.substance_score > 0.4) { // Filter out low-quality content
              const evidenceSource: QualityEvidenceSource = {
                document: documentName,
                section: chunk.section_title || `Section ${chunks.indexOf(chunk) + 1}`,
                evidence_type: this.classifyEvidenceType(sentence),
                text_span: this.cleanAndTruncate(sentence, 300),
                context: this.extractContext(chunk.chunk_text, sentence),
                confidence: Math.round(relevanceScore * qualityMetrics.substance_score * 100),
                substantive_content: true,
                page: chunk.page_number,
                chunk_id: chunk.id
              };

              qualityEvidence.push(evidenceSource);
            }
          }
        }
      }
    }

    // Sort by confidence and return top evidence
    return qualityEvidence
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 8); // Limit to top 8 pieces of evidence
  }

  /**
   * Segment text into meaningful sentences, handling edge cases
   */
  private segmentIntoSentences(text: string): string[] {
    // Split on sentence endings but preserve meaningful content
    return text
      .split(/(?<=[.!?])\s+(?=[A-Z])/g)
      .filter(sentence => {
        const trimmed = sentence.trim();
        return trimmed.length > 20 && // Minimum length for substance
               !this.isNoise(trimmed);   // Filter obvious noise
      })
      .map(s => s.trim());
  }

  /**
   * Check if text is substantive evidence vs noise/metadata
   */
  private isSubstantiveEvidence(text: string): boolean {
    // Quick noise check
    if (this.isNoise(text)) {
      return false;
    }

    // Must contain implementation indicators
    const hasImplementation = this.IMPLEMENTATION_PATTERNS.some(pattern => 
      pattern.test(text)
    );

    // Or contain specific tools/technologies
    const hasTools = this.TOOL_PATTERNS.some(pattern => 
      pattern.test(text)
    );

    // Minimum length for substantive content
    const hasMinimumLength = text.trim().length > 50;

    return hasMinimumLength && (hasImplementation || hasTools);
  }

  /**
   * Check if text is noise/metadata
   */
  private isNoise(text: string): boolean {
    return this.NOISE_PATTERNS.some(pattern => pattern.test(text.trim()));
  }

  /**
   * Calculate relevance score to control requirement
   */
  private calculateRelevanceScore(
    text: string, 
    requirement: string, 
    keywords: string[]
  ): number {
    let score = 0;
    const lowerText = text.toLowerCase();
    const lowerRequirement = requirement.toLowerCase();

    // Keyword matches
    for (const keyword of keywords) {
      if (lowerText.includes(keyword.toLowerCase())) {
        score += 0.2;
      }
    }

    // Requirement term matches
    const requirementWords = lowerRequirement.split(/\s+/).filter(w => w.length > 3);
    for (const word of requirementWords) {
      if (lowerText.includes(word)) {
        score += 0.15;
      }
    }

    // Implementation depth bonus
    const implementationWords = ['implemented', 'configured', 'established', 'maintained', 'monitored'];
    for (const word of implementationWords) {
      if (lowerText.includes(word)) {
        score += 0.1;
      }
    }

    return Math.min(score, 1.0);
  }

  /**
   * Assess the quality of evidence text
   */
  private assessEvidenceQuality(text: string): EvidenceQualityMetrics {
    const lowerText = text.toLowerCase();
    
    let substance_score = 0.5; // Base score
    let implementation_depth = 0;
    let actionable_content = 0;
    let tool_mentions = 0;
    let policy_content = 0;

    // Implementation depth
    if (this.IMPLEMENTATION_PATTERNS.some(p => p.test(text))) {
      implementation_depth = 0.8;
      substance_score += 0.2;
    }

    // Tool mentions
    if (this.TOOL_PATTERNS.some(p => p.test(text))) {
      tool_mentions = 1.0;
      substance_score += 0.3;
    }

    // Policy/procedure content
    if (/\b(policy|procedure|standard|requirement|guideline|mandate|must|shall|will)\b/i.test(text)) {
      policy_content = 0.9;
      substance_score += 0.2;
    }

    // Actionable content (contains specific actions)
    if (/\b(perform|execute|conduct|review|audit|test|validate|verify|ensure|maintain|monitor|report)\b/i.test(text)) {
      actionable_content = 0.8;
      substance_score += 0.1;
    }

    // Penalty for short or repetitive content
    if (text.length < 100) {
      substance_score *= 0.8;
    }

    return {
      substance_score: Math.min(substance_score, 1.0),
      implementation_depth,
      actionable_content,
      tool_mentions,
      policy_content
    };
  }

  /**
   * Classify the type of evidence
   */
  private classifyEvidenceType(text: string): QualityEvidenceSource['evidence_type'] {
    const lowerText = text.toLowerCase();

    if (/\b(policy|standard|guideline|requirement|mandate)\b/i.test(text)) {
      return 'policy';
    }
    
    if (/\b(procedure|process|workflow|step|instruction)\b/i.test(text)) {
      return 'procedure';
    }
    
    if (this.TOOL_PATTERNS.some(p => p.test(text))) {
      return 'tool';
    }
    
    if (/\b(implemented|configured|deployed|installed|setup)\b/i.test(text)) {
      return 'implementation';
    }
    
    if (/\b(measured|monitored|tracked|reported|audited|reviewed)\b/i.test(text)) {
      return 'measurement';
    }
    
    return 'process';
  }

  /**
   * Extract meaningful context around evidence
   */
  private extractContext(fullText: string, evidenceText: string): string {
    const evidenceIndex = fullText.indexOf(evidenceText);
    if (evidenceIndex === -1) {
      return fullText.substring(0, 400);
    }

    // Get surrounding context
    const contextStart = Math.max(0, evidenceIndex - 200);
    const contextEnd = Math.min(fullText.length, evidenceIndex + evidenceText.length + 200);
    
    return fullText.substring(contextStart, contextEnd);
  }

  /**
   * Clean and truncate text for display
   */
  private cleanAndTruncate(text: string, maxLength: number): string {
    // Remove extra whitespace and formatting
    const cleaned = text.replace(/\s+/g, ' ').trim();
    
    if (cleaned.length <= maxLength) {
      return cleaned;
    }
    
    // Truncate at word boundary
    const truncated = cleaned.substring(0, maxLength);
    const lastSpace = truncated.lastIndexOf(' ');
    
    return lastSpace > maxLength * 0.8 
      ? truncated.substring(0, lastSpace) + '...'
      : truncated + '...';
  }
}