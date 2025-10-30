import React, { useEffect, useState } from 'react';
import { apiClient } from '../App';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ShoppingCart, Package, TrendingUp, DollarSign, AlertTriangle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function Dashboard({ user }) {
  const [stats, setStats] = useState({
    totalTransaksi: 0,
    totalPendapatan: 0,
    totalProduk: 0,
    lowStock: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const today = new Date().toISOString().split('T')[0];

      // Get today's transactions
      const transRes = await apiClient.get(`/reports/daily?date=${today}&token=${token}`);
      
      // Get products
      const prodRes = await apiClient.get(`/products?token=${token}`);
      
      // Get stock alerts
      const stockRes = await apiClient.get(`/stock/alerts?token=${token}`);

      setStats({
        totalTransaksi: transRes.data.total_transaksi || 0,
        totalPendapatan: transRes.data.total_pendapatan || 0,
        totalProduk: prodRes.data.length || 0,
        lowStock: stockRes.data.length || 0
      });
    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: 'Transaksi Hari Ini',
      value: stats.totalTransaksi,
      icon: ShoppingCart,
      color: 'from-blue-500 to-blue-600',
      testId: 'stat-transaksi'
    },
    {
      title: 'Pendapatan Hari Ini',
      value: `Rp ${stats.totalPendapatan.toLocaleString('id-ID')}`,
      icon: DollarSign,
      color: 'from-emerald-500 to-emerald-600',
      testId: 'stat-pendapatan'
    },
    {
      title: 'Total Produk',
      value: stats.totalProduk,
      icon: Package,
      color: 'from-purple-500 to-purple-600',
      testId: 'stat-produk'
    },
    {
      title: 'Stok Menipis',
      value: stats.lowStock,
      icon: AlertTriangle,
      color: 'from-orange-500 to-red-600',
      testId: 'stat-low-stock'
    }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div>
        <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Dashboard</h1>
        <p className="text-gray-600 mt-1">Selamat datang, {user.nama}</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title} className="stat-card" data-testid={stat.testId}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600 font-medium">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                  </div>
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Akses Cepat</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <a
              href="/pos"
              className="flex flex-col items-center justify-center p-6 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl hover:shadow-lg transition-all"
              data-testid="quick-action-pos"
            >
              <ShoppingCart className="w-8 h-8 text-emerald-600 mb-2" />
              <span className="text-sm font-medium text-gray-700">Kasir</span>
            </a>
            <a
              href="/products"
              className="flex flex-col items-center justify-center p-6 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl hover:shadow-lg transition-all"
              data-testid="quick-action-products"
            >
              <Package className="w-8 h-8 text-purple-600 mb-2" />
              <span className="text-sm font-medium text-gray-700">Produk</span>
            </a>
            <a
              href="/stock"
              className="flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl hover:shadow-lg transition-all"
              data-testid="quick-action-stock"
            >
              <TrendingUp className="w-8 h-8 text-blue-600 mb-2" />
              <span className="text-sm font-medium text-gray-700">Stok</span>
            </a>
            <a
              href="/reports"
              className="flex flex-col items-center justify-center p-6 bg-gradient-to-br from-orange-50 to-amber-50 rounded-xl hover:shadow-lg transition-all"
              data-testid="quick-action-reports"
            >
              <DollarSign className="w-8 h-8 text-orange-600 mb-2" />
              <span className="text-sm font-medium text-gray-700">Laporan</span>
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}