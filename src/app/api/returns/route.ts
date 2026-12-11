import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data, error } = await supabase
      .from('returned_products')
      .select('*')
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
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json();
    const { data, error } = await supabase
      .from('returned_products')
      .insert({
        item_id:     body.item_id     || body.productId || null,
        item_name:   body.item_name   || body.productName || '',
        quantity:    body.quantity,
        reason:      body.reason      || '',
        status:      body.status      || 'PENDING',
        returned_by: session.user?.name || 'Unknown',
      })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const { id, ...body } = await req.json();
    const { data, error } = await supabase
      .from('returned_products')
      .update({ status: body.status, reason: body.reason })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // If restocked, add back to items.stock
    if (body.status === 'RESTOCKED' && data?.item_id) {
      const { data: item } = await supabase.from('items').select('stock').eq('item_id', data.item_id).single();
      if (item) {
        await supabase
          .from('items')
          .update({ stock: item.stock + data.quantity, updated_at: new Date().toISOString() })
          .eq('item_id', data.item_id);
      }
    }

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
