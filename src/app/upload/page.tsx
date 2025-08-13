import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import UploadDropzone from '@/components/upload-dropzone'
import { ArrowLeft, Shield } from 'lucide-react'

export default function UploadPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">
              ComplianceMap AI
            </h1>
          </div>
          <Button variant="outline" asChild>
            <Link href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>

        {/* Upload Section */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="text-center text-2xl">
              Upload Compliance Documents
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-gray-600 mb-6">
              Upload compliance documents (PDF, DOCX, XLSX, TXT, MD) containing your organization&apos;s evidence. 
              Our AI will analyze them against your selected security frameworks. Multiple files supported.
            </p>
            <UploadDropzone />
          </CardContent>
        </Card>

        {/* Instructions */}
        <Card>
          <CardHeader>
            <CardTitle>Upload Guidelines</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold mb-2 text-green-700">✓ Best Practices</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Policy documents and procedure manuals (PDF, DOCX)</li>
                  <li>• Security assessments and audit reports (PDF, DOCX)</li>
                  <li>• Configuration documentation (TXT, MD)</li>
                  <li>• Spreadsheet reports and inventories (XLSX)</li>
                  <li>• Multiple file uploads supported</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-2 text-red-700">✗ Limitations</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Maximum file size: 10MB per file</li>
                  <li>• Supported formats: PDF, DOCX, XLSX, TXT, MD</li>
                  <li>• PDF text must be selectable (not scanned images)</li>
                  <li>• Framework selection available during analysis</li>
                  <li>• Processing time varies by file count and size</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}