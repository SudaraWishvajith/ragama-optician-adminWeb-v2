import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';
import { getCategoryPrefix } from '@/lib/barcode';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data, error } = await supabase
      .from('purchase_orders')
      .select('*, items:purchase_order_items(*)')
      .order('purchase_date', { ascending: false });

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
    const now = new Date().toISOString();

    const lineItems = (body.items ?? []).map((item: any) => ({
      item_name: item.productName || item.item_name,
      quantity:  Number(item.quantity),
      unit_cost: Number(item.unitCost  || item.unit_cost),
      subtotal:  Number(item.quantity) * Number(item.unitCost || item.unit_cost),
    }));
    const totalAmount = lineItems.reduce((sum: number, i: any) => sum + i.subtotal, 0);

    // Insert purchase order
    const { data: order, error: orderErr } = await supabase
      .from('purchase_orders')
      .insert({
        supplier_id:    body.supplierId || body.supplier_id || null,
        supplier_name:  body.supplierName || body.supplier_name || '',
        invoice_number: body.invoiceNumber || body.invoice_number || '',
        purchase_date:  body.purchaseDate  || body.purchase_date,
        total_amount:   totalAmount,
        status:         body.status ?? 'RECEIVED',
        notes:          body.notes ?? '',
        created_at:     now,
        updated_at:     now,
      })
      .select()
      .single();
    if (orderErr) throw orderErr;

    // Insert line items
    if (lineItems.length) {
      const rows = lineItems.map((i: any) => ({ ...i, purchase_order_id: order.id }));
      const { error: itemsErr } = await supabase.from('purchase_order_items').insert(rows);
      if (itemsErr) throw itemsErr;
    }

    // Process Inventory Updates
    const { data: branches } = await supabase.from('branches').select('id');
    const { count } = await supabase.from('items').select('*', { count: 'exact', head: true });
    let newItemsCount = 0;
    
    for (const item of (body.items ?? [])) {
      const qty = Number(item.quantity) || 0;
      if (qty <= 0) continue;

      if (item.type === 'new') {
        const category = item.category || 'Frames';
        const productCode = item.productCode || item.barcode || '';
        const seq = (count || 0) + 10001 + newItemsCount;
        newItemsCount++;
        const finalBarcode = `${getCategoryPrefix(category)}-${productCode}-${seq}`;

        const { data: newItem } = await supabase
          .from('items')
          .insert({
            name:                item.productName,
            item_code:           finalBarcode,
            category:            category,
            cost_price:          Number(item.unitCost) || 0,
            selling_price:       Number(item.sellingPrice) || 0,
            stock:               qty,
            low_stock_threshold: Number(item.lowStockThreshold) || 5,
            supplier_id:         body.supplierId || null,
            item_type:           'product',
            notes:               item.notes || '',
            is_deleted:          0
          })
          .select('item_id')
          .single();
          
        if (newItem && branches?.length) {
          const branchStockRows = branches.map((b: any) => ({
            item_id:   newItem.item_id,
            branch_id: b.id,
            stock:     0,
          }));
          await supabase.from('branch_stock').insert(branchStockRows);
        }
      } else if (item.type === 'existing' && item.itemId) {
        // Fetch current stock and update
        const { data: currentItem, error: currErr } = await supabase.from('items').select('stock').eq('item_id', item.itemId).maybeSingle();
        if (currErr) {
          console.error("Purchase API: Error fetching item stock", currErr);
          throw new Error(`Failed to fetch current stock for item: ${currErr.message}`);
        }
        
        if (currentItem) {
          const { error: updateErr } = await supabase
            .from('items')
            .update({ stock: currentItem.stock + qty })
            .eq('item_id', item.itemId);
          if (updateErr) {
            console.error("Purchase API: Error updating item stock", updateErr);
            throw new Error(`Failed to update item stock: ${updateErr.message}`);
          }
        } else {
          throw new Error(`Item ID ${item.itemId} not found in inventory.`);
        }
      }
    }

    const full = { ...order, items: lineItems };
    return NextResponse.json(full, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
