import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Shield, ArrowLeft, Home } from 'lucide-react'
import ResultsDashboard from '@/components/results-dashboard'

interface ResultsPageProps {
  params: Promise<{
    id: string
  }>
}

export default async function ResultsPage({ params }: ResultsPageProps) {
  const { id } = await params
  
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-blue-600" />
            <h1 className="text-2xl font-bold text-gray-900">
              ComplianceMap AI - Results
            </h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href="/upload">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Upload Another
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/">
                <Home className="mr-2 h-4 w-4" />
                Home
              </Link>
            </Button>
          </div>
        </div>

        {/* Results Dashboard */}
        <ResultsDashboard documentId={id} />
      </div>
    </div>
  )
}