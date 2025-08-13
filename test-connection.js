const { createClient } = require('@supabase/supabase-js')

console.log('Testing Supabase connection...')

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

console.log('URL:', supabaseUrl)
console.log('Key (first 20 chars):', supabaseKey ? supabaseKey.substring(0, 20) + '...' : 'MISSING')

const supabase = createClient(supabaseUrl, supabaseKey)

async function testConnection() {
  try {
    console.log('Attempting to connect...')
    const { data, error } = await supabase
      .from('cis_safeguards')
      .select('count(*)')
      .limit(1)
    
    if (error) {
      console.error('❌ Connection failed:', error)
    } else {
      console.log('✅ Connection successful!')
      console.log('Current safeguards count:', data)
    }
  } catch (err) {
    console.error('❌ Exception:', err.message)
  }
}

testConnection()