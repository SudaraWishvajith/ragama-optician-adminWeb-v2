import { NextRequest, NextResponse } from 'next/server';
import { requireLabUser, errorResponse, runAction, LabError } from '@/lib/labServer';
import { ACTION_INFO, type LabAction } from '@/lib/lab';

// POST /api/lab/jobs/:id/actions  { action, expected_status, ...form }
// Returns the updated job detail.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireLabUser();
  if (user instanceof NextResponse) return user;
  try {
    const { id } = await params;
    const body = await req.json().catch(() => null);
    const action = body?.action as LabAction;
    if (!action || !(action in ACTION_INFO)) throw new LabError('Unknown action');
    return NextResponse.json(await runAction(id, action, body, user));
  } catch (e) {
    return errorResponse(e);
  }
}
