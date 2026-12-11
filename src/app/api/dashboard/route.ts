import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';
import { format, startOfMonth, endOfMonth, startOfDay } from 'date-fns';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const today      = new Date();
    const todayStr   = format(today, 'yyyy-MM-dd');
    const monthStart = format(startOfMonth(today), 'yyyy-MM-dd');
    const monthEnd   = format(endOfMonth(today), 'yyyy-MM-dd');
    const todayStart = startOfDay(today).toISOString();

    const [
      { count: totalProducts },
      { data: allItems },
      { data: todaySales },
      { data: monthFinance },
      { data: todayFoot },
    ] = await Promise.all([
      supabase.from('items').select('*', { count: 'exact', head: true }).eq('is_deleted', 0),
      supabase.from('items').select('stock, low_stock_threshold').eq('is_deleted', 0),
      supabase.from('sales').select('total_amount').gte('created_at', todayStart),
      supabase.from('finance_entries').select('type, amount').gte('date', monthStart).lte('date', monthEnd),
      supabase.from('footfalls').select('count').eq('date', todayStr),
    ]);

    const items = allItems ?? [];
    const lowStockProducts  = items.filter((p: any) => p.stock > 0 && p.stock <= p.low_stock_threshold).length;
    const outOfStockProducts = items.filter((p: any) => p.stock === 0).length;

    const todayRevenue   = (todaySales ?? []).reduce((sum: number, s: any) => sum + (s.total_amount || 0), 0);
    const monthIncome    = (monthFinance ?? []).filter((e: any) => e.type === 'INCOME').reduce((s: number, e: any) => s + e.amount, 0);
    const monthExpense   = (monthFinance ?? []).filter((e: any) => e.type === 'EXPENSE').reduce((s: number, e: any) => s + e.amount, 0);

    return NextResponse.json({
      totalProducts:    totalProducts ?? 0,
      lowStockProducts,
      outOfStockProducts,
      todayRevenue,
      todaySalesCount:  (todaySales ?? []).length,
      monthIncome,
      monthExpense,
      monthProfit:      monthIncome - monthExpense,
      todayFootCount:   (todayFoot ?? []).reduce((sum: number, f: any) => sum + (f.count || 0), 0),
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
