import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Phone, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from '../lib/auth';

const NAV_LINKS = [
  { to: '/how-it-works', label: 'How it works' },
  { to: '/suitable-waste', label: 'Suitable waste' },
  { to: '/for-businesses', label: 'For businesses' },
  { to: '/trust-and-verification', label: 'Trust' },
  { to: '/plants', label: 'Biogas plants' },
  { to: '/faq', label: 'FAQ' },
  { to: '/contact', label: 'Contact' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user } = useAuth();

  const dashboardPath =
    user?.orgType === 'PLANT'
      ? '/plant'
      : user?.orgType === 'PLATFORM'
        ? '/admin'
        : '/supplier';

  return (
    <div className="min-h-screen bg-[#f7f4ee] text-[#1f1b16] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-black/10 bg-[#f7f4ee]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden items-center gap-6 lg:flex">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `text-[14px] transition-ui ${
                    isActive ? 'font-medium text-[#1f1b16]' : 'text-[#5e554a] hover:text-[#1f1b16]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-4 lg:flex">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex h-9 items-center rounded-lg bg-[#2f5d3a] px-4 text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e]"
              >
                Open dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="text-[14px] font-medium text-[#5e554a] transition-ui hover:text-[#1f1b16]"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex h-9 items-center rounded-lg bg-[#2f5d3a] px-4 text-[14px] font-medium text-white transition-ui hover:bg-[#254b2e]"
                >
                  List Your Organic Waste
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 bg-[#fdfbf7] text-[#1f1b16] lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Menu className="h-4 w-4" strokeWidth={1.5} />}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-black/10 bg-[#fdfbf7] px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-2">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-[14px] text-[#1f1b16] hover:bg-[#efe9df]"
                >
                  {link.label}
                </Link>
              ))}
              <div className="mt-2 flex items-center gap-3 border-t border-black/10 pt-3">
                <Link
                  to={user ? dashboardPath : '/login'}
                  onClick={() => setMenuOpen(false)}
                  className="text-[14px] font-medium text-[#1f1b16]"
                >
                  {user ? 'Open dashboard' : 'Log in'}
                </Link>
                {!user && (
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex h-9 items-center rounded-lg bg-[#2f5d3a] px-4 text-[14px] font-medium text-white"
                  >
                    List Your Organic Waste
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-black/10 bg-[#fdfbf7]">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandMark />
            <p className="mt-3 max-w-md text-[14px] leading-6 text-[#5e554a]">
              Supplier-first B2B marketplace connecting Pune and PCMC organic waste generators with verified commercial biogas and CBG plants.
            </p>
            <p className="mt-3 text-[12px] leading-5 text-[#7b7266]">
              Acceptance, pricing, and collection depend on plant feedstock criteria, material quality, batch quantity, distance, and capacity.
            </p>
          </div>

          <div>
            <div className="text-[13px] font-medium text-[#1f1b16]">Education &amp; Trust</div>
            <ul className="mt-3 space-y-2 text-[14px] text-[#5e554a]">
              <li><Link to="/what-happens-to-waste" className="hover:text-[#1f1b16]">What happens to waste</Link></li>
              <li><Link to="/suitable-waste" className="hover:text-[#1f1b16]">Suitability guide</Link></li>
              <li><Link to="/trust-and-verification" className="hover:text-[#1f1b16]">Verification &amp; proof</Link></li>
              <li><Link to="/plant/login" className="hover:text-[#1f1b16]">Biogas plant portal</Link></li>
              <li><Link to="/register/plant" className="hover:text-[#1f1b16]">Register a biogas plant</Link></li>
            </ul>
          </div>

          <div>
            <div className="text-[13px] font-medium text-[#1f1b16]">Pune / PCMC Support Desk</div>
            <div className="mt-3 space-y-2 text-[14px] text-[#5e554a]">
              <div className="flex items-center gap-2 font-mono-tabular text-[13px]">
                <Phone className="h-4 w-4 text-[#7b7266]" strokeWidth={1.5} />
                +91 20 6700 1100
              </div>
              <Link to="/contact" className="block text-[#2f5d3a] font-medium hover:underline">
                Request callback or WhatsApp support
              </Link>
              <Link to="/faq" className="block hover:text-[#1f1b16]">Frequently asked questions</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
