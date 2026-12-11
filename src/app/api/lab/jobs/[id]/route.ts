import { NextRequest, NextResponse } from 'next/server';
import { requireLabUser, errorResponse, getJobDetail } from '@/lib/labServer';

// GET /api/lab/jobs/:id → job, supplier orders, history, invoice summary
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireLabUser();
  if (user instanceof NextResponse) return user;
  try {
    const { id } = await params;
    return NextResponse.json(await getJobDetail(id));
  } catch (e) {
    return errorResponse(e);
  }
}
