import dotenv from 'dotenv'
import { supabase } from '../src/lib/supabase'
import cisData from './cisv8.json'

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' })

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

export async function loadCISData() {
  console.log('Loading CIS v8 data into database...')
  
  try {
    // Test connection first
    console.log('Testing database connection...')
    const { data: testData, error: testError } = await supabase
      .from('cis_safeguards')
      .select('count(*)')
      .limit(1)
    
    if (testError) {
      console.error('Database connection failed:', testError)
      console.log('Please ensure:')
      console.log('1. Database schema has been created (run db-schema.sql in Supabase SQL Editor)')
      console.log('2. Environment variables are correct')
      console.log('3. Supabase project is accessible')
      throw testError
    }
    
    console.log('Database connection successful!')
    
    // Clear existing data
    console.log('Clearing existing data...')
    await supabase.from('cis_safeguards').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    
    console.log('Processing CIS v8 data...')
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
    
    // Insert in batches of 50 (smaller batches for better reliability)
    for (let i = 0; i < safeguards.length; i += 50) {
      const batch = safeguards.slice(i, i + 50)
      console.log(`Inserting batch ${Math.floor(i/50) + 1}/${Math.ceil(safeguards.length/50)}...`)
      
      const { error } = await supabase
        .from('cis_safeguards')
        .insert(batch)
      
      if (error) {
        console.error('Error inserting batch:', error)
        throw error
      }
    }
    
    console.log(`✅ Successfully loaded ${safeguards.length} CIS v8 safeguards`)
    return safeguards.length
  } catch (error) {
    console.error('❌ Error loading CIS data:', error)
    throw error
  }
}

// Run this script directly
if (require.main === module) {
  loadCISData()
    .then((count) => {
      console.log(`Loaded ${count} safeguards successfully`)
      process.exit(0)
    })
    .catch((error) => {
      console.error('Failed to load CIS data:', error)
      process.exit(1)
    })
}