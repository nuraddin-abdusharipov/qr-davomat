import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function PageSkeleton() {
  return (
    <div className="page-shell">
      <div className="container">
        <div className="card skeleton-card">
          <div className="skeleton skeleton--circle" />
          <div className="skeleton-lines">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--text" />
          </div>
        </div>
        <div className="stats-grid">
          <div className="skeleton skeleton--tile" />
          <div className="skeleton skeleton--tile" />
          <div className="skeleton skeleton--tile" />
        </div>
        <div className="skeleton skeleton--button" />
      </div>
    </div>
  );
}

export default function ProtectedRoute({ children, requireAdmin = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading && !user) {
    return <PageSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireAdmin && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  return children;
}
