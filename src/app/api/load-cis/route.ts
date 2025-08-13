import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import cisData from '../../../../data/cisv8.json'

interface CISControl {
  name: string
  ref_code: string
  subcontrols: {
    name: string
    description: string
    ref_code: string
    implementation_group: number
  }[]
}

export async function POST() {
  try {
    console.log('Loading CIS v8 data into database...')
    
    // Test connection first
    const { error: testError } = await supabase
      .from('cis_safeguards')
      .select('*', { count: 'exact', head: true })
    
    if (testError) {
      console.error('Database connection failed:', testError)
      return NextResponse.json(
        { 
          error: 'Database connection failed', 
          details: testError,
          suggestion: 'Check if RLS is disabled on cis_safeguards table'
        }, 
        { status: 500 }
      )
    }
    
    console.log('Database connection successful!')
    
    // Clear existing data
    await supabase.from('cis_safeguards').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    
    // Process CIS data
    const safeguards = []
    
    for (const control of cisData as CISControl[]) {
      for (const subcontrol of control.subcontrols) {
        safeguards.push({
          control_id: control.ref_code,
          control_name: control.name,
          safeguard_id: subcontrol.ref_code,
          safeguard_name: subcontrol.name,
          requirement: subcontrol.description,
          implementation_group: subcontrol.implementation_group
        })
      }
    }
    
    console.log(`Found ${safeguards.length} safeguards to insert`)
    
    // Insert in batches of 50
    for (let i = 0; i < safeguards.length; i += 50) {
      const batch = safeguards.slice(i, i + 50)
      const { error } = await supabase
        .from('cis_safeguards')
        .insert(batch)
      
      if (error) {
        console.error('Error inserting batch:', error)
        return NextResponse.json(
          { 
            error: 'Failed to insert safeguards', 
            details: error,
            processed: i,
            total: safeguards.length
          }, 
          { status: 500 }
        )
      }
    }
    
    return NextResponse.json({
      success: true,
      message: `Successfully loaded ${safeguards.length} CIS v8 safeguards`,
      count: safeguards.length
    })
    
  } catch (error) {
    console.error('Error loading CIS data:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error }, 
      { status: 500 }
    )
  }
}