import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { count, error } = await supabase
      .from('items')
      .select('*', { count: 'exact', head: true });

    if (error) throw error;

    // We start sequential numbers from 10001
    const nextSeq = (count || 0) + 10001;

    return NextResponse.json({ nextSeq });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
