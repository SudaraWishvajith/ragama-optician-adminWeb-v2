import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  console.log('Seeding initial admin user to Supabase...');
  
  const email = 'admin@eyecare.com';
  const password = 'admin123';
  
  // Check if user already exists
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .single();
    
  if (existingUser) {
    console.log('✅ Admin user already exists (admin@eyecare.com). Try logging in.');
    return;
  }

  const password_hash = await bcrypt.hash(password, 12);
  const now = new Date().toISOString();
  
  const { data, error } = await supabase
    .from('users')
    .insert({
      name: 'System Admin',
      email: email,
      password_hash: password_hash,
      role: 'ADMIN',
      notes: 'Initial admin seeded via script',
      is_active: 1,
      is_deleted: 0,
      created_at: now,
      updated_at: now,
    })
    .select()
    .single();

  if (error) {
    console.error('❌ Error creating admin user:', error.message);
  } else {
    console.log('✅ Admin user seeded successfully!');
    console.log('-----------------------------------');
    console.log('Email:    ', email);
    console.log('Password: ', password);
    console.log('-----------------------------------');
  }
}

main();
