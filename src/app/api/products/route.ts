import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';
import { getCategoryPrefix } from '@/lib/barcode';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(req.url);
    const search      = searchParams.get('search') || '';
    const category    = searchParams.get('category') || '';
    const supplier    = searchParams.get('supplier') || '';
    const stockStatus = searchParams.get('stockStatus') || '';

    let query = supabase
      .from('items')
      .select('*, branch_stocks:branch_stock(*, branch:branches(*))')
      .eq('is_deleted', 0);

    if (search) {
      query = query.or(`name.ilike.%${search}%,item_code.ilike.%${search}%`);
    }
    if (category) query = query.eq('category', category);
    if (supplier) query = query.eq('supplier_id', supplier);
    if (stockStatus === 'out') {
      query = query.eq('stock', 0);
    } else if (stockStatus === 'low') {
      query = query.gt('stock', 0).lte('stock', supabase.rpc as any); // handled below
    }

    const { data, error } = await query;
    if (error) throw error;

    // Apply low/in-stock filters in JS (Supabase can't compare two columns directly without rpc)
    let items = data ?? [];
    if (stockStatus === 'low') {
      items = items.filter((p: any) => p.stock > 0 && p.stock <= p.low_stock_threshold);
    } else if (stockStatus === 'in') {
      items = items.filter((p: any) => p.stock > p.low_stock_threshold);
    }

    return NextResponse.json(items);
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
    const body = await req.json();
    const now  = new Date().toISOString();

    const category = body.category || 'Frames';
    const productCode = body.productCode || body.item_code || '';
    const { count } = await supabase.from('items').select('*', { count: 'exact', head: true });
    const seq = (count || 0) + 10001;
    const finalBarcode = `${getCategoryPrefix(category)}-${productCode}-${seq}`;

    const { data: item, error } = await supabase
      .from('items')
      .insert({
        name:                body.name,
        item_code:           finalBarcode,
        category:            category,
        cost_price:          body.cost_price ?? body.costPrice ?? 0,
        selling_price:       body.selling_price ?? body.sellingPrice ?? 0,
        stock:               body.stock ?? 0,
        low_stock_threshold: body.low_stock_threshold ?? body.lowStockThreshold ?? 5,
        supplier_id:         body.supplier_id || body.supplierId || null,
        item_type:           body.itemType || body.item_type || 'product',
        notes:               body.notes || '',
        is_deleted:          0
      })
      .select('*')
      .single();

    if (error) throw error;

    // Seed branch_stock rows for all branches
    const { data: branches } = await supabase.from('branches').select('id');
    if (branches?.length) {
      const branchStockRows = branches.map((b: any) => ({
        item_id:   item.item_id,
        branch_id: b.id,
        stock:     0,
      }));
      await supabase.from('branch_stock').insert(branchStockRows).select();
    }

    return NextResponse.json(item, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
