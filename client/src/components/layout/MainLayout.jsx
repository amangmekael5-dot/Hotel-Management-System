import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';
import MobileBottomNav from './MobileBottomNav';

const SIDEBAR_KEY = 'aurelia_hms_sidebar_collapsed';

const PAGE_TITLES = {
  '/': { title: 'Dashboard', subtitle: 'Welcome to Hotel Management System' },
  '/rooms': { title: 'Room Management', subtitle: 'Manage rooms, suites, pricing, and housekeeping status' },
  '/reservations': { title: 'Reservations', subtitle: 'Bookings, availability checks, check-ins, and check-outs' },
  '/guests': { title: 'Guest Management', subtitle: 'Guest profiles, VIP status, and stay histories' },
  '/payments': { title: 'Payments & Receipts', subtitle: 'Transactions, partial balances, and printable receipts' },
  '/reports': { title: 'Reports & Analytics', subtitle: 'Revenue, BI indicators, occupancy, and PDF / Excel exports' },
  '/housekeeping': { title: 'Housekeeping Management', subtitle: 'Room cleaning statuses, schedules, assignments, and inspections' },
  '/maintenance': { title: 'Maintenance Management', subtitle: 'Repair tickets, technician assignments, costs, and room blocking' },
  '/calendar': { title: 'Booking Calendar', subtitle: 'Interactive daily, weekly, and monthly room reservation timeline' },
  '/invoices': { title: 'Invoices & Billing', subtitle: 'Generate tax invoices, download PDFs, and track balances' },
  '/employees': { title: 'Employee Management', subtitle: 'Staff directory, departments, shifts, and daily attendance' },
  '/restaurant': { title: 'Restaurant & Room Service', subtitle: 'Menu management, live orders, and room invoice posting' },
  '/inventory': { title: 'Inventory Management', subtitle: 'Stock levels, suppliers, purchases, and low-stock alerts' },
  '/notifications': { title: 'Notifications Center', subtitle: 'Role-based operational alerts and unread reminders' },
  '/feedback': { title: 'Customer Feedback', subtitle: 'Guest ratings, reviews, management responses, and complaints' },
  '/settings': { title: 'Settings & Security', subtitle: 'Ethiopian localization, currencies, roles, backups & login monitoring' },
};

export default function MainLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  const handleToggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setCollapsed((prev) => !prev);
    } else {
      setSidebarOpen((prev) => !prev);
    }
  };

  const meta = PAGE_TITLES[location.pathname] || { title: 'Dashboard', subtitle: '' };

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex overflow-x-hidden">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
      />
      <div
        className={`flex-1 flex flex-col min-w-0 pt-14 sm:pt-16 transition-all duration-200 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        }`}
      >
        <Navbar onToggleSidebar={handleToggleSidebar} collapsed={collapsed} />
        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1600px] w-full mx-auto">
          {/* Page Heading with Gold Accent Underline matching reference */}
          <div className="mb-5 sm:mb-6 no-print">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-obsidian-950 tracking-tight leading-tight">
              {meta.title}
            </h1>
            <div className="mt-1.5 h-[3px] w-28 rounded-full bg-gradient-to-r from-gold-500 via-gold-300 to-neutral-400" />
            {meta.subtitle && (
              <p className="text-xs sm:text-sm text-neutral-500 mt-1.5">{meta.subtitle}</p>
            )}
          </div>

          <Outlet />
        </main>
      </div>
      <MobileBottomNav onOpenMore={() => setSidebarOpen(true)} />
    </div>
  );
}
