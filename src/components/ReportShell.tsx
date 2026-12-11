'use client';
import { useEffect } from 'react';
import { format } from 'date-fns';

// Printable A4 report page. When `ready` turns true it opens the browser's
// print dialog, where the admin picks "Save as PDF".

interface Props {
  title: string;
  startDate: string | null;
  endDate: string | null;
  ready: boolean;
  error?: string;
  footerNote?: string;
  landscape?: boolean;
  children: React.ReactNode;
}

export const fmtLKR = (n: number) =>
  `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDay = (d: string) => format(new Date(d + 'T00:00:00'), 'MMM dd, yyyy');

export default function ReportShell({ title, startDate, endDate, ready, error, footerNote, landscape, children }: Props) {
  const pageWidth = landscape ? '297mm' : '210mm';
  useEffect(() => {
    if (!ready || error) return;
    // Let fonts and layout settle before the print dialog takes a snapshot.
    const t = setTimeout(() => window.print(), 500);
    return () => clearTimeout(t);
  }, [ready, error]);

  return (
    <div className="report-root">
      <style>{`
        @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 12mm; }
        html, body { background: #e2e8f0 !important; }
        .report-root { min-height: 100vh; padding: 24px 0; color: #1e293b; font-size: 13px; }
        .report-toolbar { max-width: ${pageWidth}; margin: 0 auto 16px; display: flex; justify-content: flex-end; gap: 8px; }
        .report-toolbar button { padding: 8px 16px; border-radius: 6px; border: 1px solid #cbd5e1; background: white; cursor: pointer; font-size: 13px; }
        .report-toolbar button.primary { background: #2563eb; border-color: #2563eb; color: white; }
        .report-page { max-width: ${pageWidth}; margin: 0 auto; background: white; padding: 36px 44px; box-shadow: 0 2px 12px rgba(0,0,0,.12); box-sizing: border-box; }
        .report-page table { width: 100%; border-collapse: collapse; }
        .report-page th { background: #f1f5f9; color: #475569; font-weight: 600; font-size: 12px; padding: 10px 12px; border-bottom: 2px solid #cbd5e1; }
        .report-page td { padding: 9px 12px; border-bottom: 1px solid #e2e8f0; }
        .report-page tr { break-inside: avoid; }
        .report-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 28px; }
        .report-card { padding: 14px 16px; border-radius: 8px; border: 1px solid #e2e8f0; background: #f8fafc; }
        .report-card .lbl { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: .05em; margin-bottom: 4px; }
        .report-card .val { font-size: 17px; font-weight: 700; }
        .report-section { margin: 0 0 10px; font-size: 14px; font-weight: 700; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
        @media print {
          html, body { background: white !important; }
          .report-root { padding: 0; }
          .report-toolbar { display: none; }
          .report-page { box-shadow: none; padding: 0; max-width: none; }
          * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <div className="report-toolbar">
        <button onClick={() => window.close()}>Close</button>
        <button className="primary" onClick={() => window.print()} disabled={!ready || !!error}>📄 Save as PDF</button>
      </div>

      <div className="report-page">
        <div style={{ textAlign: 'center', marginBottom: 32, borderBottom: '2px solid #e2e8f0', paddingBottom: 18 }}>
          <h1 style={{ margin: '0 0 8px', fontSize: 26, color: '#0f172a' }}>Ragama Opticians (Pvt) Ltd</h1>
          <h2 style={{ margin: '0 0 10px', fontSize: 18, color: '#475569', fontWeight: 500 }}>{title}</h2>
          <p style={{ margin: 0, color: '#64748b' }}>
            Period: {startDate ? fmtDay(startDate) : 'All Time'} to {endDate ? fmtDay(endDate) : 'Present'}
          </p>
          <p style={{ margin: '4px 0 0', color: '#94a3b8', fontSize: 11 }}>
            Generated on: {format(new Date(), 'MMM dd, yyyy hh:mm a')}
          </p>
        </div>

        {error ? (
          <p style={{ textAlign: 'center', color: '#dc2626', padding: 30 }}>⚠️ {error}</p>
        ) : !ready ? (
          <p style={{ textAlign: 'center', color: '#64748b', padding: 30 }}>Preparing report…</p>
        ) : (
          children
        )}

        <div style={{ marginTop: 44, paddingTop: 14, borderTop: '1px solid #e2e8f0', textAlign: 'center', color: '#94a3b8', fontSize: 11 }}>
          © {new Date().getFullYear()} Ragama Opticians (Pvt) Ltd. All rights reserved.{footerNote ? ` — ${footerNote}` : ''}
        </div>
      </div>
    </div>
  );
}

/** Fetch JSON from an admin API and turn 401/403 into a readable message. */
export async function fetchReportData<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (res.status === 401 || res.status === 403) throw new Error('Please sign in with an administrator account.');
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Could not load report data.');
  return data as T;
}
