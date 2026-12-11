import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from');
    const to   = searchParams.get('to');
    const location = searchParams.get('location');

    let query = supabase
      .from('finance_entries')
      .select('*')
      .order('date', { ascending: false });

    if (from) query = query.gte('date', from);
    if (to)   query = query.lte('date', to);
    if (location && location !== 'ALL') query = query.eq('location', location);

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json(data ?? []);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const { data, error } = await supabase
      .from('finance_entries')
      .insert({
        type:        body.type,
        category:    body.category,
        amount:      body.amount,
        description: body.description || '',
        date:        body.date,
        location:    body.location || '',
        recorded_by: session.user?.name || 'Unknown',
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
