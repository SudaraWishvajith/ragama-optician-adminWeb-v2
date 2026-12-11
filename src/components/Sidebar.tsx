'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';

const nav = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Inventory', href: '/inventory', icon: '📦' },
  { label: 'Suppliers', href: '/suppliers', icon: '🏭' },
  { label: 'Foot Count', href: '/foot-count', icon: '👣' },
  { label: 'Finance', href: '/finance', icon: '💰' },
  { label: 'Invoice Profit', href: '/invoice-profit', icon: '🧮' },
  { label: 'Staff', href: '/staff', icon: '👤' },
  { label: 'Staff Sales', href: '/staff-sales', icon: '📈' },
  { label: 'Lab Jobs', href: '/lab', icon: '🔬' },
  { label: 'Users', href: '/users', icon: '👥' },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = (session?.user as any)?.role;
  const initials = session?.user?.name?.charAt(0)?.toUpperCase() ?? '?';

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      {/* Mobile close button */}
      <button className="sidebar-close-btn" onClick={onClose} style={{ display: 'none' }}>✕</button>
      
      {/* Logo */}
      <div className="sidebar-logo">
        <Image
          src="/logo.png"
          alt="Ragama Opticians"
          width={180}
          height={60}
          style={{ width: '100%', maxWidth: 180, height: 'auto', objectFit: 'contain' }}
          priority
        />
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        <div className="nav-section">
          <div className="nav-section-label">
            Admin Panel
          </div>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item ${pathname === item.href || pathname.startsWith(item.href + '/') ? 'active' : ''}`}
              onClick={() => {
                if (onClose) onClose();
              }}
            >
              <span style={{ fontSize: '1rem' }}>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>
      </nav>

      {/* User footer */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="sidebar-avatar">{initials}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              className="sidebar-user-name"
              style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
            >
              {session?.user?.name}
            </div>
            <div className="sidebar-user-role">{role}</div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: '/login' })}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', fontSize: '1rem', padding: '4px',
              borderRadius: 6, transition: 'color 0.2s',
            }}
            title="Sign out"
          >
            🚪
          </button>
        </div>
      </div>
    </aside>
  );
}
