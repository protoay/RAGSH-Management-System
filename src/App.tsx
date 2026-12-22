import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './app/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './app/Layout';
import { AuthScreen } from './features/auth/AuthScreen';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { StudentsPage } from './features/students/StudentsPage';
import { DailyAttendancePage } from './features/attendance/DailyAttendancePage';
import { EnquiriesPage } from './features/enquiries/EnquiriesPage';
import { SubjectsPage } from './features/subjects/SubjectsPage';
import { MarksEntryPage } from './features/marks-entry/MarksEntryPage';
import { MarksMatrixPage } from './features/marks-matrix/MarksMatrixPage';
import { ResultsPage } from './features/results/ResultsPage';
import { DocumentsPage } from './features/documents/DocumentsPage';
import { FeesPage } from './features/fees/FeesPage';
import { ExpensesPage } from './features/expenses/ExpensesPage';
import { SeatMapPage } from './features/seat-map/SeatMapPage';
import { ReportsHubPage } from './features/reports/ReportsHubPage';
import { PromotionPage } from './features/promotion/PromotionPage';
import { PublicResultPage } from './features/public-result/PublicResultPage';
import { VerifyPage } from './features/verify/VerifyPage';
import { UsersPage } from './features/users/UsersPage';
import { AiAssistantPage } from './features/ai-assistant/AiAssistantPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { HelpPage } from './features/help/HelpPage';

const HashVerifyRedirect: React.FC = () => {
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const h = window.location.hash;
    if (h && h.startsWith('#/verify')) {
      const target = h.slice(1); // "/verify?..."
      window.history.replaceState(null, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, []);
  return null;
};

const AppRoutes: React.FC = () => {
  const { ready, localAuthenticated, firebaseUser } = useApp();

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E9EEF0] dark:bg-[#0F1A1E] text-sm text-[#526B73]">
        Loading School Management System…
      </div>
    );
  }

  const isAuthenticated = localAuthenticated || Boolean(firebaseUser);

  return (
    <Routes>
      {/* Public Individual Report Card QR Verification Route */}
      <Route path="/verify" element={<VerifyPage />} />

      {/* Public Result Lookup is always accessible without login */}
      <Route
        path="/public-result"
        element={
          isAuthenticated ? (
            <Layout />
          ) : (
            <div className="min-h-screen bg-[#E9EEF0] dark:bg-[#0F1A1E] p-6">
              <div className="max-w-3xl mx-auto mb-3 no-print">
                <a href="/" className="text-xs font-medium text-[#0E5A61] dark:text-[#7CD0D8] hover:underline">
                  ← Back to Admin Sign In
                </a>
              </div>
              <PublicResultPage />
            </div>
          )
        }
      >
        <Route index element={<PublicResultPage />} />
      </Route>

      {!isAuthenticated ? (
        <Route path="*" element={<AuthScreen />} />
      ) : (
        <Route path="/" element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="students" element={<StudentsPage />} />
          <Route path="attendance" element={<DailyAttendancePage />} />
          <Route path="enquiries" element={<EnquiriesPage />} />
          <Route path="subjects" element={<SubjectsPage />} />
          <Route path="marks-entry" element={<MarksEntryPage />} />
          <Route path="marks-matrix" element={<MarksMatrixPage />} />
          <Route path="results" element={<ResultsPage />} />
          <Route path="documents" element={<DocumentsPage />} />
          <Route path="fees" element={<FeesPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          <Route path="seat-map" element={<SeatMapPage />} />
          <Route path="reports" element={<ReportsHubPage />} />
          <Route path="promotion" element={<PromotionPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="ai-assistant" element={<AiAssistantPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      )}
    </Routes>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <HashVerifyRedirect />
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
