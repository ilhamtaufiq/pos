import React, { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard,
  Package,
  Warehouse,
  Users,
  ShoppingCart,
  FileText,
  Settings,
  LogOut,
  Menu,
  X,
  TrendingUp,
  ArrowLeftRight,
  Receipt
} from 'lucide-react';

export default function Layout({ user, onLogout }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['Admin', 'Manager', 'Kasir', 'Warehouse Staff'] },
    { path: '/products', label: 'Produk', icon: Package, roles: ['Admin', 'Manager'] },
    { path: '/warehouses', label: 'Gudang', icon: Warehouse, roles: ['Admin', 'Manager'] },
    { path: '/users', label: 'Pengguna', icon: Users, roles: ['Admin'] },
    { path: '/stock', label: 'Stok', icon: TrendingUp, roles: ['Admin', 'Manager', 'Warehouse Staff'] },
    { path: '/stock-transfer', label: 'Transfer Stok', icon: ArrowLeftRight, roles: ['Admin', 'Manager', 'Warehouse Staff'] },
    { path: '/pos', label: 'Kasir', icon: ShoppingCart, roles: ['Admin', 'Kasir'] },
    { path: '/transactions', label: 'Transaksi', icon: Receipt, roles: ['Admin', 'Manager', 'Kasir'] },
    { path: '/reports', label: 'Laporan', icon: FileText, roles: ['Admin', 'Manager'] },
    { path: '/settings', label: 'Pengaturan', icon: Settings, roles: ['Admin'] },
  ];

  const filteredMenu = menuItems.filter(item => item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50">
      {/* Mobile header */}
      <div className="lg:hidden bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <h1 className="text-xl font-bold text-emerald-600" style={{ fontFamily: 'Space Grotesk' }}>POS</h1>
        <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(!sidebarOpen)} data-testid="mobile-menu-button">
          {sidebarOpen ? <X /> : <Menu />}
        </Button>
      </div>

      <div className="flex">
        {/* Sidebar */}
        <aside className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 fixed lg:sticky top-0 left-0 z-30 w-64 h-screen bg-white border-r border-gray-200 transition-transform duration-300`} data-testid="sidebar">
          <div className="flex flex-col h-full">
            {/* Logo */}
            <div className="p-6 border-b border-gray-200">
              <h1 className="text-2xl font-bold bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent" style={{ fontFamily: 'Space Grotesk' }}>
                Aplikasi POS
              </h1>
              <p className="text-sm text-gray-600 mt-1">{user.nama}</p>
              <p className="text-xs text-gray-500">{user.role}</p>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto p-4 space-y-1">
              {filteredMenu.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    data-testid={`menu-${item.label.toLowerCase().replace(' ', '-')}`}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg'
                        : 'text-gray-700 hover:bg-emerald-50'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="font-medium">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Logout */}
            <div className="p-4 border-t border-gray-200">
              <Button
                variant="ghost"
                data-testid="logout-button"
                onClick={onLogout}
                className="w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="w-5 h-5 mr-3" />
                Keluar
              </Button>
            </div>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}