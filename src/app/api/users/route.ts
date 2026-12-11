import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';
import bcrypt from 'bcryptjs';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('users')
      .select('id, name, email, role, notes, is_active, branch_name, branch_code, created_at')
      .eq('is_deleted', 0)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json(data ?? []);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { name, email, password, role, notes, branch_name, branch_code } = await req.json();
    const password_hash = await bcrypt.hash(password, 12);
    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from('users')
      .insert({
        name,
        email:         email.toLowerCase(),
        password_hash,
        role:          role || 'USER',
        notes:         notes || '',
        is_active:     1,
        is_deleted:    0,
        branch_name:   branch_name || 'Main Branch',
        branch_code:   (branch_code || 'MB').toUpperCase(),
        created_at:    now,
        updated_at:    now,
      })
      .select('id, name, email, role, notes, is_active, branch_name, branch_code, created_at')
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
