import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { VerificationStrip } from './VerificationStrip';
import { useAuth } from '../lib/auth';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export function AppShell({
  title,
  groups,
  children,
}: {
  title: string;
  groups: NavGroup[];
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex h-10 items-center px-2">
          <Link to="/">
            <BrandMark dark />
          </Link>
        </div>

        <div className="mt-4">
          {groups.map((group, gi) => (
            <div key={group.label} className={gi === 0 ? '' : 'mt-6'}>
              <div className="mb-2 px-2 text-[12px] font-medium text-[#737373]">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={() => setDrawerOpen(false)}
                      className={({ isActive }) =>
                        `flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition-ui ${
                          isActive
                            ? 'bg-[#f4f4f5] font-medium text-[#171717] shadow-[inset_0_0_0_1px_rgba(23,23,23,0.08)]'
                            : 'text-[#525252] hover:bg-[#f4f4f5]/60 hover:text-[#171717]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#737373]" strokeWidth={1.5} />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-black/[0.08] pt-4">
        <div className="px-2">
          <div className="truncate text-[13px] font-medium text-[#171717]">
            {user?.organizationName}
          </div>
          <div className="truncate text-[12px] text-[#737373]">
            {user?.fullName} · {user?.city}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-3 flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[14px] text-[#525252] transition-ui hover:bg-[#f4f4f5] hover:text-[#171717]"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#737373]" strokeWidth={1.5} />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#fafafa] text-[#171717] flex">
      <aside className="hidden w-60 shrink-0 border-r border-black/[0.08] bg-[#ffffff] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/25"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white border-r border-black/[0.08] h-full overflow-y-auto">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[#525252] hover:bg-[#f4f4f5]"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-black/[0.08] bg-[#ffffff]/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black/[0.09] text-[#525252] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <h1 className="truncate text-[16px] font-medium text-[#171717]">{title}</h1>
          </div>

          {user && (
            <div className="hidden shrink-0 sm:block">
              <VerificationStrip
                status={user.verificationStatus}
                badges={user.badges}
                compact
              />
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
