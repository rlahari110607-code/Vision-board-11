import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider } from './i18n/I18nContext';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { BoardsPage } from './pages/BoardsPage';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { GoalsPage } from './pages/GoalsPage';
import { LandingPage } from './pages/LandingPage';
import { MotivationPage } from './pages/MotivationPage';
import { RemindersPage } from './pages/RemindersPage';
import { SettingsPage } from './pages/SettingsPage';
import { SharedBoardPage } from './pages/SharedBoardPage';
import { StudioPage } from './pages/StudioPage';
import { TemplatesPage } from './pages/TemplatesPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#161413] text-stone-600 dark:text-stone-300 text-sm">
        Loading DREAVIQUE…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <I18nProvider>
            <AuthProvider>
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/auth" element={<AuthPage />} />
                  <Route path="/share/:boardId" element={<SharedBoardPage />} />

                  <Route
                    path="/dashboard"
                    element={
                      <RequireAuth>
                        <DashboardPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/boards"
                    element={
                      <RequireAuth>
                        <BoardsPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/templates"
                    element={
                      <RequireAuth>
                        <TemplatesPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/studio"
                    element={
                      <RequireAuth>
                        <StudioPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/studio/:boardId"
                    element={
                      <RequireAuth>
                        <StudioPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/goals"
                    element={
                      <RequireAuth>
                        <GoalsPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/calendar"
                    element={
                      <RequireAuth>
                        <CalendarPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/reminders"
                    element={
                      <RequireAuth>
                        <RemindersPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/analytics"
                    element={
                      <RequireAuth>
                        <AnalyticsPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/motivation"
                    element={
                      <RequireAuth>
                        <MotivationPage />
                      </RequireAuth>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <RequireAuth>
                        <SettingsPage />
                      </RequireAuth>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </AuthProvider>
          </I18nProvider>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
