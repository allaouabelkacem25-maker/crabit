import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL     = 'https://kduxypzntettakyfpqqo.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtkdXh5cHpudGV0dGFreWZwcXFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkwNDY1MjMsImV4cCI6MjA5NDYyMjUyM30.VaCZs-XFSJqpRoNGwPpgx458VCR4lp56I8iEyqnZMVY';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession:    true,
    autoRefreshToken:  true,
    detectSessionInUrl: true,
    storageKey:        'rabbitrypro_session',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
  global: {
    headers: {
      'x-app-name': 'RabbitryPro',
    },
  },
});
