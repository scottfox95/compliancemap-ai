import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Upload, FileText, BarChart3, Shield } from 'lucide-react'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-16">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="flex items-center justify-center mb-6">
            <Shield className="h-12 w-12 text-blue-600 mr-3" />
            <h1 className="text-4xl font-bold text-gray-900">
              ComplianceMap AI
            </h1>
          </div>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Automatically map your compliance evidence to multiple security frameworks using AI. 
            Upload PDF documents and get instant insights into your security posture across NIST, ISO 27001, SOC 2, HIPAA, and more.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="px-8">
              <Link href="/upload">
                <Upload className="mr-2 h-5 w-5" />
                Upload Document
              </Link>
            </Button>
            <Button variant="outline" size="lg" className="px-8">
              <Link href="#features">
                Learn More
              </Link>
            </Button>
          </div>
        </div>

        {/* Features Section */}
        <div id="features" className="grid md:grid-cols-3 gap-8 mb-16">
          <Card className="text-center">
            <CardHeader>
              <FileText className="h-12 w-12 text-blue-600 mx-auto mb-4" />
              <CardTitle>Document Processing</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Upload PDF compliance documents. Our system extracts and analyzes 
                text content automatically.
              </p>
            </CardContent>
          </Card>

          <Card className="text-center">
            <CardHeader>
              <Shield className="h-12 w-12 text-green-600 mx-auto mb-4" />
              <CardTitle>Multi-Framework Mapping</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                AI-powered mapping to multiple security frameworks including 
                NIST CSF, ISO 27001, SOC 2, HIPAA, and CIS Controls.
              </p>
            </CardContent>
          </Card>

          <Card className="text-center">
            <CardHeader>
              <BarChart3 className="h-12 w-12 text-purple-600 mx-auto mb-4" />
              <CardTitle>Compliance Dashboard</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-600">
                Visual dashboard showing compliance status with color-coded 
                results and actionable insights.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Frameworks Info */}
        <Card className="mb-16">
          <CardHeader>
            <CardTitle className="text-2xl text-center">
              Supported Compliance Frameworks
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-gray-600 mb-6 max-w-4xl mx-auto">
              ComplianceMap AI supports multiple industry-leading security and compliance frameworks. 
              Choose from a comprehensive library of standards to match your organization's requirements.
            </p>
            <div className="grid md:grid-cols-3 gap-6 text-sm">
              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-semibold text-blue-900 mb-2">NIST Frameworks</h4>
                <p className="text-blue-700">
                  NIST Cybersecurity Framework v2.0 and NIST 800-53 federal controls
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <h4 className="font-semibold text-green-900 mb-2">International Standards</h4>
                <p className="text-green-700">
                  ISO 27001:2022 and CIS Critical Security Controls v8
                </p>
              </div>
              <div className="bg-purple-50 p-4 rounded-lg">
                <h4 className="font-semibold text-purple-900 mb-2">Industry Specific</h4>
                <p className="text-purple-700">
                  SOC 2 Type II and HIPAA Security Rule for specialized compliance
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Getting Started */}
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl text-center">
              Getting Started
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-4 gap-6 text-center">
              <div>
                <div className="bg-blue-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                  <span className="text-blue-600 font-bold">1</span>
                </div>
                <h4 className="font-semibold mb-2">Upload PDF</h4>
                <p className="text-sm text-gray-600">
                  Upload your compliance evidence document (max 10MB)
                </p>
              </div>
              <div>
                <div className="bg-green-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                  <span className="text-green-600 font-bold">2</span>
                </div>
                <h4 className="font-semibold mb-2">AI Analysis</h4>
                <p className="text-sm text-gray-600">
                  Our AI analyzes content against your selected compliance frameworks
                </p>
              </div>
              <div>
                <div className="bg-purple-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                  <span className="text-purple-600 font-bold">3</span>
                </div>
                <h4 className="font-semibold mb-2">Review Results</h4>
                <p className="text-sm text-gray-600">
                  Get detailed compliance mapping with confidence scores
                </p>
              </div>
              <div>
                <div className="bg-orange-100 rounded-full w-12 h-12 flex items-center justify-center mx-auto mb-3">
                  <span className="text-orange-600 font-bold">4</span>
                </div>
                <h4 className="font-semibold mb-2">Take Action</h4>
                <p className="text-sm text-gray-600">
                  Address gaps and improve your security posture
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
