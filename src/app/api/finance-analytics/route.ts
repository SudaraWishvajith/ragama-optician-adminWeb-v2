import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const location = searchParams.get('location');

    let query = supabase.from('finance_entries').select('type, amount').eq('is_deleted', false);

    if (startDate) {
      query = query.gte('date', startDate);
    }
    if (endDate) {
      query = query.lte('date', endDate);
    }
    if (location && location !== 'ALL') {
      query = query.eq('location', location);
    }

    const { data: entries, error } = await query;

    if (error) throw error;

    let totalIncome = 0;
    let totalExpense = 0;

    (entries || []).forEach(entry => {
      if (entry.type === 'INCOME') totalIncome += Number(entry.amount);
      if (entry.type === 'EXPENSE') totalExpense += Number(entry.amount);
    });

    const netProfit = totalIncome - totalExpense;

    // Fetch distinct branch details from users table
    const { data: usersData } = await supabase
      .from('users')
      .select('branch_code, branch_name');

    // Deduplicate branches
    const branchMap = new Map();
    (usersData || []).forEach(u => {
      if (u.branch_code && !branchMap.has(u.branch_code)) {
        branchMap.set(u.branch_code, { code: u.branch_code, name: u.branch_name });
      }
    });
    const locations = Array.from(branchMap.values());

    return NextResponse.json({
      stats: {
        totalIncome,
        totalExpense,
        netProfit,
      },
      locations: locations || []
    });

  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
