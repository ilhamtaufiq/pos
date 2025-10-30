import React, { useState, useEffect } from 'react';
import { apiClient } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, FileText, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';

export default function ReportsPage({ user }) {
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [dailyReport, setDailyReport] = useState(null);
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [bestSelling, setBestSelling] = useState([]);
  const [profitLoss, setProfitLoss] = useState(null);

  useEffect(() => {
    loadWarehouses();
  }, []);

  const loadWarehouses = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/warehouses?token=${token}`);
      setWarehouses(res.data);
    } catch (error) {
      toast.error('Gagal memuat gudang');
    }
  };

  const loadDailyReport = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/reports/daily?date=${startDate}&warehouse_id=${selectedWarehouse}&token=${token}`);
      setDailyReport(res.data);
    } catch (error) {
      toast.error('Gagal memuat laporan');
    }
  };

  const loadMonthlyReport = async () => {
    try {
      const token = localStorage.getItem('token');
      const date = new Date(startDate);
      const res = await apiClient.get(`/reports/monthly?year=${date.getFullYear()}&month=${date.getMonth() + 1}&warehouse_id=${selectedWarehouse}&token=${token}`);
      setMonthlyReport(res.data);
    } catch (error) {
      toast.error('Gagal memuat laporan');
    }
  };

  const loadBestSelling = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/reports/best-selling?start_date=${startDate}&end_date=${endDate}&warehouse_id=${selectedWarehouse}&token=${token}`);
      setBestSelling(res.data.slice(0, 10));
    } catch (error) {
      toast.error('Gagal memuat laporan');
    }
  };

  const loadProfitLoss = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/reports/profit-loss?start_date=${startDate}&end_date=${endDate}&warehouse_id=${selectedWarehouse}&token=${token}`);
      setProfitLoss(res.data);
    } catch (error) {
      toast.error('Gagal memuat laporan');
    }
  };

  const downloadReport = async (type, format) => {
    try {
      const token = localStorage.getItem('token');
      const url = `/reports/export/${format}?report_type=${type}&start_date=${startDate}&end_date=${endDate}&warehouse_id=${selectedWarehouse}&token=${token}`;
      const res = await apiClient.get(url, { responseType: 'blob' });
      
      const blob = new Blob([res.data]);
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = `laporan_${type}_${startDate}_${endDate}.${format}`;
      link.click();
      toast.success('Laporan berhasil diunduh');
    } catch (error) {
      toast.error('Gagal mengunduh laporan');
    }
  };

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div>
        <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Laporan</h1>
        <p className="text-gray-600 mt-1">Laporan keuangan dan penjualan</p>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Tanggal Mulai</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} data-testid="input-start-date" />
            </div>
            <div>
              <Label>Tanggal Akhir</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} data-testid="input-end-date" />
            </div>
            <div>
              <Label>Gudang</Label>
              <Select value={selectedWarehouse} onValueChange={setSelectedWarehouse}>
                <SelectTrigger data-testid="select-warehouse"><SelectValue placeholder="Semua Gudang" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Semua Gudang</SelectItem>
                  {warehouses.map(wh => <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="daily" className="space-y-4">
        <TabsList>
          <TabsTrigger value="daily" data-testid="tab-daily">Harian</TabsTrigger>
          <TabsTrigger value="monthly" data-testid="tab-monthly">Bulanan</TabsTrigger>
          <TabsTrigger value="best-selling" data-testid="tab-best-selling">Terlaris</TabsTrigger>
          <TabsTrigger value="profit-loss" data-testid="tab-profit-loss">Laba Rugi</TabsTrigger>
        </TabsList>

        <TabsContent value="daily">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Laporan Harian</CardTitle>
                <Button onClick={loadDailyReport} data-testid="load-daily">Muat Laporan</Button>
              </div>
            </CardHeader>
            <CardContent>
              {dailyReport && (
                <div className="space-y-6" data-testid="daily-report">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-blue-50 p-6 rounded-xl">
                      <p className="text-sm text-gray-600">Total Transaksi</p>
                      <p className="text-3xl font-bold text-blue-600 mt-2">{dailyReport.total_transaksi}</p>
                    </div>
                    <div className="bg-emerald-50 p-6 rounded-xl">
                      <p className="text-sm text-gray-600">Total Pendapatan</p>
                      <p className="text-3xl font-bold text-emerald-600 mt-2">Rp {dailyReport.total_pendapatan.toLocaleString('id-ID')}</p>
                    </div>
                    <div className="bg-orange-50 p-6 rounded-xl">
                      <p className="text-sm text-gray-600">Total Diskon</p>
                      <p className="text-3xl font-bold text-orange-600 mt-2">Rp {dailyReport.total_diskon.toLocaleString('id-ID')}</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="monthly">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Laporan Bulanan</CardTitle>
                <Button onClick={loadMonthlyReport} data-testid="load-monthly">Muat Laporan</Button>
              </div>
            </CardHeader>
            <CardContent>
              {monthlyReport && (
                <div className="space-y-6" data-testid="monthly-report">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-blue-50 p-6 rounded-xl">
                      <p className="text-sm text-gray-600">Total Transaksi</p>
                      <p className="text-3xl font-bold text-blue-600 mt-2">{monthlyReport.total_transaksi}</p>
                    </div>
                    <div className="bg-emerald-50 p-6 rounded-xl">
                      <p className="text-sm text-gray-600">Total Pendapatan</p>
                      <p className="text-3xl font-bold text-emerald-600 mt-2">Rp {monthlyReport.total_pendapatan.toLocaleString('id-ID')}</p>
                    </div>
                    <div className="bg-orange-50 p-6 rounded-xl">
                      <p className="text-sm text-gray-600">Total Diskon</p>
                      <p className="text-3xl font-bold text-orange-600 mt-2">Rp {monthlyReport.total_diskon.toLocaleString('id-ID')}</p>
                    </div>
                  </div>
                  {Object.keys(monthlyReport.daily_data).length > 0 && (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={Object.entries(monthlyReport.daily_data).map(([date, data]) => ({ date, ...data }))}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Line type="monotone" dataKey="pendapatan" stroke="#10b981" name="Pendapatan" />
                        <Line type="monotone" dataKey="transaksi" stroke="#3b82f6" name="Transaksi" />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="best-selling">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Produk Terlaris</CardTitle>
                <div className="flex gap-2">
                  <Button onClick={loadBestSelling} data-testid="load-best-selling">Muat Laporan</Button>
                  <Button variant="outline" onClick={() => downloadReport('best-selling', 'excel')} data-testid="download-excel"><Download className="w-4 h-4 mr-2" />Excel</Button>
                  <Button variant="outline" onClick={() => downloadReport('best-selling', 'pdf')} data-testid="download-pdf"><FileText className="w-4 h-4 mr-2" />PDF</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {bestSelling.length > 0 && (
                <div className="space-y-6" data-testid="best-selling-report">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={bestSelling}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="nama_product" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="quantity" fill="#10b981" name="Jumlah Terjual" />
                    </BarChart>
                  </ResponsiveContainer>
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">No</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Produk</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Jumlah</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Pendapatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bestSelling.map((item, idx) => (
                        <tr key={item.product_id} className="border-b">
                          <td className="px-4 py-3 text-sm">{idx + 1}</td>
                          <td className="px-4 py-3 text-sm font-medium">{item.nama_product}</td>
                          <td className="px-4 py-3 text-sm">{item.quantity}</td>
                          <td className="px-4 py-3 text-sm">Rp {item.total_pendapatan.toLocaleString('id-ID')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profit-loss">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Laba Rugi</CardTitle>
                <div className="flex gap-2">
                  <Button onClick={loadProfitLoss} data-testid="load-profit-loss">Muat Laporan</Button>
                  <Button variant="outline" onClick={() => downloadReport('profit-loss', 'excel')}><Download className="w-4 h-4 mr-2" />Excel</Button>
                  <Button variant="outline" onClick={() => downloadReport('profit-loss', 'pdf')}><FileText className="w-4 h-4 mr-2" />PDF</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {profitLoss && (
                <div className="space-y-4" data-testid="profit-loss-report">
                  <div className="bg-gray-50 p-6 rounded-xl space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Total Pendapatan</span>
                      <span className="font-semibold">Rp {profitLoss.total_pendapatan.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Total HPP</span>
                      <span className="font-semibold text-red-600">-Rp {profitLoss.total_hpp.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between border-t pt-3">
                      <span className="text-gray-600">Laba Kotor</span>
                      <span className="font-semibold">Rp {profitLoss.laba_kotor.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Diskon</span>
                      <span className="font-semibold text-red-600">-Rp {profitLoss.total_diskon.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex justify-between border-t pt-3">
                      <span className="font-bold text-lg">Laba Bersih</span>
                      <span className={`font-bold text-2xl ${profitLoss.laba_bersih >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        Rp {profitLoss.laba_bersih.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between bg-white p-3 rounded-lg">
                      <span className="text-gray-600">Margin</span>
                      <span className="font-semibold">{profitLoss.margin.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}