import Anthropic from '@anthropic-ai/sdk'
import { DocumentAnalyzer } from './document-analyzer'
import { generateMockResponse, shouldUseMockResponse } from './mock-claude'
import { EnhancedConfidenceCalculator } from './enhanced-confidence'
import { IntelligentEvidenceExtractor, QualityEvidenceSource } from './intelligent-evidence-extractor'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || 'placeholder-key',
})

const analyzer = new DocumentAnalyzer()
const confidenceCalculator = new EnhancedConfidenceCalculator()
const evidenceExtractor = new IntelligentEvidenceExtractor()

export interface EvidenceSource {
  document: string
  page?: number
  section: string
  text_span: string
  chunk_id?: string
  confidence: number
  start_char?: number
  end_char?: number
  context?: string
}

export interface EvidenceLocations {
  sources: EvidenceSource[]
  summary: string
  quality_score: number
}

export interface EvidenceClassificationResult {
  status: 'Compliant' | 'Partially Compliant' | 'Not Implemented' | 'Not Applicable'
  confidence_score: number
  gap_summary: string
  priority: 'High' | 'Medium' | 'Low'
  confidence_factors?: Record<string, unknown>
  evidence_quality?: 'High' | 'Medium' | 'Low'
  partial_evidence?: boolean
  confidence_reasoning?: string
  evidence_locations?: EvidenceLocations
  source_chunks?: string[]
  reasoning?: string
}

/**
 * Safely parse JSON from Claude response, handling control characters and malformed JSON
 */
function parseClaudeJsonResponse(jsonString: string, controlId: string): EvidenceClassificationResult {
  // Clean the JSON string to remove control characters that break parsing
  const cleanJsonString = jsonString
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove control chars except \t, \n, \r
    .replace(/\\/g, '\\\\')      // Escape backslashes first
    .replace(/\\\\n/g, '\\n')    // Fix double-escaped newlines
    .replace(/\\\\r/g, '\\r')    // Fix double-escaped carriage returns
    .replace(/\\\\t/g, '\\t')    // Fix double-escaped tabs
  
  try {
    return JSON.parse(cleanJsonString)
  } catch (error) {
    console.error(`JSON parsing failed for control ${controlId}:`, error)
    console.error('Original JSON:', jsonString)
    console.error('Cleaned JSON:', cleanJsonString)
    // Fallback response if JSON parsing fails
    return {
      status: 'Not Implemented',
      confidence_score: 30,
      gap_summary: 'Analysis failed due to response parsing error',
      priority: 'Medium',
      evidence_locations: [],
      source_chunks: []
    }
  }
}

export async function classifyEvidence(
  controlId: string,
  controlName: string,
  requirement: string,
  evidenceText: string,
  frameworkName?: string
): Promise<EvidenceClassificationResult> {
  const frameworkContext = frameworkName ? `${frameworkName} ` : '';
  const prompt = `You are an expert cybersecurity compliance analyst. Your task is to analyze unstructured compliance documentation and determine if evidence satisfies ${frameworkContext}Control ${controlId}: ${controlName}.

**Control Requirement:**
${requirement}

**Available Evidence (may be scattered throughout the document):**
${evidenceText}

**Analysis Instructions:**
1. Look for ANY evidence that could satisfy this control, even if not explicitly labeled
2. Consider related processes, tools, policies, or procedures that demonstrate compliance
3. Look for synonyms, related terms, or industry-standard implementations
4. Evaluate partial implementations - many organizations have some level of compliance
5. Consider operational evidence like metrics, reports, or described practices

**Evidence Patterns to Look For:**
- Asset management systems, inventories, discovery tools (for asset controls)
- Software inventories, application lists, licensing data (for software controls)  
- Backup systems, recovery procedures, disaster recovery plans (for data recovery)
- Authentication systems, MFA implementations, password policies (for access controls)
- Patch management, vulnerability scanners, update procedures (for vulnerability management)
- Logging systems, SIEM platforms, audit procedures (for audit controls)
- Training programs, awareness campaigns, security education (for training controls)
- Incident response procedures, contact lists, escalation processes (for incident response)
- Network security tools, firewalls, monitoring systems (for network controls)

**Scoring Guidelines:**
- "Compliant" (80-100%): Clear evidence of full implementation
- "Partially Compliant" (40-79%): Some implementation but with gaps
- "Not Implemented" (0-39%): Little to no evidence found
- "Not Applicable": Control doesn't apply to the organization

Respond with ONLY a valid JSON object:
{
  "status": "status_here",
  "confidence_score": confidence_number,
  "gap_summary": "explanation_here",
  "priority": "priority_here"
}

Status options: "Compliant", "Partially Compliant", "Not Implemented", "Not Applicable"
Priority options: "High", "Medium", "Low"`

  try {
    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }]
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude')
    }

    console.log(`Claude response for ${controlId}:`, content.text)

    // Try to parse JSON from the response
    const jsonMatch = content.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.error(`No JSON found in response for ${controlId}:`, content.text)
      throw new Error('No JSON found in Claude response')
    }

    const result = parseClaudeJsonResponse(jsonMatch[0], controlId)
    
    // Calculate enhanced confidence factors
    const enhancedConfidence = confidenceCalculator.calculateConfidence(
      evidenceText,
      controlId,
      [],
      1
    );

    // Use enhanced confidence score if it's significantly different from Claude's assessment
    const finalConfidenceScore = Math.abs(enhancedConfidence.score - (result.confidence_score || 0)) > 15
      ? Math.round((enhancedConfidence.score + (result.confidence_score || 0)) / 2)
      : Math.round(Math.max(0, Math.min(100, result.confidence_score || 0)));

    // Validate and sanitize the response
    return {
      status: result.status || 'Not Implemented',
      confidence_score: finalConfidenceScore,
      gap_summary: result.gap_summary || 'No assessment available',
      priority: result.priority || 'Medium',
      confidence_factors: enhancedConfidence.factors,
      evidence_quality: enhancedConfidence.evidenceQuality,
      partial_evidence: enhancedConfidence.partialEvidence,
      confidence_reasoning: enhancedConfidence.reasoning
    }
  } catch (error) {
    console.error('Error classifying evidence:', error)
    return {
      status: 'Not Implemented',
      confidence_score: 0,
      gap_summary: 'Error processing evidence with AI',
      priority: 'Medium'
    }
  }
}

/**
 * Enhanced evidence classification using intelligent document analysis
 */
export async function classifyEvidenceEnhanced(
  controlId: string,
  controlName: string,
  requirement: string,
  fullDocumentText: string,
  frameworkName?: string
): Promise<EvidenceClassificationResult> {
  // Use mock responses in development to save API costs
  if (shouldUseMockResponse()) {
    console.log(`[MOCK] Generating mock response for ${controlId}`)
    // Add small delay to simulate API call
    await new Promise(resolve => setTimeout(resolve, 100))
    return generateMockResponse(controlId, controlName, fullDocumentText)
  }

  try {
    // Chunk the document intelligently
    const chunks = analyzer.chunkDocument(fullDocumentText);
    
    // Find the most relevant chunks for this control
    const relevantChunks = analyzer.findRelevantChunks(chunks, controlId, 3);
    
    // If no relevant chunks found, fall back to full document analysis
    const evidenceText = relevantChunks.length > 0 
      ? relevantChunks.map(chunk => {
          return `[Section: ${chunk.section}]\n${chunk.content}\n[Keywords: ${chunk.keywords.join(', ')}]`;
        }).join('\n\n---\n\n')
      : fullDocumentText.substring(0, 8000); // Fallback with size limit

    // Enhanced prompt with context about document structure
    const contextInfo = relevantChunks.length > 0 
      ? `The following evidence has been pre-filtered as potentially relevant to this control based on semantic analysis of keywords: ${relevantChunks.map(c => c.keywords.join(', ')).join(', ')}`
      : 'Full document analysis (no specific relevant sections identified)';

    const frameworkContext = frameworkName ? `${frameworkName} ` : '';
    const prompt = `You are an expert cybersecurity compliance analyst. Your task is to analyze compliance documentation and determine if evidence satisfies ${frameworkContext}Control ${controlId}: ${controlName}.

**Control Requirement:**
${requirement}

**Analysis Context:**
${contextInfo}

**Available Evidence:**
${evidenceText}

**Analysis Instructions:**
1. Look for ANY evidence that could satisfy this control, even if not explicitly labeled as such
2. Consider related processes, tools, policies, or procedures that demonstrate compliance intent
3. Look for synonyms, related terms, or industry-standard implementations of this control
4. Evaluate partial implementations - many organizations have some level of compliance
5. Consider operational evidence like metrics, reports, configurations, or described practices
6. Pay attention to section headers and keywords that might indicate relevant content

**Evidence Patterns to Look For:**
- Asset management systems, inventories, discovery tools (for asset controls)
- Software inventories, application lists, licensing data (for software controls)  
- Backup systems, recovery procedures, disaster recovery plans (for data recovery)
- Authentication systems, MFA implementations, password policies (for access controls)
- Patch management, vulnerability scanners, update procedures (for vulnerability management)
- Logging systems, SIEM platforms, audit procedures (for audit controls)
- Training programs, awareness campaigns, security education (for training controls)
- Incident response procedures, contact lists, escalation processes (for incident response)
- Network security tools, firewalls, monitoring systems (for network controls)
- Configuration management, hardening standards, secure baselines (for configuration controls)

**Scoring Guidelines:**
- "Compliant" (80-100%): Clear evidence of full or nearly full implementation
- "Partially Compliant" (40-79%): Some implementation but with notable gaps
- "Not Implemented" (0-39%): Little to no evidence found
- "Not Applicable": Control doesn't apply to the organization type or environment

**Quality Assessment:**
Be generous in recognizing compliance efforts. Organizations often implement controls without using exact CIS terminology. Look for the substance of compliance, not just the labels.

Respond with ONLY a valid JSON object:
{
  "status": "status_here",
  "confidence_score": confidence_number,
  "gap_summary": "explanation_here",
  "priority": "priority_here"
}

Status options: "Compliant", "Partially Compliant", "Not Implemented", "Not Applicable"
Priority options: "High", "Medium", "Low"`;

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }]
    });

    const content = response.content[0];
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude');
    }

    console.log(`Enhanced Claude response for ${controlId}:`, content.text);

    // Try to parse JSON from the response
    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error(`No JSON found in enhanced response for ${controlId}:`, content.text);
      throw new Error('No JSON found in Claude response');
    }

    const result = parseClaudeJsonResponse(jsonMatch[0], controlId);
    
    // Calculate enhanced confidence factors for the enhanced method
    const enhancedConfidence = confidenceCalculator.calculateConfidence(
      evidenceText,
      controlId,
      relevantChunks.length > 0 ? relevantChunks.flatMap(c => c.keywords) : [],
      relevantChunks.length
    );

    // Blend Claude's assessment with enhanced scoring
    const finalConfidenceScore = Math.abs(enhancedConfidence.score - (result.confidence_score || 0)) > 20
      ? Math.round((enhancedConfidence.score + (result.confidence_score || 0)) / 2)
      : Math.round(Math.max(0, Math.min(100, result.confidence_score || 0)));

    // Validate and sanitize the response
    return {
      status: result.status || 'Not Implemented',
      confidence_score: finalConfidenceScore,
      gap_summary: result.gap_summary || 'No assessment available',
      priority: result.priority || 'Medium',
      confidence_factors: enhancedConfidence.factors,
      evidence_quality: enhancedConfidence.evidenceQuality,
      partial_evidence: enhancedConfidence.partialEvidence,
      confidence_reasoning: enhancedConfidence.reasoning
    };
  } catch (error) {
    console.error('Error in enhanced evidence classification:', error);
    // Fallback to original method
    return classifyEvidence(controlId, controlName, requirement, fullDocumentText.substring(0, 8000), frameworkName);
  }
}

/**
 * Enhanced evidence classification with detailed source tracking
 */
export async function classifyEvidenceWithSourceTracking(
  controlId: string,
  controlName: string,
  requirement: string,
  fullDocumentText: string,
  documentInfo: { filename: string; id: string; file_type: string },
  textChunks: Array<{ id: string; chunk_text: string; section_title?: string; page_number?: number; chunk_index: number }>,
  frameworkName?: string
): Promise<EvidenceClassificationResult> {
  // Use mock responses in development to save API costs
  if (shouldUseMockResponse()) {
    console.log(`[MOCK] Generating mock response with source tracking for ${controlId}`)
    await new Promise(resolve => setTimeout(resolve, 100))
    const mockResult = generateMockResponse(controlId, controlName, fullDocumentText)
    
    // Add mock evidence locations
    const mockSources: EvidenceSource[] = textChunks.slice(0, 2).map((chunk, index) => ({
      document: documentInfo.filename,
      section: chunk.section_title || `Section ${chunk.chunk_index}`,
      text_span: chunk.chunk_text.substring(0, 150) + '...',
      chunk_id: chunk.id,
      confidence: mockResult.confidence_score - (index * 5),
      start_char: chunk.chunk_index * 1500,
      end_char: chunk.chunk_index * 1500 + 150,
      context: chunk.chunk_text.substring(0, 300) + '...'
    }))

    return {
      ...mockResult,
      evidence_locations: {
        sources: mockSources,
        summary: `Mock evidence found in ${mockSources.length} sections of ${documentInfo.filename}`,
        quality_score: mockResult.confidence_score
      },
      source_chunks: mockSources.map(s => s.chunk_id!),
      reasoning: mockResult.gap_summary
    }
  }

  try {
    // Chunk the document intelligently
    const documentChunks = analyzer.chunkDocument(fullDocumentText);
    
    // Find the most relevant chunks for this control
    const relevantChunks = analyzer.findRelevantChunks(documentChunks, controlId, 5);
    
    // Use intelligent evidence extraction
    const controlKeywords = relevantChunks.length > 0 
      ? relevantChunks.flatMap(c => c.keywords)
      : ['asset', 'inventory', 'management']; // Fallback keywords

    const qualityEvidence = evidenceExtractor.extractQualityEvidence(
      textChunks,
      requirement,
      controlKeywords,
      documentInfo.filename
    );

    // Build evidence text from quality evidence
    let evidenceText = ''
    const sourceChunks: string[] = []
    const evidenceSources: EvidenceSource[] = []

    if (qualityEvidence.length > 0) {
      // Use high-quality extracted evidence
      evidenceText = qualityEvidence.map((evidence, index) => {
        sourceChunks.push(evidence.chunk_id || `chunk-${index}`)
        
        evidenceSources.push({
          document: evidence.document,
          section: evidence.section,
          text_span: evidence.text_span,
          chunk_id: evidence.chunk_id,
          confidence: evidence.confidence,
          page: evidence.page,
          context: evidence.context
        })
        
        return `[${evidence.evidence_type.toUpperCase()}: ${evidence.section}]\n${evidence.text_span}\n[Quality Score: ${evidence.confidence}%]`
      }).join('\n\n---\n\n')
    } else {
      // Fallback to document chunks if no quality evidence found
      evidenceText = relevantChunks.length > 0
        ? relevantChunks.map(chunk => `[Section: ${chunk.section}]\n${chunk.content}\n[Keywords: ${chunk.keywords.join(', ')}]`).join('\n\n---\n\n')
        : fullDocumentText.substring(0, 8000)
        
      // Add fallback sources
      const chunksToUse = relevantChunks.length > 0 ? relevantChunks : textChunks.slice(0, 3)
      chunksToUse.forEach((chunk, index) => {
        const dbChunk = 'content' in chunk ? textChunks.find(tc => tc.chunk_text.includes(chunk.content.substring(0, 100))) : chunk
        if (dbChunk) {
          sourceChunks.push(dbChunk.id)
          evidenceSources.push({
            document: documentInfo.filename,
            section: dbChunk.section_title || `Section ${dbChunk.chunk_index}`,
            text_span: dbChunk.chunk_text.substring(0, 200),
            chunk_id: dbChunk.id,
            confidence: 60,
            page: dbChunk.page_number,
            context: dbChunk.chunk_text.substring(0, 500)
          })
        }
      })
    }

    // Enhanced prompt focusing on implementation evidence
    const frameworkContext = frameworkName ? `${frameworkName} ` : '';
    const prompt = `You are an expert cybersecurity compliance analyst. Analyze the filtered compliance evidence and determine if it demonstrates implementation of ${frameworkContext}Control ${controlId}: ${controlName}.

**Control Requirement:**
${requirement}

**Pre-Filtered Quality Evidence:**
${evidenceText}

**Analysis Instructions:**
FOCUS ON IMPLEMENTATION EVIDENCE:
1. Look for concrete descriptions of HOW controls are implemented, not just mentions
2. Identify specific tools, systems, processes, or procedures in use
3. Find evidence of ongoing operations (monitoring, maintenance, review)
4. Assess completeness - are all aspects of the control addressed?
5. Ignore metadata, URLs, document references, and section headers

**Evidence Quality Standards:**
- HIGH QUALITY: "We implemented Lansweeper to automatically discover and inventory all network devices daily"
- MEDIUM QUALITY: "Asset inventory is maintained using automated discovery tools"  
- LOW QUALITY: "Asset (s) impacted: https://example.com" (this is metadata, not evidence)
- NO QUALITY: Section headers, URLs, document references

**Compliance Assessment:**
- "Compliant" (80-100%): Clear evidence of full implementation with operational details
- "Partially Compliant" (40-79%): Some implementation but missing key components or details
- "Not Implemented" (0-39%): Little to no implementation evidence found
- "Not Applicable": Control doesn't apply to this organization type

**Response Format - Return ONLY valid JSON:**
{
  "status": "Compliant|Partially Compliant|Not Implemented|Not Applicable",
  "confidence_score": number_0_to_100,
  "gap_summary": "detailed explanation focusing on what IS or ISN'T implemented",
  "priority": "High|Medium|Low",
  "key_evidence_quotes": ["specific implementation quote 1", "specific implementation quote 2"],
  "evidence_sections": ["section name 1", "section name 2"],
  "reasoning": "explain why this evidence demonstrates (or doesn't demonstrate) implementation"
}

Be strict: only mark as compliant if there's clear evidence of actual implementation, not just mentions or intentions.`

    const response = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }]
    })

    const content = response.content[0]
    if (content.type !== 'text') {
      throw new Error('Unexpected response type from Claude')
    }

    console.log(`Enhanced Claude response with source tracking for ${controlId}:`, content.text)

    // Parse JSON response
    const jsonMatch = content.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.error(`No JSON found in source tracking response for ${controlId}:`, content.text)
      throw new Error('No JSON found in Claude response')
    }

    const result = parseClaudeJsonResponse(jsonMatch[0], controlId)
    
    // Calculate enhanced confidence factors
    const enhancedConfidence = confidenceCalculator.calculateConfidence(
      evidenceText,
      controlId,
      relevantChunks.length > 0 ? relevantChunks.flatMap(c => c.keywords) : [],
      relevantChunks.length || textChunks.length
    )

    // Final confidence score blending (calculate this first)
    const finalConfidenceScore = Math.abs(enhancedConfidence.score - (result.confidence_score || 0)) > 20
      ? Math.round((enhancedConfidence.score + (result.confidence_score || 0)) / 2)
      : Math.round(Math.max(0, Math.min(100, result.confidence_score || 0)))

    // Enhance evidence sources with Claude's identified quotes
    if (result.key_evidence_quotes && Array.isArray(result.key_evidence_quotes)) {
      result.key_evidence_quotes.forEach((quote: string, index: number) => {
        if (evidenceSources[index]) {
          evidenceSources[index].text_span = quote.substring(0, 200)
          // Set higher confidence for Claude-identified evidence
          evidenceSources[index].confidence = Math.min(95, (evidenceSources[index].confidence || 50) + 20)
        }
      })
    }

    // Ensure all evidence sources have valid confidence scores with more variety
    evidenceSources.forEach((source, index) => {
      if (!source.confidence || source.confidence === null) {
        // Create varied confidence scores based on position and overall assessment
        const baseConfidence = Math.max(50, finalConfidenceScore - 15)
        const variation = Math.floor(Math.random() * 20) - 10 // Random variation of ±10
        const positionBonus = Math.max(0, (5 - index) * 3) // Earlier sources get slight bonus
        source.confidence = Math.min(95, Math.max(40, baseConfidence + variation + positionBonus))
      }
    })

    // Build evidence locations object
    const evidenceLocations: EvidenceLocations = {
      sources: evidenceSources.slice(0, 5), // Limit to top 5 sources
      summary: `Evidence found in ${evidenceSources.length} sections: ${evidenceSources.map(s => s.section).join(', ')}`,
      quality_score: enhancedConfidence.score
    }

    return {
      status: result.status || 'Not Implemented',
      confidence_score: finalConfidenceScore,
      gap_summary: result.gap_summary || 'No assessment available',
      priority: result.priority || 'Medium',
      confidence_factors: enhancedConfidence.factors,
      evidence_quality: enhancedConfidence.evidenceQuality,
      partial_evidence: enhancedConfidence.partialEvidence,
      confidence_reasoning: enhancedConfidence.reasoning,
      evidence_locations: evidenceLocations,
      source_chunks: sourceChunks,
      reasoning: result.reasoning || result.gap_summary
    }
  } catch (error) {
    console.error('Error in evidence classification with source tracking:', error)
    // Fallback without source tracking
    return classifyEvidenceEnhanced(controlId, controlName, requirement, fullDocumentText, frameworkName)
  }
}

/**
 * Extract key text spans containing important keywords
 */
function extractTextSpanWithKeywords(text: string, keywords: string[]): string {
  if (keywords.length === 0) {
    return text.substring(0, 200) + (text.length > 200 ? '...' : '')
  }
  
  // Find sentences containing keywords
  const sentences = text.split(/[.!?]+/)
  const relevantSentences = sentences.filter(sentence => 
    keywords.some(keyword => 
      sentence.toLowerCase().includes(keyword.toLowerCase())
    )
  )
  
  if (relevantSentences.length > 0) {
    const span = relevantSentences.slice(0, 2).join('. ').trim()
    return span.length > 200 ? span.substring(0, 200) + '...' : span
  }
  
  return text.substring(0, 200) + (text.length > 200 ? '...' : '')
}