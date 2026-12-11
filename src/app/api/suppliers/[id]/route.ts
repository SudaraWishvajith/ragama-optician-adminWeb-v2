import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data: supplier, error } = await supabase
      .from('suppliers')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', 0)
      .single();

    if (error || !supplier) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Fetch purchases
    const { data: purchases } = await supabase
      .from('purchase_orders')
      .select('*, items:purchase_order_items(*)')
      .eq('supplier_id', id)
      .order('purchase_date', { ascending: false });

    // Fetch returns (via items)
    const { data: items } = await supabase
      .from('items')
      .select('item_id')
      .eq('supplier_id', id);
    
    const itemIds = items?.map((i: any) => i.item_id) || [];
    let returns: any[] = [];
    
    if (itemIds.length > 0) {
      const { data: retData } = await supabase
        .from('returned_products')
        .select('*')
        .in('item_id', itemIds)
        .order('created_at', { ascending: false });
      
      returns = retData || [];
    }

    return NextResponse.json({
      ...supplier,
      purchases: purchases || [],
      returns: returns.map(r => ({
        ...r,
        supplierClaimStatus: r.supplier_claim_status || 'PENDING', // Default if missing in DB
        notes: r.notes || ''
      })),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const body = await req.json();
    const { data, error } = await supabase
      .from('suppliers')
      .update({ name: body.name, contact: body.contact, email: body.email, address: body.address, notes: body.notes, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const { error } = await supabase
      .from('suppliers')
      .update({ is_deleted: 1 })
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
