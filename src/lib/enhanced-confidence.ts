export interface ConfidenceFactors {
  textSpecificity: number;    // How specific/detailed the evidence is (0-1)
  keywordMatches: number;     // Direct keyword/phrase matches (0-1)
  contextRelevance: number;   // Surrounding context quality (0-1)
  evidenceLength: number;     // Amount of supporting text (0-1)
  multipleReferences: number; // Evidence from multiple sections (0-1)
  technicalDetail: number;    // Level of technical implementation detail (0-1)
  policyAlignment: number;    // Alignment with policy/procedure language (0-1)
}

export interface EnhancedConfidenceResult {
  score: number;
  factors: ConfidenceFactors;
  reasoning: string;
  evidenceQuality: 'High' | 'Medium' | 'Low';
  partialEvidence: boolean;
}

export class EnhancedConfidenceCalculator {
  
  /**
   * Calculate enhanced confidence score based on multiple factors
   */
  public calculateConfidence(
    evidenceText: string,
    safeguardId: string,
    keywords: string[] = [],
    chunkCount: number = 1
  ): EnhancedConfidenceResult {
    
    const factors: ConfidenceFactors = {
      textSpecificity: this.calculateTextSpecificity(evidenceText),
      keywordMatches: this.calculateKeywordMatches(evidenceText, keywords),
      contextRelevance: this.calculateContextRelevance(evidenceText, safeguardId),
      evidenceLength: this.calculateEvidenceLength(evidenceText),
      multipleReferences: this.calculateMultipleReferences(chunkCount),
      technicalDetail: this.calculateTechnicalDetail(evidenceText),
      policyAlignment: this.calculatePolicyAlignment(evidenceText)
    };

    const score = this.computeWeightedScore(factors);
    const evidenceQuality = this.determineEvidenceQuality(score, factors);
    const partialEvidence = this.detectPartialEvidence(evidenceText, factors);
    const reasoning = this.generateReasoning(factors, score);

    return {
      score: Math.round(score),
      factors,
      reasoning,
      evidenceQuality,
      partialEvidence
    };
  }

  /**
   * Calculate text specificity - how detailed and specific the evidence is
   */
  private calculateTextSpecificity(text: string): number {
    let score = 0;
    
    // Technical implementation details
    const technicalTerms = [
      'configure', 'implement', 'deploy', 'install', 'setup',
      'policy', 'procedure', 'process', 'workflow', 'system',
      'tool', 'software', 'platform', 'service', 'application'
    ];
    
    const technicalCount = technicalTerms.filter(term => 
      text.toLowerCase().includes(term)
    ).length;
    score += Math.min(technicalCount / 5, 0.4);

    // Specific metrics or measurements
    const metricPattern = /\b\d+(\.\d+)?%|\b\d+\s+(hours?|days?|minutes?|users?|systems?|devices?)\b/gi;
    const metricMatches = text.match(metricPattern) || [];
    score += Math.min(metricMatches.length / 3, 0.3);

    // Implementation status indicators
    const statusIndicators = [
      'completed', 'implemented', 'deployed', 'configured', 'enabled',
      'active', 'operational', 'in place', 'established', 'enforced'
    ];
    const statusCount = statusIndicators.filter(indicator =>
      text.toLowerCase().includes(indicator)
    ).length;
    score += Math.min(statusCount / 3, 0.3);

    return Math.min(score, 1.0);
  }

  /**
   * Calculate keyword matches score
   */
  private calculateKeywordMatches(text: string, keywords: string[]): number {
    if (keywords.length === 0) return 0;
    
    const lowerText = text.toLowerCase();
    const matches = keywords.filter(keyword =>
      lowerText.includes(keyword.toLowerCase())
    ).length;
    
    return Math.min(matches / keywords.length, 1.0);
  }

  /**
   * Calculate context relevance based on safeguard type
   */
  private calculateContextRelevance(text: string, safeguardId: string): number {
    const contextMappings = this.getContextMappings();
    const relevantTerms = contextMappings[safeguardId] || [];
    
    if (relevantTerms.length === 0) return 0.5; // Default for unknown controls
    
    const lowerText = text.toLowerCase();
    const matches = relevantTerms.filter(term =>
      lowerText.includes(term.toLowerCase())
    ).length;
    
    return Math.min(matches / relevantTerms.length, 1.0);
  }

  /**
   * Calculate evidence length score
   */
  private calculateEvidenceLength(text: string): number {
    const length = text.trim().length;
    
    if (length < 100) return 0.1; // Very short
    if (length < 300) return 0.3; // Short but some detail
    if (length < 800) return 0.6; // Good detail
    if (length < 2000) return 0.8; // Comprehensive
    return 1.0; // Very comprehensive
  }

  /**
   * Calculate multiple references score
   */
  private calculateMultipleReferences(chunkCount: number): number {
    if (chunkCount <= 1) return 0.2;
    if (chunkCount === 2) return 0.5;
    if (chunkCount === 3) return 0.8;
    return 1.0; // 4+ references
  }

  /**
   * Calculate technical detail score
   */
  private calculateTechnicalDetail(text: string): number {
    let score = 0;
    
    // Product/tool names (capitalized terms)
    const productPattern = /\b[A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)*\b/g;
    const products = text.match(productPattern) || [];
    score += Math.min(products.length / 5, 0.4);

    // Configuration details
    const configTerms = [
      'setting', 'parameter', 'configuration', 'option', 'value',
      'enable', 'disable', 'activate', 'deactivate', 'schedule'
    ];
    const configCount = configTerms.filter(term =>
      text.toLowerCase().includes(term)
    ).length;
    score += Math.min(configCount / 5, 0.3);

    // Technical protocols/standards
    const techProtocols = [
      'HTTPS', 'TLS', 'SSL', 'SSH', 'LDAP', 'SAML', 'OAuth',
      'API', 'REST', 'SOAP', 'JSON', 'XML', 'SQL'
    ];
    const protoCount = techProtocols.filter(proto =>
      text.toUpperCase().includes(proto)
    ).length;
    score += Math.min(protoCount / 3, 0.3);

    return Math.min(score, 1.0);
  }

  /**
   * Calculate policy alignment score
   */
  private calculatePolicyAlignment(text: string): number {
    let score = 0;
    
    // Policy language indicators
    const policyTerms = [
      'must', 'shall', 'required', 'mandatory', 'enforce',
      'policy', 'procedure', 'standard', 'guideline', 'compliance'
    ];
    const policyCount = policyTerms.filter(term =>
      text.toLowerCase().includes(term)
    ).length;
    score += Math.min(policyCount / 5, 0.5);

    // Governance terms
    const govTerms = [
      'approve', 'authorized', 'review', 'audit', 'monitor',
      'document', 'record', 'report', 'escalate'
    ];
    const govCount = govTerms.filter(term =>
      text.toLowerCase().includes(term)
    ).length;
    score += Math.min(govCount / 4, 0.3);

    // Risk management terms
    const riskTerms = [
      'risk', 'threat', 'vulnerability', 'incident', 'breach',
      'security', 'protect', 'safeguard', 'mitigate'
    ];
    const riskCount = riskTerms.filter(term =>
      text.toLowerCase().includes(term)
    ).length;
    score += Math.min(riskCount / 3, 0.2);

    return Math.min(score, 1.0);
  }

  /**
   * Compute weighted confidence score
   */
  private computeWeightedScore(factors: ConfidenceFactors): number {
    const weights = {
      textSpecificity: 0.25,
      keywordMatches: 0.20,
      contextRelevance: 0.20,
      evidenceLength: 0.10,
      multipleReferences: 0.10,
      technicalDetail: 0.10,
      policyAlignment: 0.05
    };

    const weightedSum = 
      factors.textSpecificity * weights.textSpecificity +
      factors.keywordMatches * weights.keywordMatches +
      factors.contextRelevance * weights.contextRelevance +
      factors.evidenceLength * weights.evidenceLength +
      factors.multipleReferences * weights.multipleReferences +
      factors.technicalDetail * weights.technicalDetail +
      factors.policyAlignment * weights.policyAlignment;

    return Math.min(weightedSum * 100, 100);
  }

  /**
   * Determine evidence quality level
   */
  private determineEvidenceQuality(score: number, factors: ConfidenceFactors): 'High' | 'Medium' | 'Low' {
    if (score >= 80 && factors.textSpecificity > 0.7) return 'High';
    if (score >= 60 && factors.textSpecificity > 0.4) return 'Medium';
    return 'Low';
  }

  /**
   * Detect partial evidence implementation
   */
  private detectPartialEvidence(text: string, factors: ConfidenceFactors): boolean {
    const partialIndicators = [
      'partial', 'some', 'limited', 'basic', 'minimal',
      'in progress', 'planned', 'future', 'pending', 'incomplete'
    ];
    
    const hasPartialLanguage = partialIndicators.some(indicator =>
      text.toLowerCase().includes(indicator)
    );

    const hasLowSpecificity = factors.textSpecificity < 0.4;
    const hasLowTechnicalDetail = factors.technicalDetail < 0.3;

    return hasPartialLanguage || (hasLowSpecificity && hasLowTechnicalDetail);
  }

  /**
   * Generate human-readable reasoning
   */
  private generateReasoning(factors: ConfidenceFactors, score: number): string {
    const reasons: string[] = [];

    if (factors.textSpecificity > 0.7) {
      reasons.push("high implementation detail");
    } else if (factors.textSpecificity < 0.3) {
      reasons.push("limited implementation detail");
    }

    if (factors.keywordMatches > 0.7) {
      reasons.push("strong keyword alignment");
    } else if (factors.keywordMatches < 0.3) {
      reasons.push("weak keyword alignment");
    }

    if (factors.technicalDetail > 0.6) {
      reasons.push("specific technical evidence");
    }

    if (factors.multipleReferences > 0.5) {
      reasons.push("multiple supporting references");
    }

    if (factors.policyAlignment > 0.6) {
      reasons.push("clear policy alignment");
    }

    if (reasons.length === 0) {
      return score >= 50 ? "Moderate evidence found" : "Limited evidence available";
    }

    return reasons.join(", ");
  }

  /**
   * Get context mappings for different safeguard types
   */
  private getContextMappings(): { [key: string]: string[] } {
    return {
      // Asset Management (1.x)
      "1.1": ["inventory", "asset", "device", "hardware", "system", "computer", "server", "workstation"],
      "1.2": ["unauthorized", "rogue", "unknown", "unmanaged", "quarantine", "isolation"],
      "1.3": ["network", "discovery", "scan", "enumerate", "detect", "identify"],
      "1.4": ["DHCP", "reservation", "static", "IP", "address", "assignment"],
      "1.5": ["asset", "tag", "label", "identifier", "classification", "ownership"],

      // Software Management (2.x)
      "2.1": ["software", "application", "program", "installed", "inventory", "catalog"],
      "2.2": ["allowlist", "whitelist", "approved", "authorized", "permitted"],
      "2.3": ["unauthorized", "unapproved", "blacklist", "blocked", "prohibited"],
      "2.4": ["update", "patch", "version", "upgrade", "maintenance"],
      "2.5": ["application", "control", "execution", "restriction", "policy"],

      // Data Protection (3.x)
      "3.1": ["data", "information", "classification", "sensitive", "confidential", "public"],
      "3.2": ["data", "flow", "mapping", "inventory", "location", "storage"],
      "3.3": ["access", "permission", "authorization", "rights", "privilege"],
      "3.4": ["retention", "lifecycle", "disposal", "archival", "destruction"],
      "3.5": ["disposal", "destruction", "sanitization", "wiping", "degaussing"],
      "3.6": ["encryption", "cipher", "cryptographic", "secure", "protected"],

      // Access Control (5.x, 6.x)
      "5.1": ["account", "user", "identity", "management", "provisioning"],
      "5.2": ["password", "passphrase", "credential", "authentication", "policy"],
      "5.3": ["default", "account", "disable", "remove", "inactive"],
      "5.4": ["privileged", "admin", "administrator", "elevated", "superuser"],
      "6.1": ["access", "control", "permission", "authorization", "rights"],
      "6.2": ["deprovisioning", "disable", "remove", "terminate", "offboarding"],
      "6.3": ["multifactor", "MFA", "two-factor", "2FA", "authentication"],
      "6.4": ["privileged", "admin", "MFA", "multifactor", "authentication"],
      "6.5": ["privileged", "access", "management", "PAM", "elevation"],

      // Vulnerability Management (7.x)
      "7.1": ["vulnerability", "assessment", "scanning", "testing", "evaluation"],
      "7.2": ["vulnerability", "remediation", "mitigation", "patching", "fix"],
      "7.3": ["patch", "update", "security", "fix", "hotfix", "management"],
      "7.4": ["automated", "patch", "deployment", "installation", "update"],
      "7.5": ["vulnerability", "scanner", "tool", "assessment", "security"],
      "7.6": ["vulnerability", "remediation", "tracking", "management", "workflow"],

      // Audit Logging (8.x)
      "8.1": ["audit", "log", "logging", "event", "record", "activity"],
      "8.2": ["audit", "log", "collection", "centralized", "aggregation"],
      "8.3": ["log", "retention", "storage", "archival", "preservation"],
      "8.5": ["log", "review", "analysis", "monitoring", "alerting"],

      // Email/Web Protection (9.x)
      "9.1": ["email", "security", "gateway", "filtering", "protection"],
      "9.2": ["DNS", "filtering", "blocking", "resolution", "security"],
      "9.3": ["email", "DMARC", "SPF", "DKIM", "authentication"],

      // Malware Defense (10.x)
      "10.1": ["antivirus", "antimalware", "endpoint", "protection", "detection"],
      "10.2": ["signature", "definition", "update", "pattern", "malware"],
      "10.5": ["application", "allowlist", "execution", "control", "restriction"],

      // Network Infrastructure (12.x)
      "12.1": ["network", "infrastructure", "secure", "configuration", "hardening"],
      "12.2": ["firewall", "filtering", "rules", "access", "control"],
      "12.4": ["network", "segmentation", "isolation", "VLAN", "subnet"],
      "12.8": ["wireless", "WiFi", "802.11", "security", "WPA"],

      // Network Monitoring (13.x)
      "13.1": ["network", "monitoring", "traffic", "analysis", "SIEM"],
      "13.2": ["intrusion", "detection", "IDS", "prevention", "IPS"],
      "13.3": ["network", "monitoring", "deployment", "coverage", "sensor"],

      // Security Awareness (14.x)
      "14.1": ["security", "awareness", "training", "education", "program"],
      "14.2": ["phishing", "simulation", "testing", "social", "engineering"],
      "14.3": ["security", "training", "role-based", "specific", "tailored"],

      // Service Provider Management (15.x)
      "15.1": ["service", "provider", "vendor", "supplier", "third-party"],
      "15.2": ["service", "provider", "assessment", "evaluation", "security"],

      // Application Software Security (16.x)
      "16.1": ["application", "inventory", "software", "web", "database"],
      "16.2": ["secure", "development", "coding", "SDLC", "security"],
      "16.3": ["application", "security", "testing", "scanning", "assessment"],

      // Incident Response (17.x)
      "17.1": ["incident", "response", "plan", "procedure", "capability"],
      "17.2": ["incident", "response", "training", "exercise", "drill"],
      "17.3": ["incident", "data", "collection", "forensics", "evidence"],

      // Penetration Testing (18.x)
      "18.1": ["penetration", "testing", "pentest", "security", "assessment"],
      "18.2": ["penetration", "test", "remediation", "findings", "vulnerabilities"]
    };
  }
}