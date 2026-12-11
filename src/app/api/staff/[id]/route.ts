import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import supabase from '@/lib/supabase';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    if (!session || (session.user as any)?.role !== 'ADMIN') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data, error } = await supabase
      .from('staff')
      .select('*')
      .eq('id', id)
      .eq('is_deleted', 0)
      .single();

    if (error || !data) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(data);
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
      .from('staff')
      .update({
        reg_date: body.reg_date || null,
        status: body.status || 'Active',
        epf_or_casual: body.epf_or_casual || null,
        epf_no: body.epf_no || null,
        full_name: body.full_name,
        short_name: body.short_name || null,
        address: body.address || null,
        id_no: body.id_no || null,
        contact_no: body.contact_no || null,
        civil_status: body.civil_status || null,
        sex: body.sex || null,
        staff_group: body.staff_group || null,
        branch_code: body.branch_code || null,
        pay_sheet_order_no: body.pay_sheet_order_no || null,
        designation: body.designation || null,
        basic_salary: Number(body.basic_salary) || 0,
        incentive: Number(body.incentive) || 0,
        budgetary_allowance: Number(body.budgetary_allowance) || 0,
        allowance: Number(body.allowance) || 0,
        target_allowance: Number(body.target_allowance) || 0,
        outdoor_commission: Number(body.outdoor_commission) || 0,
        other: Number(body.other) || 0,
        ot_rate: Number(body.ot_rate) || 0,
        monthly_sales_target: Number(body.monthly_sales_target) || 0,
        pay_mode: body.pay_mode || 'Cash',
        updated_at: new Date().toISOString(),
      })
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
      .from('staff')
      .update({ is_deleted: 1 })
      .eq('id', id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
