import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import {
  ContactPage,
  FaqPage,
  ForBusinessesPage,
  HowItWorksPage,
  PublicPlantsPage,
  SuitableWastePage,
  TrustPage,
  WhatHappensPage,
} from './pages/public/EducationPages';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/public/AuthPages';
import {
  SupplierAgreementsPage,
  SupplierCollectionsPage,
  SupplierDiscoverPlantsPage,
  SupplierListingsPage,
  SupplierOffersPage,
  SupplierOverviewPage,
  SupplierReferralsPage,
  SupplierSupportSettingsPage,
  SupplierTransactionsPage,
  SupplierVerificationPage,
  SupplierWasteProfilePage,
} from './pages/supplier/SupplierPages';
import {
  PlantDeliveriesInspectionPage,
  PlantDiscoverSuppliersPage,
  PlantInventoryFinancePage,
  PlantOffersAgreementsPage,
  PlantOverviewPage,
  PlantProfilePage,
  PlantRequirementsPage,
} from './pages/plant/PlantPages';
import {
  AdminAssistedOnboardingPage,
  AdminDisputesListingsAuditPage,
  AdminLeadsPage,
  AdminOrganizationsVerificationPage,
  AdminOverviewPage,
} from './pages/admin/AdminPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry: 1 },
  },
});

function RequireRole({
  allowed,
  loginPath,
  children,
}: {
  allowed: Array<'SUPPLIER' | 'PLANT' | 'LOGISTICS' | 'PLATFORM'>;
  loginPath: string;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafafa] text-[14px] text-[#737373]">
        Loading workspace...
      </div>
    );
  }
  if (!user) return <Navigate to={loginPath} replace />;
  if (!allowed.includes(user.orgType)) {
    const dest =
      user.orgType === 'PLANT' ? '/plant' : user.orgType === 'PLATFORM' ? '/admin' : '/supplier';
    return <Navigate to={dest} replace />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Start directly on the clean Login screen */}
      <Route path="/" element={<LoginPage />} />
      <Route path="/how-it-works" element={<HowItWorksPage />} />
      <Route path="/what-happens-to-waste" element={<WhatHappensPage />} />
      <Route path="/suitable-waste" element={<SuitableWastePage />} />
      <Route path="/for-businesses" element={<ForBusinessesPage />} />
      <Route path="/for-businesses/:segment" element={<ForBusinessesPage />} />
      <Route path="/trust-and-verification" element={<TrustPage />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/plants" element={<PublicPlantsPage />} />
      <Route path="/contact" element={<ContactPage />} />

      {/* Auth — main login + portal-specific login */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/supplier/login" element={<LoginPage portal="SUPPLIER" />} />
      <Route path="/plant/login" element={<LoginPage portal="PLANT" />} />
      <Route path="/admin/login" element={<LoginPage portal="PLATFORM" />} />
      <Route path="/register" element={<RegisterPage orgType="SUPPLIER" />} />
      <Route path="/register/plant" element={<RegisterPage orgType="PLANT" />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Supplier Portal */}
      <Route
        path="/supplier"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierOverviewPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/waste-profile"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierWasteProfilePage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/listings"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierListingsPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/plants"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierDiscoverPlantsPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/offers"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierOffersPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/agreements"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierAgreementsPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/collections"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierCollectionsPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/transactions"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierTransactionsPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/verification"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierVerificationPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/referrals"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierReferralsPage />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/support"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierSupportSettingsPage mode="support" />
          </RequireRole>
        }
      />
      <Route
        path="/supplier/settings"
        element={
          <RequireRole allowed={['SUPPLIER']} loginPath="/login">
            <SupplierSupportSettingsPage mode="settings" />
          </RequireRole>
        }
      />

      {/* Plant Portal */}
      <Route
        path="/plant"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantOverviewPage />
          </RequireRole>
        }
      />
      <Route
        path="/plant/profile"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantProfilePage />
          </RequireRole>
        }
      />
      <Route
        path="/plant/requirements"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantRequirementsPage />
          </RequireRole>
        }
      />
      <Route
        path="/plant/suppliers"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantDiscoverSuppliersPage />
          </RequireRole>
        }
      />
      <Route
        path="/plant/offers"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantOffersAgreementsPage tab="offers" />
          </RequireRole>
        }
      />
      <Route
        path="/plant/agreements"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantOffersAgreementsPage tab="agreements" />
          </RequireRole>
        }
      />
      <Route
        path="/plant/collections"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantDeliveriesInspectionPage />
          </RequireRole>
        }
      />
      <Route
        path="/plant/deliveries"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantDeliveriesInspectionPage />
          </RequireRole>
        }
      />
      <Route
        path="/plant/inventory"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantInventoryFinancePage mode="inventory" />
          </RequireRole>
        }
      />
      <Route
        path="/plant/finance"
        element={
          <RequireRole allowed={['PLANT']} loginPath="/plant/login">
            <PlantInventoryFinancePage mode="finance" />
          </RequireRole>
        }
      />

      {/* Admin & Field Ops Portal */}
      <Route
        path="/admin"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminOverviewPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/organizations"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminOrganizationsVerificationPage mode="orgs" />
          </RequireRole>
        }
      />
      <Route
        path="/admin/verifications"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminOrganizationsVerificationPage mode="verify" />
          </RequireRole>
        }
      />
      <Route
        path="/admin/listings"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminDisputesListingsAuditPage mode="listings" />
          </RequireRole>
        }
      />
      <Route
        path="/admin/leads"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminLeadsPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/assisted-onboarding"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminAssistedOnboardingPage />
          </RequireRole>
        }
      />
      <Route
        path="/admin/disputes"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminDisputesListingsAuditPage mode="disputes" />
          </RequireRole>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <RequireRole allowed={['PLATFORM']} loginPath="/admin/login">
            <AdminDisputesListingsAuditPage mode="audit" />
          </RequireRole>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
