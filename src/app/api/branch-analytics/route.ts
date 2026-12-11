import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';
import { startOfMonth, endOfMonth, format } from 'date-fns';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get('startDate') || format(startOfMonth(new Date()), 'yyyy-MM-dd');
    const endDate   = searchParams.get('endDate') || format(endOfMonth(new Date()), 'yyyy-MM-dd');

    // Fetch invoices in date range
    const { data: invoices, error } = await supabase
      .from('invoices')
      .select('branch_code, payable_amount, invoice_no')
      .gte('invoice_date', startDate)
      .lte('invoice_date', endDate)
      .eq('is_deleted', 0);

    if (error) throw error;

    // Group by branch_code
    const branchMap: Record<string, { branch_code: string; total_sales: number; invoice_count: number }> = {};
    for (const inv of invoices ?? []) {
      const bc = inv.branch_code || 'Unknown';
      if (!branchMap[bc]) {
        branchMap[bc] = { branch_code: bc, total_sales: 0, invoice_count: 0 };
      }
      branchMap[bc].total_sales += Number(inv.payable_amount) || 0;
      branchMap[bc].invoice_count += 1;
    }

    const stats = Object.values(branchMap).sort((a, b) => b.total_sales - a.total_sales);

    return NextResponse.json({ stats });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
