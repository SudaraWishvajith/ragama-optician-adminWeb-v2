'use client';
import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Sidebar from './Sidebar';

interface Props {
  children: React.ReactNode;
}

export default function AppLayout({ children }: Props) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = (session?.user as any)?.role;

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    } else if (status === 'authenticated' && role !== 'ADMIN') {
      // Admin portal: any non-admin session is signed out.
      signOut({ callbackUrl: '/login' });
    }
  }, [status, role, router]);

  if (status === 'loading') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div className="spinner" />
      </div>
    );
  }

  if (!session || role !== 'ADMIN') return null;

  return (
    <div className="app-layout">
      {/* Mobile Header Overlay Button */}
      <button 
        className="mobile-menu-btn" 
        onClick={() => setSidebarOpen(true)}
        style={{
          position: 'fixed', top: 12, left: 16, zIndex: 99, 
          background: 'var(--accent)', color: 'white', border: 'none', 
          borderRadius: 8, padding: '8px 12px', cursor: 'pointer',
          boxShadow: 'var(--shadow-card)', fontSize: '1.2rem',
          display: 'none'
        }}
      >
        ☰
      </button>

      {/* Backdrop for mobile */}
      {sidebarOpen && (
        <div 
          className="sidebar-backdrop d-md-none"
          onClick={() => setSidebarOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 99 }}
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="main-content">{children}</main>
    </div>
  );
}
