import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import MainLayout from './components/layout/MainLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';

import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';

import Dashboard from './pages/Dashboard';
import Rooms from './pages/Rooms';
import Reservations from './pages/Reservations';
import Guests from './pages/Guests';
import Payments from './pages/Payments';
import Reports from './pages/Reports';
import Settings from './pages/Settings';

import Housekeeping from './pages/Housekeeping';
import Maintenance from './pages/Maintenance';
import BookingCalendar from './pages/BookingCalendar';
import Invoices from './pages/Invoices';
import Employees from './pages/Employees';
import Restaurant from './pages/Restaurant';
import Inventory from './pages/Inventory';
import Notifications from './pages/Notifications';
import Feedback from './pages/Feedback';

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />

                <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
                  <Route index element={<ProtectedRoute module="dashboard"><Dashboard /></ProtectedRoute>} />
                  <Route path="rooms" element={<ProtectedRoute module="rooms"><Rooms /></ProtectedRoute>} />
                  <Route path="reservations" element={<ProtectedRoute module="reservations"><Reservations /></ProtectedRoute>} />
                  <Route path="guests" element={<ProtectedRoute module="guests"><Guests /></ProtectedRoute>} />
                  <Route path="payments" element={<ProtectedRoute module="payments"><Payments /></ProtectedRoute>} />
                  <Route path="reports" element={<ProtectedRoute module="reports"><Reports /></ProtectedRoute>} />

                  {/* Extended Enterprise Modules */}
                  <Route path="housekeeping" element={<ProtectedRoute module="housekeeping"><Housekeeping /></ProtectedRoute>} />
                  <Route path="maintenance" element={<ProtectedRoute module="maintenance"><Maintenance /></ProtectedRoute>} />
                  <Route path="calendar" element={<ProtectedRoute module="calendar"><BookingCalendar /></ProtectedRoute>} />
                  <Route path="invoices" element={<ProtectedRoute module="invoices"><Invoices /></ProtectedRoute>} />
                  <Route path="employees" element={<ProtectedRoute module="employees"><Employees /></ProtectedRoute>} />
                  <Route path="restaurant" element={<ProtectedRoute module="restaurant"><Restaurant /></ProtectedRoute>} />
                  <Route path="inventory" element={<ProtectedRoute module="inventory"><Inventory /></ProtectedRoute>} />
                  <Route path="notifications" element={<Notifications />} />
                  <Route path="feedback" element={<ProtectedRoute module="feedback"><Feedback /></ProtectedRoute>} />

                  <Route path="settings" element={<Settings />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
