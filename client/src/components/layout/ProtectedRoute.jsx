import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../common/LoadingSpinner';

export default function ProtectedRoute({ children, module }) {
  const { isAuthenticated, loading, can } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5]">
        <LoadingSpinner text="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (module && !can(module, 'read')) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-12">
        <h2 className="text-xl font-bold text-obsidian-950 mb-2">Access Restricted</h2>
        <p className="text-sm text-neutral-500">
          Your role does not have permission to view this module. Contact an administrator if you need access.
        </p>
      </div>
    );
  }

  return children;
}
