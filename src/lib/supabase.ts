import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-key'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Database types
export interface Document {
  id: string
  filename: string
  file_path: string
  upload_date: string
  processing_status: 'pending' | 'processing' | 'completed' | 'failed'
  total_chunks: number
}

export interface TextChunk {
  id: string
  document_id: string
  chunk_text: string
  chunk_index: number
  processed: boolean
}

export interface CISSafeguard {
  id: string
  control_id: string
  control_name: string
  safeguard_id: string
  safeguard_name: string
  requirement: string
  implementation_group: number
}

export interface SafeguardMapping {
  id: string
  document_id: string
  safeguard_id: string
  status: 'Compliant' | 'Partially Compliant' | 'Not Implemented' | 'Not Applicable'
  confidence_score: number
  evidence_text: string | null
  gap_summary: string | null
  priority: 'High' | 'Medium' | 'Low'
}