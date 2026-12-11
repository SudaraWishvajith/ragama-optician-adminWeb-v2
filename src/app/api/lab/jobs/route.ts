import { NextRequest, NextResponse } from 'next/server';
import supabase from '@/lib/supabase';
import { requireLabUser, errorResponse } from '@/lib/labServer';
import { OPEN_STATUSES, STATUS_INFO, type LabStatus } from '@/lib/lab';

// GET /api/lab/jobs?scope=open|closed&branch=XX&q=text
// Open jobs: all of them. Closed jobs (collected / cancelled): the last 60 days.
export async function GET(req: NextRequest) {
  const user = await requireLabUser();
  if (user instanceof NextResponse) return user;
  try {
    const sp = req.nextUrl.searchParams;
    const scope = sp.get('scope') === 'closed' ? 'closed' : 'open';
    const branch = sp.get('branch');
    const q = (sp.get('q') || '').trim();

    let query = supabase.from('lab_jobs').select('*').eq('is_deleted', 0);
    if (scope === 'open') {
      query = query.in('status', OPEN_STATUSES);
    } else {
      const since = new Date(Date.now() - 60 * 86400000).toISOString();
      query = query.in('status', ['COLLECTED', 'CANCELLED']).gte('status_changed_at', since);
    }
    if (branch) query = query.eq('branch_code', branch);
    if (q) {
      // Strip characters that have meaning in PostgREST filter syntax
      const safe = q.replace(/[^\p{L}\p{N} \-/_+]/gu, ' ').slice(0, 60);
      query = query.or(`job_no.ilike.%${safe}%,invoice_no.ilike.%${safe}%,patient_name.ilike.%${safe}%,patient_phone.ilike.%${safe}%`);
    }
    const { data: jobs, error } = await query.order('created_at', { ascending: true }).limit(500);
    if (error) throw error;

    // Order summary per job: how many are waiting, earliest expected date, supplier names
    const ids = (jobs ?? []).map(j => j.id);
    const summary: Record<string, { waiting: number; next_expected: string | null; suppliers: string[] }> = {};
    if (ids.length) {
      const { data: orders, error: oErr } = await supabase.from('lab_job_orders')
        .select('lab_job_id, status, expected_at, supplier_name').in('lab_job_id', ids).eq('is_deleted', 0);
      if (oErr) throw oErr;
      for (const o of orders ?? []) {
        const s = (summary[o.lab_job_id] ||= { waiting: 0, next_expected: null, suppliers: [] });
        if (o.supplier_name && !s.suppliers.includes(o.supplier_name)) s.suppliers.push(o.supplier_name);
        if (o.status === 'ORDERED') {
          s.waiting++;
          if (o.expected_at && (!s.next_expected || o.expected_at < s.next_expected)) s.next_expected = o.expected_at;
        }
      }
    }

    const counts = Object.fromEntries(Object.keys(STATUS_INFO).map(s => [s, 0])) as Record<LabStatus, number>;
    for (const j of jobs ?? []) counts[j.status as LabStatus]++;

    return NextResponse.json({
      jobs: (jobs ?? []).map(j => ({ ...j, orders_summary: summary[j.id] ?? { waiting: 0, next_expected: null, suppliers: [] } })),
      counts,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
