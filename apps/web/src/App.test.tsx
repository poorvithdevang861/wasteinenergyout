// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from './lib/auth';
import { HomePage } from './pages/public/HomePage';
import { ReconciliationLedger } from './components/ReconciliationLedger';
import { VerificationStrip } from './components/VerificationStrip';

afterEach(cleanup);

describe('BioSetu Frontend Craft & Components', () => {
  it('renders Homepage hero with primary/secondary CTAs and no exclamation marks', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter>
            <HomePage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: /Turn your organic waste into a managed resource/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/List Your Organic Waste/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Find a Biogas Plant/i)).toBeInTheDocument();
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
