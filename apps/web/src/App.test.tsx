// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from './lib/auth';
import { LoginPage } from './pages/public/AuthPages';
import { ReconciliationLedger } from './components/ReconciliationLedger';
import { VerificationStrip } from './components/VerificationStrip';

afterEach(cleanup);

describe('WasteInEnergyOut Frontend Craft & Components', () => {
  it('renders clean Login screen at root entry without pre-login landing page clutter', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('WasteInEnergyOut')).toBeInTheDocument();
    expect(container.textContent).not.toContain('!');
  });

  it('renders ReconciliationLedger with physical discrepancy separated from quality rejection', () => {
    render(
      <ReconciliationLedger
        declaredKg={1000}
        pickupKg={990}
        receivingKg={980}
        acceptedKg={900}
        rejectedKg={80}
        physicalDiscrepancyKg={20}
      />,
    );
    expect(screen.getByText('1,000 kg')).toBeInTheDocument();
    expect(screen.getByText('900 kg')).toBeInTheDocument();
    expect(screen.getByText('80 kg')).toBeInTheDocument();
    expect(screen.getByText('20 kg')).toBeInTheDocument();
  });

  it('renders granular VerificationStrip checks', () => {
    render(
      <VerificationStrip
        status="VERIFIED"
        badges={[{ badge: 'CONTACT_VERIFIED' }, { badge: 'BUSINESS_VERIFIED' }]}
      />,
    );
    expect(screen.getByText('Contact')).toBeInTheDocument();
    expect(screen.getByText('Business')).toBeInTheDocument();
    expect(screen.getByText('Regulatory')).toBeInTheDocument();
  });
});
