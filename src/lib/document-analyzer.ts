export interface DocumentChunk {
  content: string;
  startIndex: number;
  endIndex: number;
  section?: string;
  keywords: string[];
  controlRelevance: string[];
}

export interface SemanticMapping {
  keyword: string;
  cisControls: string[];
  confidence: number;
}

// Comprehensive semantic mapping for CIS controls
const SEMANTIC_MAPPINGS: SemanticMapping[] = [
  // Asset Management (CIS 1.x)
  { keyword: "asset inventory", cisControls: ["1.1", "1.2"], confidence: 0.95 },
  { keyword: "CMDB", cisControls: ["1.1"], confidence: 0.9 },
  { keyword: "ServiceNow", cisControls: ["1.1", "5.1", "6.1"], confidence: 0.85 },
  { keyword: "Lansweeper", cisControls: ["1.1", "1.3"], confidence: 0.9 },
  { keyword: "network discovery", cisControls: ["1.3", "1.4", "1.5"], confidence: 0.85 },
  { keyword: "unauthorized devices", cisControls: ["1.2"], confidence: 0.9 },
  { keyword: "device quarantine", cisControls: ["1.2"], confidence: 0.85 },

  // Software Management (CIS 2.x)
  { keyword: "software inventory", cisControls: ["2.1"], confidence: 0.95 },
  { keyword: "SCCM", cisControls: ["2.1", "2.4", "7.3"], confidence: 0.9 },
  { keyword: "FlexNet", cisControls: ["2.1"], confidence: 0.85 },
  { keyword: "unauthorized software", cisControls: ["2.3"], confidence: 0.9 },
  { keyword: "application allowlisting", cisControls: ["2.5"], confidence: 0.95 },
  { keyword: "AppLocker", cisControls: ["2.5"], confidence: 0.9 },

  // Data Protection (CIS 3.x)
  { keyword: "data classification", cisControls: ["3.1", "3.7"], confidence: 0.9 },
  { keyword: "data inventory", cisControls: ["3.2"], confidence: 0.95 },
  { keyword: "access control lists", cisControls: ["3.3", "6.1"], confidence: 0.85 },
  { keyword: "data retention", cisControls: ["3.4"], confidence: 0.9 },
  { keyword: "data disposal", cisControls: ["3.5"], confidence: 0.9 },
  { keyword: "BitLocker", cisControls: ["3.6"], confidence: 0.95 },
  { keyword: "FileVault", cisControls: ["3.6"], confidence: 0.95 },
  { keyword: "encryption", cisControls: ["3.6", "3.9", "3.10", "3.11"], confidence: 0.85 },

  // Access Control (CIS 5.x, 6.x)
  { keyword: "MFA", cisControls: ["6.3", "6.4", "6.5"], confidence: 0.95 },
  { keyword: "multi-factor", cisControls: ["6.3", "6.4", "6.5"], confidence: 0.95 },
  { keyword: "password policy", cisControls: ["5.2"], confidence: 0.9 },
  { keyword: "Active Directory", cisControls: ["5.1", "5.6", "6.7"], confidence: 0.85 },
  { keyword: "privileged access", cisControls: ["5.4", "6.5"], confidence: 0.9 },
  { keyword: "account provisioning", cisControls: ["6.1"], confidence: 0.85 },
  { keyword: "account deprovisioning", cisControls: ["6.2"], confidence: 0.85 },

  // Patch Management (CIS 7.x)
  { keyword: "patch management", cisControls: ["7.3", "7.4"], confidence: 0.95 },
  { keyword: "WSUS", cisControls: ["7.3"], confidence: 0.9 },
  { keyword: "vulnerability scanning", cisControls: ["7.1", "7.5", "7.6"], confidence: 0.9 },
  { keyword: "Nessus", cisControls: ["7.5", "7.6"], confidence: 0.85 },
  { keyword: "Rapid7", cisControls: ["7.1", "7.5", "7.6"], confidence: 0.85 },

  // Logging (CIS 8.x)
  { keyword: "audit logs", cisControls: ["8.1", "8.2"], confidence: 0.95 },
  { keyword: "SIEM", cisControls: ["8.1", "8.9", "13.1"], confidence: 0.9 },
  { keyword: "Splunk", cisControls: ["8.1", "8.2", "8.9"], confidence: 0.85 },
  { keyword: "log retention", cisControls: ["8.3", "8.10"], confidence: 0.9 },

  // Training (CIS 14.x)
  { keyword: "security awareness", cisControls: ["14.1"], confidence: 0.95 },
  { keyword: "phishing simulation", cisControls: ["14.2"], confidence: 0.9 },
  { keyword: "KnowBe4", cisControls: ["14.1", "14.2"], confidence: 0.85 },
  { keyword: "security training", cisControls: ["14.1", "14.3", "14.4"], confidence: 0.85 },

  // Incident Response (CIS 17.x)
  { keyword: "incident response", cisControls: ["17.1", "17.3", "17.4"], confidence: 0.95 },
  { keyword: "incident reporting", cisControls: ["17.3"], confidence: 0.9 },
  { keyword: "CISO", cisControls: ["17.1"], confidence: 0.85 },

  // Malware Protection (CIS 10.x)
  { keyword: "antivirus", cisControls: ["10.1"], confidence: 0.9 },
  { keyword: "anti-malware", cisControls: ["10.1"], confidence: 0.95 },
  { keyword: "Microsoft Defender", cisControls: ["10.1", "10.2"], confidence: 0.85 },
  { keyword: "signature updates", cisControls: ["10.2"], confidence: 0.9 },

  // Network Security (CIS 12.x, 13.x)
  { keyword: "firewall", cisControls: ["4.4", "4.5", "12.2"], confidence: 0.9 },
  { keyword: "network monitoring", cisControls: ["13.1", "13.6"], confidence: 0.85 },
  { keyword: "intrusion detection", cisControls: ["13.2", "13.3"], confidence: 0.9 },
  { keyword: "DNS filtering", cisControls: ["9.2"], confidence: 0.95 }
];

export class DocumentAnalyzer {
  private semanticMappings: SemanticMapping[];
  
  constructor() {
    this.semanticMappings = SEMANTIC_MAPPINGS;
  }

  /**
   * Intelligent document chunking that preserves context
   */
  public chunkDocument(content: string, maxChunkSize: number = 4000): DocumentChunk[] {
    const chunks: DocumentChunk[] = [];
    const sections = this.extractSections(content);
    
    for (const section of sections) {
      if (section.content.length <= maxChunkSize) {
        // Section is small enough, create a single chunk
        chunks.push({
          content: section.content,
          startIndex: section.startIndex,
          endIndex: section.endIndex,
          section: section.title,
          keywords: this.extractKeywords(section.content),
          controlRelevance: this.identifyRelevantControls(section.content)
        });
      } else {
        // Split large section into smaller chunks while preserving context
        const subChunks = this.intelligentSplit(section.content, maxChunkSize);
        for (let i = 0; i < subChunks.length; i++) {
          chunks.push({
            content: subChunks[i],
            startIndex: section.startIndex + i * maxChunkSize,
            endIndex: Math.min(section.startIndex + (i + 1) * maxChunkSize, section.endIndex),
            section: `${section.title} (Part ${i + 1})`,
            keywords: this.extractKeywords(subChunks[i]),
            controlRelevance: this.identifyRelevantControls(subChunks[i])
          });
        }
      }
    }

    return chunks;
  }

  /**
   * Extract sections from document (handles both structured and unstructured docs)
   */
  private extractSections(content: string): Array<{title: string; content: string; startIndex: number; endIndex: number}> {
    const sections: Array<{title: string; content: string; startIndex: number; endIndex: number}> = [];
    
    // Try to find markdown headers first
    const headerRegex = /^#{1,6}\s+(.+)$/gm;
    const matches = [...content.matchAll(headerRegex)];
    
    if (matches.length > 0) {
      // Document has structured sections
      for (let i = 0; i < matches.length; i++) {
        const currentMatch = matches[i];
        const nextMatch = matches[i + 1];
        
        const startIndex = currentMatch.index || 0;
        const endIndex = nextMatch ? nextMatch.index || content.length : content.length;
        
        sections.push({
          title: currentMatch[1],
          content: content.slice(startIndex, endIndex),
          startIndex,
          endIndex
        });
      }
    } else {
      // Unstructured document - create logical sections based on content patterns
      const paragraphs = content.split(/\n\s*\n/);
      let currentIndex = 0;
      let currentSection = '';
      let sectionTitle = 'Document Section';
      let sectionStart = 0;
      
      for (const paragraph of paragraphs) {
        if (paragraph.trim().length === 0) continue;
        
        // Look for section indicators (control numbers, keywords, etc.)
        const sectionIndicators = /^(Control|Section|Chapter|\d+\.\d+|\w+:)/i;
        if (sectionIndicators.test(paragraph.trim()) && currentSection.length > 500) {
          // Start new section
          sections.push({
            title: sectionTitle,
            content: currentSection,
            startIndex: sectionStart,
            endIndex: currentIndex
          });
          
          currentSection = paragraph + '\n\n';
          sectionTitle = paragraph.split('\n')[0].substring(0, 50);
          sectionStart = currentIndex;
        } else {
          currentSection += paragraph + '\n\n';
        }
        
        currentIndex += paragraph.length + 2;
      }
      
      // Add final section
      if (currentSection.trim().length > 0) {
        sections.push({
          title: sectionTitle,
          content: currentSection,
          startIndex: sectionStart,
          endIndex: currentIndex
        });
      }
    }
    
    return sections.length > 0 ? sections : [{
      title: 'Full Document',
      content: content,
      startIndex: 0,
      endIndex: content.length
    }];
  }

  /**
   * Intelligent splitting that preserves sentence boundaries
   */
  private intelligentSplit(content: string, maxSize: number): string[] {
    const chunks: string[] = [];
    const sentences = content.split(/(?<=[.!?])\s+/);
    
    let currentChunk = '';
    
    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > maxSize && currentChunk.length > 0) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence + ' ';
      } else {
        currentChunk += sentence + ' ';
      }
    }
    
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks;
  }

  /**
   * Extract relevant keywords from content
   */
  private extractKeywords(content: string): string[] {
    const keywords: string[] = [];
    const lowercaseContent = content.toLowerCase();
    
    for (const mapping of this.semanticMappings) {
      if (lowercaseContent.includes(mapping.keyword.toLowerCase())) {
        keywords.push(mapping.keyword);
      }
    }
    
    // Add additional keyword extraction logic for custom terms
    const customKeywords = this.extractCustomKeywords(content);
    keywords.push(...customKeywords);
    
    return [...new Set(keywords)]; // Remove duplicates
  }

  /**
   * Extract custom keywords using patterns
   */
  private extractCustomKeywords(content: string): string[] {
    const keywords: string[] = [];
    
    // Tool/product names (capitalized words)
    const toolRegex = /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g;
    const tools = content.match(toolRegex) || [];
    
    // Policy/procedure names
    const policyRegex = /\b(?:policy|procedure|standard|guideline|process)\s+[a-z]+(?:\s+[a-z]+)*/gi;
    const policies = content.match(policyRegex) || [];
    
    // Technical terms
    const techRegex = /\b(?:API|SQL|HTTP|HTTPS|SSH|TLS|SSL|VPN|DHCP|DNS|LDAP|SAML|OAuth)\b/gi;
    const techTerms = content.match(techRegex) || [];
    
    keywords.push(...tools.slice(0, 10)); // Limit to prevent noise
    keywords.push(...policies);
    keywords.push(...techTerms);
    
    return keywords.filter(k => k.length > 2);
  }

  /**
   * Identify CIS controls that might be relevant to this content
   */
  private identifyRelevantControls(content: string): string[] {
    const relevantControls: string[] = [];
    const lowercaseContent = content.toLowerCase();
    
    for (const mapping of this.semanticMappings) {
      if (lowercaseContent.includes(mapping.keyword.toLowerCase())) {
        relevantControls.push(...mapping.cisControls);
      }
    }
    
    return [...new Set(relevantControls)];
  }

  /**
   * Find the most relevant chunks for a specific CIS control
   */
  public findRelevantChunks(chunks: DocumentChunk[], controlId: string, limit: number = 3): DocumentChunk[] {
    // Score chunks based on relevance to the control
    const scoredChunks = chunks.map(chunk => ({
      chunk,
      score: this.calculateRelevanceScore(chunk, controlId)
    }));
    
    // Sort by score and return top chunks
    return scoredChunks
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .filter(item => item.score > 0.1) // Minimum relevance threshold
      .map(item => item.chunk);
  }

  /**
   * Calculate relevance score for a chunk to a specific control
   */
  private calculateRelevanceScore(chunk: DocumentChunk, controlId: string): number {
    let score = 0;
    
    // Direct control reference
    if (chunk.controlRelevance.includes(controlId)) {
      score += 1.0;
    }
    
    // Keyword matches
    for (const keyword of chunk.keywords) {
      const mapping = this.semanticMappings.find(m => 
        m.keyword.toLowerCase() === keyword.toLowerCase() && 
        m.cisControls.includes(controlId)
      );
      if (mapping) {
        score += mapping.confidence * 0.5;
      }
    }
    
    // Content density (more content = potentially more evidence)
    score += Math.min(chunk.content.length / 2000, 0.2);
    
    return score;
  }
}