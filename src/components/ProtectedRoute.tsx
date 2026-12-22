/**
 * Copyright © Lifetime — S. L. Protoay Kumar Halder
 * (Assistant Teacher (ICT) & System Developer, Index No: N56913462,
 * Rawsan-Ara Girls' High School, Morelganj, Bagerhat). All rights reserved.
 */
import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useApp } from '../app/AppContext';
import { canAccessRoute, getDefaultRouteForRole, ROLE_META } from '../domain/rbac';
import { LocalUserRole } from '../domain/types';

interface ProtectedRouteProps {
  children: React.ReactElement;
  allowedRoles?: readonly LocalUserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { localAuthenticated, firebaseUser, currentRole, settings } = useApp();
  const location = useLocation();
  const bn = settings.language === 'bn';

  const isAuthenticated = localAuthenticated || Boolean(firebaseUser);
  if (!isAuthenticated) {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }

  const roleAllowed = allowedRoles
    ? allowedRoles.includes(currentRole)
    : canAccessRoute(currentRole, location.pathname);

  if (!roleAllowed) {
    const homeRoute = getDefaultRouteForRole(currentRole);
    const meta = ROLE_META[currentRole];
    return (
      <div className="max-w-lg mx-auto my-12 bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-2xl p-8 text-center shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-xl bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-semibold text-[#16313A] dark:text-[#E8F0F2]">
          {bn ? 'প্রবেশাধিকার সংরক্ষিত' : 'Access Restricted'}
        </h2>
        <p className="text-sm text-[#526B73] dark:text-[#99B0B8]">
          {bn
            ? 'আপনার বর্তমান অ্যাকাউন্ট রোলের জন্য এই পেজটি দেখার অনুমতি নেই।'
            : 'Your current account role does not have permission to access this page.'}
        </p>
        <div className="inline-flex items-center gap-2 text-xs text-[#526B73] dark:text-[#99B0B8]">
          <span>{bn ? 'বর্তমান রোল:' : 'Active role:'}</span>
          <span className={`px-2.5 py-0.5 rounded-full font-semibold ${meta.badgeCls}`}>
            {bn ? meta.labelBn : meta.label}
          </span>
        </div>
        <div className="pt-2">
          <Link
            to={homeRoute}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0E5A61] hover:bg-[#0A4349] text-white text-xs font-semibold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {bn ? 'আপনার ড্যাশবোর্ডে ফিরে যান' : 'Return to Your Dashboard'}
          </Link>
        </div>
      </div>
    );
  }

  return children;
};
