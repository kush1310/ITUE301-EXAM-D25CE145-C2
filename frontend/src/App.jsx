import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookParcelPage from './pages/BookParcelPage';
import MyParcelsPage from './pages/MyParcelsPage';
import TrackParcelPage from './pages/TrackParcelPage';
import SupportPage from './pages/SupportPage';

const AgentPanel = lazy(() => import('./pages/AgentPanel'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

/**
 * App
 *
 * Root React Router configuration wrapped in AuthProvider. Code-splits
 * AgentPanel and AdminPanel with React.lazy and Suspense so role-specific
 * operations tooling is only downloaded when authorized users navigate there.
 *
 * @returns {JSX.Element}
 */
export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route path="/track" element={<TrackParcelPage />} />
          <Route path="/track/:trackingId" element={<TrackParcelPage />} />
          <Route
            path="/book"
            element={
              <ProtectedRoute>
                <BookParcelPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-parcels"
            element={
              <ProtectedRoute>
                <MyParcelsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/agent"
            element={
              <ProtectedRoute requiredRole="agent">
                <Suspense
                  fallback={
                    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
                      Loading agent tools...
                    </div>
                  }
                >
                  <AgentPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <Suspense
                  fallback={
                    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-600">
                      Loading admin control tower...
                    </div>
                  }
                >
                  <AdminPanel />
                </Suspense>
              </ProtectedRoute>
            }
          />
          <Route
            path="/support"
            element={
              <ProtectedRoute>
                <SupportPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
