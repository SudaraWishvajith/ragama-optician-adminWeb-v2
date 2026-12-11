import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const year  = parseInt(searchParams.get('year')  || String(new Date().getFullYear()), 10);
    const month = parseInt(searchParams.get('month') || String(new Date().getMonth() + 1), 10);

    // Build date range
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate   = new Date(year, month, 0).toISOString().split('T')[0]; // last day of month

    // Fetch all invoices in the period that have an issued_by
    const { data: invoices, error } = await supabase
      .from('invoices')
      .select('issued_by, payable_amount, paid_amount, due_balance, invoice_date, invoice_no')
      .gte('invoice_date', startDate)
      .lte('invoice_date', endDate)
      .eq('is_deleted', 0)
      .not('issued_by', 'is', null)
      .neq('issued_by', '');

    if (error) throw error;

    // Fetch all active staff to get targets
    const { data: staffList, error: staffError } = await supabase
      .from('staff')
      .select('full_name, monthly_sales_target')
      .eq('is_deleted', 0);

    const targetMap: Record<string, number> = {};
    if (!staffError && staffList) {
      staffList.forEach(s => {
        targetMap[s.full_name] = Number(s.monthly_sales_target) || 0;
      });
    }

    // Group by issued_by
    const staffMap: Record<string, {
      staff_name: string;
      invoice_count: number;
      total_payable: number;
      total_paid: number;
      total_due: number;
      monthly_sales_target: number;
    }> = {};

    for (const inv of invoices ?? []) {
      const name = inv.issued_by;
      if (!staffMap[name]) {
        staffMap[name] = { 
          staff_name: name, 
          invoice_count: 0, 
          total_payable: 0, 
          total_paid: 0, 
          total_due: 0,
          monthly_sales_target: targetMap[name] || 0
        };
      }
      staffMap[name].invoice_count    += 1;
      staffMap[name].total_payable    += Number(inv.payable_amount) || 0;
      staffMap[name].total_paid       += Number(inv.paid_amount) || 0;
      staffMap[name].total_due        += Number(inv.due_balance) || 0;
    }

    const summary = Object.values(staffMap).sort((a, b) => b.total_payable - a.total_payable);

    const grand = summary.reduce(
      (acc, r) => {
        acc.invoice_count  += r.invoice_count;
        acc.total_payable  += r.total_payable;
        acc.total_paid     += r.total_paid;
        acc.total_due      += r.total_due;
        acc.monthly_sales_target += r.monthly_sales_target;
        return acc;
      },
      { invoice_count: 0, total_payable: 0, total_paid: 0, total_due: 0, monthly_sales_target: 0 }
    );

    return NextResponse.json({ summary, grand, year, month, startDate, endDate });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
