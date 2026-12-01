// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './lib/auth';
import { LoginPage } from './pages/public/AuthPages';
import {
  SupplierCollectionsPage,
  SupplierDiscoverPlantsPage,
  SupplierListingsPage,
  SupplierOffersPage,
  SupplierOverviewPage,
  SupplierTransactionsPage,
} from './pages/supplier/SupplierPages';
import { PlantDeliveriesInspectionPage } from './pages/plant/PlantPages';
import { PhotoUploadControl } from './components/PhotoUploadControl';
import {
  PlantEnergyInfographic,
  SupplierSupplyInfographic,
} from './components/FeedstockInfographics';
import { ReconciliationLedger } from './components/ReconciliationLedger';
import { SelectField } from './components/SelectField';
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

  it('supports selecting options via reusable SelectField and rendering PhotoUploadControl', () => {
    const onChange = vi.fn();
    render(
      <div>
        <SelectField
          label="Locality"
          value="Indiranagar"
          onChange={onChange}
          options={[
            { value: 'Indiranagar', label: 'Indiranagar' },
            { value: 'Koramangala', label: 'Koramangala' },
          ]}
        />
        <PhotoUploadControl
          variant="dropzone"
          label="Attach waste batch photo"
          onSelectFile={vi.fn()}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Locality/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Koramangala' }));
    expect(onChange).toHaveBeenCalledWith('Koramangala');
    expect(screen.getByText('Attach waste batch photo')).toBeInTheDocument();
  });

  it('renders SupplierSupplyInfographic with declared vs accepted kg and category breakdown', () => {
    const { container } = render(
      <SupplierSupplyInfographic
        data={{
          activeListings: 3,
          availableQuantityKg: 1450,
          openOffers: 2,
          activeAgreements: 2,
          upcomingCollections: 1,
          recentlyAcceptedKg: 1750,
          pendingSettlementInr: 5600,
          supplyPipeline: {
            declaredKg: 2000,
            pickupKg: 1960,
            receivingKg: 1920,
            acceptedKg: 1750,
            rejectedKg: 170,
            physicalDiscrepancyKg: -40,
          },
          suppliedByCategory: [
            {
              categoryName: 'Food & Kitchen Waste',
              slug: 'food-kitchen-waste',
              deliveriesCount: 2,
              declaredKg: 2000,
              acceptedKg: 1750,
              rejectedKg: 170,
            },
          ],
          supplySeries: [
            {
              orderNumber: 'ORD-BLR-101',
              plantName: 'Peenya Biogas Plant',
              deliveredAt: '2026-12-01T10:00:00Z',
              declaredKg: 2000,
              acceptedKg: 1750,
              rejectedKg: 170,
            },
          ],
        }}
      />,
    );

    expect(container.textContent).not.toContain('!');
    expect(screen.getByText(/Food & Kitchen Waste/)).toBeInTheDocument();
    expect(screen.getByText(/ORD-BLR-101/)).toBeInTheDocument();
    expect(screen.getAllByText(/2,000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/1,750/).length).toBeGreaterThanOrEqual(1);
  });

  it('renders PlantEnergyInfographic with received kg, biogas m3, CBG kg, and kWh energy output', () => {
    const { container } = render(
      <PlantEnergyInfographic
        data={{
          activeRequirements: 2,
          activeSuppliers: 4,
          pendingOffers: 1,
          upcomingDeliveries: 2,
          acceptedInventoryKg: 2500,
          pendingPayablesInr: 8200,
          energySummary: {
            totalAcceptedKg: 2500,
            estimatedBiogasM3: 275,
            estimatedCbgKg: 110,
            estimatedEnergyKwh: 1650,
          },
          intakeByCategory: [
            {
              categoryName: 'Food & Kitchen Waste',
              slug: 'food-kitchen-waste',
              deliveriesCount: 3,
              acceptedKg: 2500,
              biogasM3PerKg: 0.11,
              estimatedBiogasM3: 275,
              estimatedCbgKg: 110,
              estimatedEnergyKwh: 1650,
            },
          ],
          intakeSeries: [
            {
              orderNumber: 'ORD-BLR-202',
              supplierName: 'Koramangala Kitchens',
              categoryName: 'Food & Kitchen Waste',
              recordedAt: '2026-12-01T11:00:00Z',
              acceptedKg: 2500,
              estimatedBiogasM3: 275,
              estimatedCbgKg: 110,
              estimatedEnergyKwh: 1650,
            },
          ],
        }}
      />,
    );

    expect(container.textContent).not.toContain('!');
    expect(container.textContent?.toLowerCase()).not.toContain('feedstock');
    expect(screen.getByText(/Food & Kitchen Waste/)).toBeInTheDocument();
    expect(screen.getByText(/ORD-BLR-202/)).toBeInTheDocument();
    expect(screen.getByText('Gas cylinders saved')).toBeInTheDocument();
    expect(screen.getByText('Net money saved')).toBeInTheDocument();
    expect(screen.getAllByText(/2,500/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/275/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/110/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/1,650/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/5\.4/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/9,659/).length).toBeGreaterThanOrEqual(1);
  });

  it('streamlines Waste Provider sidebar without Organization tabs, duplicate My Listings, or feedstock jargon', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/supplier']}>
            <SupplierOverviewPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    const myWasteLink = screen.getByRole('link', { name: 'My Waste' });
    expect(myWasteLink).toHaveAttribute('href', '/supplier/listings');
    expect(screen.queryByRole('link', { name: 'My Listings' })).not.toBeInTheDocument();
    expect(screen.queryByText('Organization')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Trust & Verification' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Referrals' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Support & Disputes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Business Settings' })).not.toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('feedstock');
  });

  it('displays Organic Waste Preparation Guide before listing form, then unlocks plain controls and Help link', () => {
    window.localStorage.clear();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/supplier/listings']}>
            <SupplierListingsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(container.textContent).not.toContain('!');
    expect(screen.getByText('Organic Waste Preparation Guide')).toBeInTheDocument();
    expect(screen.getByText('Suitable organic waste examples')).toBeInTheDocument();
    expect(screen.getByText('Unsuitable items to keep separate')).toBeInTheDocument();
    expect(screen.getByText(/Currently have mixed waste\?/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Final acceptance depends on the receiving plant's feedstock requirements and inspection/i),
    ).toBeInTheDocument();

    const continueButtons = screen.getAllByRole('button', { name: /Continue to List Waste/i });
    expect(continueButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(continueButtons[0]);

    expect(screen.getByText('Pricing preference')).toBeInTheDocument();
    expect(screen.getByText('Collecting')).toBeInTheDocument();
    expect(screen.getByText('Choose locality')).toBeInTheDocument();
    expect(
      screen.getByText('Known contamination or mixed waste (optional)'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Disposal fee/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Commercial preference/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Collection preference/i)).not.toBeInTheDocument();

    const helpBtn = screen.getByRole('button', { name: /Preparation guide/i });
    fireEvent.click(helpBtn);
    expect(screen.getByText('Organic Waste Preparation Guide')).toBeInTheDocument();

    cleanup();

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/supplier/plants']}>
            <SupplierDiscoverPlantsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Choose locality')).toBeInTheDocument();
    expect(screen.queryByText(/Max distance/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Match score/i)).not.toBeInTheDocument();

    const links = screen.getAllByRole('link').map((el) => el.textContent);
    const matchIdx = links.indexOf('Find Biogas Consumers');
    const colIdx = links.indexOf('Collections');
    expect(matchIdx).toBeGreaterThan(-1);
    expect(colIdx).toBeGreaterThan(matchIdx);
  });

  it('streamlines Deals, Collections, Payments without breadcrumb clutter or Consumer duplicates', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const dealsRender = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/supplier/offers']}>
            <SupplierOffersPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(dealsRender.container.textContent).not.toContain('!');
    expect(dealsRender.container.textContent?.toLowerCase()).not.toContain('weighbridge');
    expect(screen.queryByText('How requests become confirmed deals')).not.toBeInTheDocument();
    expect(screen.getByText(/Open requests/)).toBeInTheDocument();
    expect(screen.getByText(/Confirmed deals/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /1\.\s*Post waste/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Offers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Agreements' })).not.toBeInTheDocument();

    cleanup();

    const colRender = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/supplier/collections']}>
            <SupplierCollectionsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(colRender.container.textContent).not.toContain('!');
    expect(colRender.container.textContent?.toLowerCase()).not.toContain('weighbridge');
    expect(screen.getByRole('button', { name: /Active pickups/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Completed pickups/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Book pickup/ })).toBeInTheDocument();

    cleanup();

    const payRender = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/supplier/transactions']}>
            <SupplierTransactionsPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(payRender.container.textContent).not.toContain('!');
    expect(payRender.container.textContent?.toLowerCase()).not.toContain('weighbridge');
    expect(screen.queryByText('How payments are collected')).not.toBeInTheDocument();
    expect(screen.getByText('Total received')).toBeInTheDocument();
    expect(screen.getByText('Pending payout')).toBeInTheDocument();

    cleanup();

    const plantColRender = render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/plant/collections']}>
            <PlantDeliveriesInspectionPage />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );

    expect(plantColRender.container.textContent).not.toContain('!');
    expect(screen.getByRole('link', { name: 'Plant Profile' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Incoming & Weight Check' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Procurement Reqs' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Quality Inspection' })).not.toBeInTheDocument();
  });
});
