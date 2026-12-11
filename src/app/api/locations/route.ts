import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data: usersData, error } = await supabase
      .from('users')
      .select('branch_code, branch_name');

    if (error) throw error;

    // Deduplicate branches
    const branchMap = new Map();
    (usersData || []).forEach(u => {
      if (u.branch_code && !branchMap.has(u.branch_code)) {
        branchMap.set(u.branch_code, { code: u.branch_code, name: u.branch_name });
      }
    });
    
    return NextResponse.json(Array.from(branchMap.values()));
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
