'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Progress } from '@/components/ui/progress'
import { supabase } from '@/lib/supabase'
import { FileText, CheckCircle, AlertTriangle, XCircle, Clock, StopCircle, TrendingUp, Shield, Target, Download, BarChart3, AlertCircle, Search, ExternalLink } from 'lucide-react'
import SimpleFrameworkSelector from '@/components/simple-framework-selector'
// import { ComplianceFrameworkEngine } from '@/lib/compliance-frameworks'

interface DocumentData {
  id: string
  filename: string
  upload_date: string
  processing_status: string
  total_chunks: number
}

interface EvidenceSource {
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

interface EvidenceLocations {
  sources: EvidenceSource[]
  summary: string
  quality_score: number
}

interface SafeguardResult {
  id: string
  status: string
  confidence_score: number
  gap_summary: string
  priority: string
  confidence_factors?: Record<string, unknown>
  evidence_quality?: 'High' | 'Medium' | 'Low'
  partial_evidence?: boolean
  confidence_reasoning?: string
  evidence_locations?: EvidenceLocations
  source_chunks?: string[]
  reasoning?: string
  framework_controls: {
    control_id: string
    control_name: string
    framework_id: string
    requirement: string
    priority?: string
    implementation_level?: number
  }
  framework_id: string
  control_id: string
}

interface ResultsDashboardProps {
  documentId: string
}

export default function ResultsDashboard({ documentId }: ResultsDashboardProps) {
  const [document, setDocument] = useState<DocumentData | null>(null)
  const [results, setResults] = useState<SafeguardResult[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'detailed' | 'recommendations' | 'gaps' | 'evidence'>('overview')
  const [gapAnalysis, setGapAnalysis] = useState<Record<string, unknown> | null>(null)
  const [loadingGaps, setLoadingGaps] = useState(false)
  const [selectedEvidence, setSelectedEvidence] = useState<SafeguardResult | null>(null)
  const [evidenceSources, setEvidenceSources] = useState<Record<string, unknown>[]>([])
  const [loadingEvidence, setLoadingEvidence] = useState(false)
  const [selectedFrameworks, setSelectedFrameworks] = useState<string[]>([]) // Will be populated from project frameworks
  const [showFrameworkSelector, setShowFrameworkSelector] = useState(false)
  
  // const frameworkEngine = new ComplianceFrameworkEngine()

  useEffect(() => {
    loadDocumentAndResults()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId])

  // Load all evidence sources when Evidence tab is activated
  useEffect(() => {
    if (activeTab === 'evidence' && !selectedEvidence && evidenceSources.length === 0) {
      loadEvidenceSources()
    }
  }, [activeTab, selectedEvidence, evidenceSources.length])

  const loadDocumentAndResults = async () => {
    try {
      // Load document
      const { data: docData, error: docError } = await supabase
        .from('documents')
        .select('*')
        .eq('id', documentId)
        .single()

      if (docError) throw docError
      setDocument(docData)

      // Load existing analysis results for this document
      const { data: resultsData, error: resultsError } = await supabase
        .from('safeguard_mappings')
        .select('*')
        .eq('document_id', documentId)
      
      if (resultsError) throw resultsError
      
      // Enrich results with framework control details
      const enrichedResults = []
      for (const result of resultsData || []) {
        // Get the control details for this framework and control_ref
        const { data: controlData } = await supabase
          .from('framework_controls')
          .select('*')
          .eq('framework_id', result.framework_id)
          .eq('control_id', result.control_ref || result.safeguard_id)
          .single()
        
        enrichedResults.push({
          ...result,
          framework_controls: controlData || {
            control_id: result.control_ref || 'Unknown',
            control_name: 'Unknown Control',
            framework_id: result.framework_id,
            requirement: 'No requirement available',
            priority: 'Medium',
            implementation_level: 1
          },
          control_id: result.control_ref || result.safeguard_id
        })
      }
      
      setResults(enrichedResults)
      
      // Set selected frameworks based on what results exist
      const frameworksInResults = [...new Set(resultsData?.map(r => r.framework_id) || [])]
      if (frameworksInResults.length > 0) {
        setSelectedFrameworks(frameworksInResults)
      } else {
        // Default to CIS v8 if no results exist yet
        setSelectedFrameworks(['cisv8'])
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data')
    } finally {
      setIsLoading(false)
    }
  }

  const loadGapAnalysis = async () => {
    setLoadingGaps(true)
    try {
      const response = await fetch(`/api/gap-analysis?document_id=${documentId}`)
      if (!response.ok) {
        throw new Error('Failed to load gap analysis')
      }
      const data = await response.json()
      setGapAnalysis(data.data)
    } catch (error) {
      console.error('Error loading gap analysis:', error)
      setError('Failed to load gap analysis')
    } finally {
      setLoadingGaps(false)
    }
  }

  const loadEvidenceSources = async (mappingId?: string) => {
    setLoadingEvidence(true)
    try {
      const queryParam = mappingId ? `mappingId=${mappingId}` : `documentId=${documentId}`
      const response = await fetch(`/api/evidence-sources?${queryParam}`)
      if (!response.ok) {
        throw new Error('Failed to load evidence sources')
      }
      const data = await response.json()
      setEvidenceSources(data.evidence_sources || [])
    } catch (error) {
      console.error('Error loading evidence sources:', error)
      setError('Failed to load evidence sources')
    } finally {
      setLoadingEvidence(false)
    }
  }

  const showEvidenceDetails = (result: SafeguardResult) => {
    setSelectedEvidence(result)
    setActiveTab('evidence')
    if (result.id) {
      loadEvidenceSources(result.id)
    }
  }

  const startAnalysis = async () => {
    setIsAnalyzing(true)
    setError(null)

    try {
      const response = await fetch('/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          documentId,
          selectedFrameworks 
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Analysis failed')
      }

      // Reload results after analysis
      await loadDocumentAndResults()

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const stopAnalysis = async () => {
    try {
      await fetch('/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'abort' })
      })
      setIsAnalyzing(false)
      setError('Analysis stopped by user')
    } catch (err) {
      console.error('Failed to stop analysis:', err)
    }
  }

  const handleFrameworkToggle = (frameworkId: string) => {
    setSelectedFrameworks(prev => 
      prev.includes(frameworkId)
        ? prev.filter(id => id !== frameworkId)
        : [...prev, frameworkId]
    )
  }

  const getFrameworkDisplayName = (frameworkId: string): string => {
    switch (frameworkId) {
      case 'cisv8': return 'CIS Controls v8'
      case 'nist_csf_v2': return 'NIST CSF v2.0'
      case 'iso27001': return 'ISO 27001:2022'
      case 'soc2': return 'SOC 2 Type II'
      case 'hipaa_v2': return 'HIPAA Security Rule'
      case 'nist_800_53_v4': return 'NIST 800-53 v4'
      default: return frameworkId.toUpperCase()
    }
  }
  
  const getFrameworkDisplayText = () => {
    if (selectedFrameworks.length === 1) {
      return getFrameworkDisplayName(selectedFrameworks[0])
    }
    return `${selectedFrameworks.length} Frameworks`
  }

  const getFrameworkContext = () => {
    if (selectedFrameworks.length === 1) {
      const framework = selectedFrameworks[0]
      switch (framework) {
        case 'cisv8': 
          return 'focusing on essential cyber hygiene practices for operational security'
        case 'nist_csf_v2': 
          return 'emphasizing comprehensive cybersecurity risk management'
        case 'iso27001': 
          return 'following international standards for information security management systems'
        case 'soc2': 
          return 'ensuring trust service principles for service organization controls'
        case 'hipaa_v2': 
          return 'protecting healthcare data and ensuring privacy compliance'
        case 'nist_800_53_v4': 
          return 'meeting federal security control requirements'
        default: 
          return 'addressing security and compliance requirements'
      }
    }
    return 'covering multiple security frameworks for comprehensive compliance'
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Compliant': return 'bg-green-100 text-green-800 border-green-200'
      case 'Partially Compliant': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'Not Implemented': return 'bg-red-100 text-red-800 border-red-200'
      case 'Not Applicable': return 'bg-gray-100 text-gray-800 border-gray-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Compliant': return <CheckCircle className="h-4 w-4" />
      case 'Partially Compliant': return <AlertTriangle className="h-4 w-4" />
      case 'Not Implemented': return <XCircle className="h-4 w-4" />
      case 'Not Applicable': return <Clock className="h-4 w-4" />
      default: return <Clock className="h-4 w-4" />
    }
  }

  const getConfidenceColor = (score: number) => {
    if (score >= 90) return 'text-green-600'
    if (score >= 50) return 'text-yellow-600'
    return 'text-red-600'
  }

  // Group results by framework, then by control
  const groupedResults = results.reduce((acc, result) => {
    const frameworkId = result.framework_controls.framework_id
    const controlKey = `${frameworkId}:${result.framework_controls.control_id}`
    
    if (!acc[controlKey]) {
      acc[controlKey] = {
        control_name: result.framework_controls.control_name,
        framework_id: frameworkId,
        control_id: result.framework_controls.control_id,
        safeguards: []
      }
    }
    acc[controlKey].safeguards.push(result)
    return acc
  }, {} as Record<string, { control_name: string; framework_id: string; control_id: string; safeguards: SafeguardResult[] }>)

  // Calculate enterprise analytics
  const calculateAnalytics = () => {
    if (results.length === 0) return null

    const compliant = results.filter(r => r.status === 'Compliant').length
    const partiallyCompliant = results.filter(r => r.status === 'Partially Compliant').length
    const notImplemented = results.filter(r => r.status === 'Not Implemented').length
    const total = results.length

    const complianceScore = Math.round(((compliant + partiallyCompliant * 0.5) / total) * 100)
    
    // Risk scoring based on high-priority gaps
    const highPriorityGaps = results.filter(r => r.priority === 'High' && r.status === 'Not Implemented')
    const riskScore = Math.max(0, 100 - (highPriorityGaps.length * 15))

    // Quick wins (high confidence, partially compliant items)
    const quickWins = results.filter(r => 
      r.status === 'Partially Compliant' && 
      r.confidence_score > 70 &&
      r.priority !== 'Low'
    ).sort((a, b) => b.confidence_score - a.confidence_score).slice(0, 5)

    // Critical gaps (high priority not implemented)
    const criticalGaps = results.filter(r => 
      r.status === 'Not Implemented' && 
      r.priority === 'High'
    ).slice(0, 5)

    // Maturity assessment
    let maturityLevel = 'Initial'
    if (complianceScore >= 80) maturityLevel = 'Optimized'
    else if (complianceScore >= 60) maturityLevel = 'Managed'
    else if (complianceScore >= 40) maturityLevel = 'Defined'
    else if (complianceScore >= 20) maturityLevel = 'Repeatable'

    return {
      complianceScore,
      riskScore,
      maturityLevel,
      quickWins,
      criticalGaps,
      distribution: { compliant, partiallyCompliant, notImplemented, total },
      industryBenchmark: 65 // This would come from a real industry database
    }
  }

  const analytics = calculateAnalytics()

  const exportReport = () => {
    if (!analytics || !document) return

    const reportData = {
      document: document.filename,
      date: new Date().toISOString(),
      analytics,
      results: groupedResults
    }

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = window.document.createElement('a')
    a.href = url
    a.download = `compliance-report-${document.filename.replace(/\.[^/.]+$/, '')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p>Loading document...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Document Info */}
      {document && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {document.filename}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="font-medium">Upload Date</p>
                <p className="text-gray-600">
                  {new Date(document.upload_date).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="font-medium">Processing Status</p>
                <Badge variant={document.processing_status === 'completed' ? 'default' : 'secondary'}>
                  {document.processing_status}
                </Badge>
              </div>
              <div>
                <p className="font-medium">Text Chunks</p>
                <p className="text-gray-600">{document.total_chunks}</p>
              </div>
              <div>
                <p className="font-medium">Analysis Status</p>
                <p className="text-gray-600">
                  {results.length > 0 ? `${results.length} safeguards analyzed` : 'Not analyzed'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Framework Selection and Analysis Controls */}
      {results.length === 0 && !showFrameworkSelector ? (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium">Multi-Framework Compliance Analysis</h3>
                <p className="text-gray-600 text-sm">
                  Select security frameworks to analyze your document against
                  {process.env.NODE_ENV === 'development' && (
                    <span className="ml-2 px-2 py-1 bg-orange-100 text-orange-800 text-xs rounded">
                      DEV MODE: Limited scope to save costs
                    </span>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  onClick={() => setShowFrameworkSelector(true)}
                  disabled={document?.processing_status !== 'completed'}
                >
                  Select Frameworks
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : showFrameworkSelector ? (
        <div className="space-y-6">
          <SimpleFrameworkSelector 
            selectedFrameworks={selectedFrameworks}
            onFrameworkToggle={handleFrameworkToggle}
            showDetails={true}
          />
          
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium">Start Analysis</h3>
                  <p className="text-gray-600 text-sm">
                    Analyze document against {getFrameworkDisplayText()}
                    {selectedFrameworks.length === 0 && (
                      <span className="text-red-600"> - Please select at least one framework</span>
                    )}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline"
                    onClick={() => setShowFrameworkSelector(false)}
                  >
                    Back
                  </Button>
                  {!isAnalyzing ? (
                    <Button 
                      onClick={startAnalysis}
                      disabled={document?.processing_status !== 'completed' || selectedFrameworks.length === 0}
                    >
                      Start Analysis
                    </Button>
                  ) : (
                    <Button 
                      onClick={stopAnalysis}
                      variant="destructive"
                      className="flex items-center gap-2"
                    >
                      <StopCircle className="h-4 w-4" />
                      Stop Analysis
                    </Button>
                  )}
                </div>
              </div>
              {isAnalyzing && (
                <div className="mt-4">
                  <Progress value={undefined} className="w-full" />
                  <p className="text-sm text-gray-600 mt-2">
                    This may take a few minutes...
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium">Analysis Complete</h3>
                <p className="text-gray-600 text-sm">
                  Document analyzed against {getFrameworkDisplayText()}
                </p>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  onClick={() => {
                    setShowFrameworkSelector(true)
                    setSelectedFrameworks(['cisv8']) // Reset to default
                  }}
                >
                  Analyze Different Frameworks
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error Display */}
      {error && (
        <Alert className="border-red-200 bg-red-50">
          <XCircle className="h-4 w-4 text-red-500" />
          <AlertDescription className="text-red-700">
            {error}
          </AlertDescription>
        </Alert>
      )}

      {/* Analytics Overview */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Compliance Score</CardTitle>
              <Shield className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{analytics.complianceScore}%</div>
              <div className="flex items-center text-xs text-gray-600 mt-1">
                <TrendingUp className="h-3 w-3 mr-1" />
                vs {analytics.industryBenchmark}% industry avg
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Risk Score</CardTitle>
              <Target className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{analytics.riskScore}/100</div>
              <div className="text-xs text-gray-600 mt-1">Security risk level</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Maturity Level</CardTitle>
              <BarChart3 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{analytics.maturityLevel}</div>
              <div className="text-xs text-gray-600 mt-1">Compliance maturity</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Quick Wins</CardTitle>
              <CheckCircle className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">{analytics.quickWins.length}</div>
              <div className="text-xs text-gray-600 mt-1">Easy improvements</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab Navigation */}
      {results.length > 0 && (
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'overview', label: 'Overview', icon: BarChart3 },
              { id: 'detailed', label: 'Detailed Results', icon: FileText },
              { id: 'recommendations', label: 'Recommendations', icon: Target },
              { id: 'gaps', label: 'Gap Analysis', icon: AlertCircle },
              { id: 'evidence', label: 'Evidence Sources', icon: Search }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as 'overview' | 'detailed' | 'recommendations' | 'gaps' | 'evidence')}
                className={`${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                } whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      )}

      {/* Export Button */}
      {results.length > 0 && (
        <div className="flex justify-end mb-4">
          <Button onClick={exportReport} variant="outline" className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            Export Report
          </Button>
        </div>
      )}

      {/* Tab Content */}
      {results.length > 0 && activeTab === 'overview' && analytics && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{analytics.distribution.compliant}</div>
                  <div className="text-sm text-gray-600">Compliant</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">{analytics.distribution.partiallyCompliant}</div>
                  <div className="text-sm text-gray-600">Partially Compliant</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-600">{analytics.distribution.notImplemented}</div>
                  <div className="text-sm text-gray-600">Not Implemented</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{analytics.distribution.total}</div>
                  <div className="text-sm text-gray-600">Total Controls</div>
                </div>
              </div>
              <div className="mt-4">
                <Progress value={analytics.complianceScore} className="w-full" />
                <div className="text-center text-sm text-gray-600 mt-2">
                  Overall Compliance: {analytics.complianceScore}%
                </div>
              </div>
            </CardContent>
          </Card>

          {analytics.criticalGaps.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-red-600">Critical Security Gaps</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analytics.criticalGaps.map((gap) => (
                    <div key={gap.id} className="border-l-4 border-red-500 pl-4 py-2">
                      <div className="font-medium text-sm">
                        {gap.control_id}: {gap.framework_controls.control_name}
                      </div>
                      <div className="text-sm text-gray-600">{gap.gap_summary}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {analytics.quickWins.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-green-600">Quick Wins</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analytics.quickWins.map((win) => (
                    <div key={win.id} className="border-l-4 border-green-500 pl-4 py-2">
                      <div className="font-medium text-sm">
                        {win.control_id}: {win.framework_controls.control_name}
                      </div>
                      <div className="text-sm text-gray-600 mb-1">{win.gap_summary}</div>
                      <div className="text-xs text-green-600">
                        {win.confidence_score}% confidence • Can be improved quickly
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {results.length > 0 && activeTab === 'detailed' && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Detailed Compliance Results</h2>
          {Object.entries(groupedResults).map(([controlKey, control]) => {
            const frameworkDisplayName = getFrameworkDisplayName(control.framework_id);
            return (
              <Card key={controlKey}>
                <CardHeader>
                  <CardTitle className="text-lg">
                    {frameworkDisplayName} {control.control_id.toUpperCase()}: {control.control_name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                <div className="space-y-3">
                  {control.safeguards
                    .sort((a, b) => a.control_id.localeCompare(b.control_id))
                    .map((result) => (
                    <div
                      key={result.id}
                      className="border rounded-lg p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium">
                              {result.control_id}
                            </span>
                            <Badge className={getStatusColor(result.status)}>
                              {getStatusIcon(result.status)}
                              {result.status}
                            </Badge>
                            <Badge variant="outline">
                              {result.framework_controls.framework_id === 'cisv8' ? `IG${result.framework_controls.implementation_level || 1}` : result.framework_controls.priority || 'Standard'}
                            </Badge>
                          </div>
                          <h4 className="font-medium text-sm mb-2">
                            {result.framework_controls.control_name}
                          </h4>
                          <p className="text-sm text-gray-600 mb-2">
                            {result.gap_summary}
                          </p>
                          {result.confidence_reasoning && (
                            <p className="text-xs text-blue-600 italic mb-2">
                              Assessment: {result.confidence_reasoning}
                            </p>
                          )}
                        </div>
                        <div className="text-right ml-4">
                          <div className={`text-sm font-medium ${getConfidenceColor(result.confidence_score)}`}>
                            {result.confidence_score}% confidence
                          </div>
                          {result.evidence_quality && (
                            <div className="text-xs text-gray-500 mt-1">
                              {result.evidence_quality} quality evidence
                            </div>
                          )}
                          {result.partial_evidence && (
                            <div className="text-xs text-orange-600 mt-1">
                              Partial implementation detected
                            </div>
                          )}
                          <Badge 
                            variant="outline" 
                            className={
                              result.priority === 'High' ? 'border-red-300 text-red-700' :
                              result.priority === 'Medium' ? 'border-yellow-300 text-yellow-700' :
                              'border-green-300 text-green-700'
                            }
                          >
                            {result.priority} Priority
                          </Badge>
                          {(result.evidence_locations || result.source_chunks?.length) ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => showEvidenceDetails(result)}
                              className="mt-2 text-xs"
                            >
                              <ExternalLink className="h-3 w-3 mr-1" />
                              View Evidence
                            </Button>
                          ) : (
                            <div className="mt-2 text-xs text-gray-400">
                              No evidence sources (re-analyze to enable)
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            )
          })}
        </div>
      )}

      {results.length > 0 && activeTab === 'recommendations' && analytics && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Strategic Roadmap</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-900 mb-2">Phase 1: Foundation (0-3 months)</h4>
                  <p className="text-sm text-blue-700">
                    Focus on critical security gaps and quick wins to establish baseline security posture.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {analytics.criticalGaps.slice(0, 3).map((gap) => (
                      <Badge key={gap.id} variant="outline" className="text-xs">
                        {gap.control_id}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="bg-orange-50 p-4 rounded-lg">
                  <h4 className="font-medium text-orange-900 mb-2">Phase 2: Enhancement (3-6 months)</h4>
                  <p className="text-sm text-orange-700">
                    Improve partially implemented controls and address medium-priority gaps.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {analytics.quickWins.slice(0, 3).map((win) => (
                      <Badge key={win.id} variant="outline" className="text-xs">
                        {win.control_id}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <h4 className="font-medium text-green-900 mb-2">Phase 3: Optimization (6-12 months)</h4>
                  <p className="text-sm text-green-700">
                    Achieve advanced compliance levels and implement comprehensive monitoring.
                  </p>
                  <div className="mt-2">
                    <Badge variant="outline" className="text-xs">Advanced Controls</Badge>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Immediate Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analytics.criticalGaps.slice(0, 3).map((gap, index) => (
                    <div key={gap.id} className="flex items-start gap-3">
                      <div className="bg-red-100 text-red-700 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium text-sm">{gap.framework_controls.control_name}</div>
                        <div className="text-xs text-gray-600 mt-1">{gap.gap_summary}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Cost-Benefit Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Implementation Cost</span>
                    <span className="font-medium">Medium</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Risk Reduction</span>
                    <span className="font-medium text-green-600">High</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">Timeline</span>
                    <span className="font-medium">6-12 months</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm">ROI</span>
                    <span className="font-medium text-blue-600">Very High</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Executive Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm max-w-none">
                <p>
                  Based on the analysis of {document?.filename}, your organization has achieved a{' '}
                  <strong>{analytics.complianceScore}% compliance score</strong> against {getFrameworkDisplayText()},{' '}
                  {analytics.complianceScore > analytics.industryBenchmark ? 'above' : 'below'} the industry average of {analytics.industryBenchmark}%.
                </p>
                <p>
                  <strong>Key Findings:</strong>
                </p>
                <ul>
                  <li>{analytics.distribution.compliant} controls are fully compliant</li>
                  <li>{analytics.distribution.partiallyCompliant} controls are partially implemented</li>
                  <li>{analytics.criticalGaps.length} critical security gaps require immediate attention</li>
                  <li>{analytics.quickWins.length} quick wins can improve compliance with minimal effort</li>
                </ul>
                <p>
                  <strong>Recommendation:</strong> Focus on addressing the {analytics.criticalGaps.length} critical gaps in Phase 1,
                  then leverage the {analytics.quickWins.length} quick wins to rapidly improve your compliance posture.
                  This approach will reduce security risk while maximizing ROI on security investments,
                  {' '}{getFrameworkContext()}.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Gap Analysis Tab */}
      {results.length > 0 && activeTab === 'gaps' && (
        <div className="space-y-6">
          {!gapAnalysis ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-medium">Gap Analysis</h3>
                    <p className="text-gray-600 text-sm">
                      Analyze compliance gaps and prioritize remediation efforts
                    </p>
                  </div>
                  <Button 
                    onClick={loadGapAnalysis}
                    disabled={loadingGaps}
                    className="flex items-center gap-2"
                  >
                    <AlertCircle className="h-4 w-4" />
                    {loadingGaps ? 'Analyzing...' : 'Run Gap Analysis'}
                  </Button>
                </div>
                {loadingGaps && (
                  <div className="mt-4">
                    <Progress value={undefined} className="w-full" />
                    <p className="text-sm text-gray-600 mt-2">
                      Analyzing compliance gaps across all selected framework controls...
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Overview Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Coverage</CardTitle>
                    <Shield className="h-4 w-4 text-blue-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-blue-600">{gapAnalysis.coveragePercentage}%</div>
                    <div className="text-xs text-gray-600 mt-1">
                      {gapAnalysis.implementedCount + gapAnalysis.partiallyImplementedCount} of {gapAnalysis.totalSafeguards} controls
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Risk Score</CardTitle>
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-red-600">{gapAnalysis.riskScore}/100</div>
                    <div className="text-xs text-gray-600 mt-1">Security risk level</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Priority Gaps</CardTitle>
                    <XCircle className="h-4 w-4 text-orange-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-orange-600">{gapAnalysis.priorityGaps.length}</div>
                    <div className="text-xs text-gray-600 mt-1">Require immediate attention</div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">IG1 Status</CardTitle>
                    <Target className="h-4 w-4 text-green-500" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">{gapAnalysis.implementationGroupStatus.ig1.coveragePercentage}%</div>
                    <div className="text-xs text-gray-600 mt-1">Foundational controls</div>
                  </CardContent>
                </Card>
              </div>

              {/* Implementation Group Status */}
              <Card>
                <CardHeader>
                  <CardTitle>Implementation Group Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {Object.entries(gapAnalysis.implementationGroupStatus).map(([ig, status]) => (
                      <div key={ig} className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-medium">
                            Implementation Group {ig.slice(-1)} 
                            <span className="text-sm text-gray-600 ml-2">
                              ({status.implemented + status.partiallyImplemented}/{status.total} controls)
                            </span>
                          </span>
                          <span className="font-bold">{status.coveragePercentage}%</span>
                        </div>
                        <Progress value={status.coveragePercentage} className="h-2" />
                        <div className="flex justify-between text-xs text-gray-600">
                          <span>{status.implemented} Complete</span>
                          <span>{status.partiallyImplemented} Partial</span>
                          <span>{status.notImplemented} Missing</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Priority Gaps */}
              {gapAnalysis.priorityGaps.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Priority Gaps (Top 10)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {gapAnalysis.priorityGaps.slice(0, 10).map((gap, index) => (
                        <div key={gap.safeguardId} className="flex items-start gap-3 p-3 border rounded-lg">
                          <div className={`rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold ${
                            gap.riskLevel === 'Critical' ? 'bg-red-100 text-red-700' :
                            gap.riskLevel === 'High' ? 'bg-orange-100 text-orange-700' :
                            gap.riskLevel === 'Medium' ? 'bg-yellow-100 text-yellow-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium">{gap.safeguardId}</span>
                              <Badge variant="outline" className={`text-xs ${
                                gap.riskLevel === 'Critical' ? 'border-red-300 text-red-700' :
                                gap.riskLevel === 'High' ? 'border-orange-300 text-orange-700' :
                                gap.riskLevel === 'Medium' ? 'border-yellow-300 text-yellow-700' :
                                'border-blue-300 text-blue-700'
                              }`}>
                                {gap.riskLevel} Risk
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                IG{gap.implementationGroup}
                              </Badge>
                            </div>
                            <div className="text-sm font-medium mb-1">{gap.safeguardName}</div>
                            <div className="text-xs text-gray-600 mb-2">{gap.businessImpact}</div>
                            <div className="text-xs">
                              <span className="font-medium">Status:</span> {gap.currentStatus}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Recommendations */}
              {gapAnalysis.recommendations.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Strategic Recommendations</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {gapAnalysis.recommendations.map((recommendation, index) => (
                        <div key={index} className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
                          <div className="bg-blue-100 text-blue-700 rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold">
                            {index + 1}
                          </div>
                          <div className="flex-1 text-sm text-blue-900">
                            {recommendation}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>
      )}

      {/* Evidence Sources Tab */}
      {results.length > 0 && activeTab === 'evidence' && (
        <div className="space-y-6">
          {selectedEvidence ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Evidence Sources</h2>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedEvidence(null)
                    setActiveTab('detailed')
                  }}
                >
                  Back to Results
                </Button>
              </div>
              
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <span className="font-mono text-sm">
                      {selectedEvidence.control_id}
                    </span>
                    <Badge className={getStatusColor(selectedEvidence.status)}>
                      {getStatusIcon(selectedEvidence.status)}
                      {selectedEvidence.status}
                    </Badge>
                  </CardTitle>
                  <p className="text-sm text-gray-600">
                    {selectedEvidence.framework_controls.control_name}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4 text-sm">
                      <span className="flex items-center gap-1">
                        <TrendingUp className="h-4 w-4" />
                        {selectedEvidence.confidence_score}% Confidence
                      </span>
                      {selectedEvidence.evidence_quality && (
                        <Badge variant="outline">
                          {selectedEvidence.evidence_quality} Quality
                        </Badge>
                      )}
                    </div>
                    
                    {selectedEvidence.reasoning && (
                      <div>
                        <h4 className="font-medium text-sm mb-2">Assessment Reasoning</h4>
                        <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">
                          {selectedEvidence.reasoning}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Evidence Sources */}
              {loadingEvidence ? (
                <Card>
                  <CardContent className="py-8 text-center">
                    <div className="animate-spin h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p>Loading evidence sources...</p>
                  </CardContent>
                </Card>
              ) : evidenceSources.length > 0 ? (
                <div className="space-y-4">
                  {evidenceSources.map((source, index) => (
                    <Card key={index}>
                      <CardHeader>
                        <CardTitle className="text-base">Evidence Source {index + 1}</CardTitle>
                        {source.evidence_locations?.summary && (
                          <p className="text-sm text-gray-600">
                            {source.evidence_locations.summary}
                          </p>
                        )}
                      </CardHeader>
                      <CardContent>
                        {source.evidence_locations?.sources?.map((evidenceSource: EvidenceSource, sourceIndex: number) => (
                          <div key={sourceIndex} className="border rounded-lg p-4 mb-4 last:mb-0">
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex-1">
                                <h5 className="font-medium text-sm flex items-center gap-2">
                                  <FileText className="h-4 w-4" />
                                  {evidenceSource.section}
                                </h5>
                                <p className="text-xs text-gray-500 mt-1">
                                  {evidenceSource.document}
                                  {evidenceSource.page && ` • Page ${evidenceSource.page}`}
                                </p>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {evidenceSource.confidence}% match
                              </Badge>
                            </div>
                            
                            <div className="bg-blue-50 p-3 rounded-lg mb-3">
                              <h6 className="font-medium text-xs text-blue-900 mb-1">Key Evidence</h6>
                              <p className="text-sm text-blue-800">
                                {evidenceSource.text_span}
                              </p>
                            </div>
                            
                            {evidenceSource.context && (
                              <div className="bg-gray-50 p-3 rounded-lg">
                                <h6 className="font-medium text-xs text-gray-700 mb-1">Context</h6>
                                <p className="text-xs text-gray-600">
                                  {evidenceSource.context}
                                </p>
                              </div>
                            )}
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center">
                    <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium mb-2">No Evidence Sources Found</h3>
                    <p className="text-gray-600">
                      Evidence source tracking data is not available for this safeguard.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : loadingEvidence ? (
            <Card>
              <CardContent className="py-8 text-center">
                <div className="animate-spin h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                <p>Loading all evidence sources...</p>
              </CardContent>
            </Card>
          ) : evidenceSources.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">All Evidence Sources</h2>
                <div className="text-sm text-gray-500">
                  {evidenceSources.length} safeguards with evidence
                </div>
              </div>
              
              {/* Show all evidence sources grouped by safeguard */}
              {evidenceSources.map((source, index) => (
                <Card key={index}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <span className="font-mono text-sm">
                        {source.control_id || 'Unknown'}
                      </span>
                      <Badge className={getStatusColor(source.status)}>
                        {getStatusIcon(source.status)}
                        {source.status}
                      </Badge>
                    </CardTitle>
                    <p className="text-sm text-gray-600">
                      {source.framework_controls?.control_name || 'Unknown Control'}
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center gap-4 text-sm">
                        <span className="flex items-center gap-1">
                          <TrendingUp className="h-4 w-4" />
                          {source.confidence_score}% Confidence
                        </span>
                        {source.evidence_quality && (
                          <Badge variant="outline">
                            {source.evidence_quality} Quality
                          </Badge>
                        )}
                      </div>
                      
                      {source.reasoning && (
                        <div>
                          <h4 className="font-medium text-sm mb-2">Assessment Reasoning</h4>
                          <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded">
                            {source.reasoning}
                          </p>
                        </div>
                      )}
                      
                      {/* Evidence Sources */}
                      {source.evidence_locations?.sources?.map((evidenceSource: EvidenceSource, sourceIndex: number) => (
                        <div key={sourceIndex} className="border rounded-lg p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h5 className="font-medium text-sm flex items-center gap-2">
                                <FileText className="h-4 w-4" />
                                {evidenceSource.section}
                              </h5>
                              <p className="text-xs text-gray-500 mt-1">
                                {evidenceSource.document}
                                {evidenceSource.page && ` • Page ${evidenceSource.page}`}
                              </p>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {evidenceSource.confidence}% match
                            </Badge>
                          </div>
                          
                          <div className="bg-blue-50 p-3 rounded-lg mb-3">
                            <h6 className="font-medium text-xs text-blue-900 mb-1">Key Evidence</h6>
                            <p className="text-sm text-blue-800">
                              {evidenceSource.text_span}
                            </p>
                          </div>
                          
                          {evidenceSource.context && (
                            <div className="bg-gray-50 p-3 rounded-lg">
                              <h6 className="font-medium text-xs text-gray-700 mb-1">Context</h6>
                              <p className="text-xs text-gray-600">
                                {evidenceSource.context}
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                      
                      {/* Show individual safeguard details button */}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          // Find the matching result and show its details
                          const matchingResult = results.find(r => r.id === source.id);
                          if (matchingResult) {
                            showEvidenceDetails(matchingResult);
                          }
                        }}
                        className="w-full"
                      >
                        <ExternalLink className="h-3 w-3 mr-1" />
                        View Detailed Evidence Analysis
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              <Card>
                <CardContent className="py-8 text-center">
                  <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">Evidence Source Tracking</h3>
                  <p className="text-gray-600 mb-4">
                    This tab shows detailed evidence sources when available. Your current analysis results don't have evidence source tracking data.
                  </p>
                  <div className="space-y-3">
                    <Button onClick={() => setActiveTab('detailed')} variant="outline">
                      View Current Results
                    </Button>
                    <div className="text-xs text-gray-500">
                      Re-analyze a document after running the database migration to see evidence source tracking
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">About Evidence Source Tracking</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 text-sm text-gray-600">
                    <div className="flex items-start gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                      <p><strong>Audit Trails:</strong> Track exactly where compliance evidence was found in your documents</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                      <p><strong>Source Context:</strong> View surrounding text and document sections for better understanding</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                      <p><strong>Evidence Quality:</strong> See confidence scores and quality ratings for each piece of evidence</p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
                      <p><strong>Multi-Source Support:</strong> Aggregate evidence from multiple document sections</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {results.length === 0 && !isAnalyzing && document?.processing_status === 'completed' && (
        <Card>
          <CardContent className="text-center py-8">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No Analysis Results</h3>
            <p className="text-gray-600 mb-4">
              Click &quot;Start Analysis&quot; to begin compliance assessment
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}