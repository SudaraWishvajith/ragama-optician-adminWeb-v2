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
    const doctorId = searchParams.get('doctorId');

    // Fetch doctors for filter dropdown
    const { data: doctors } = await supabase
      .from('doctors')
      .select('id, name')
      .eq('is_deleted', 0)
      .order('name');

    // Build the query for channels
    let channelsQuery = supabase
      .from('channels')
      .select('id, channel_id, doctor_id, channel_date, dr_charges, center_charges, total_fee')
      .eq('is_deleted', 0);

    if (startDate) channelsQuery = channelsQuery.gte('channel_date', startDate);
    if (endDate) channelsQuery = channelsQuery.lte('channel_date', endDate);
    if (doctorId && doctorId !== 'ALL') channelsQuery = channelsQuery.eq('doctor_id', doctorId);

    const { data: channels, error: channelsError } = await channelsQuery;
    if (channelsError) throw channelsError;

    // Fetch appointments for those channels
    let appointmentsCount = 0;
    let totalCharge = 0;
    let totalCenterCharge = 0;

    if (channels && channels.length > 0) {
      const channelIds = channels.map((c: any) => c.id);
      
      const { data: appointments, error: apptError } = await supabase
        .from('channel_appointments')
        .select('id, charge, channel_charges, status')
        .in('channel_id', channelIds)
        .eq('is_deleted', 0)
        .neq('status', 'Cancelled')
        .neq('status', 'Refunded');
        
      if (apptError) throw apptError;
      
      appointmentsCount = appointments?.length || 0;
      totalCharge = appointments?.reduce((sum: number, a: any) => sum + (a.charge || 0), 0) || 0;
      totalCenterCharge = appointments?.reduce((sum: number, a: any) => sum + (a.channel_charges || 0), 0) || 0;
    }

    const totalChannels = channels?.length || 0;

    return NextResponse.json({
      doctors: doctors || [],
      stats: {
        totalChannels,
        totalAppointments: appointmentsCount,
        totalAppointmentRevenue: totalCharge,
        totalCenterIncome: totalCenterCharge
      }
    });

  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
