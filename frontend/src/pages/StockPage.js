import React, { useState, useEffect } from 'react';
import { apiClient } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { AlertTriangle, Package } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function StockPage({ user }) {
  const [stocks, setStocks] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [selectedWarehouse]);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      const [stockRes, whRes] = await Promise.all([
        apiClient.get(`/stock?warehouse_id=${selectedWarehouse}&token=${token}`),
        apiClient.get(`/warehouses?token=${token}`)
      ]);
      setStocks(stockRes.data);
      setWarehouses(whRes.data);
    } catch (error) {
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  const lowStockItems = stocks.filter(s => s.is_low_stock);

  return (
    <div className="space-y-6" data-testid="stock-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Stok</h1>
          <p className="text-gray-600 mt-1">Monitor stok barang</p>
        </div>
        <Select value={selectedWarehouse} onValueChange={setSelectedWarehouse}>
          <SelectTrigger className="w-64" data-testid="select-warehouse">
            <SelectValue placeholder="Semua Gudang" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Semua Gudang</SelectItem>
            {warehouses.map(wh => <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {lowStockItems.length > 0 && (
        <Card className="bg-orange-50 border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center text-orange-800">
              <AlertTriangle className="w-5 h-5 mr-2" />
              Peringatan Stok Menipis ({lowStockItems.length} item)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {lowStockItems.map(stock => (
                <div key={`${stock.product_id}-${stock.warehouse_id}`} className="bg-white p-4 rounded-lg border border-orange-200" data-testid={`low-stock-${stock.product?.kode}`}>
                  <p className="font-semibold text-gray-900">{stock.product?.nama}</p>
                  <p className="text-sm text-gray-600">{stock.warehouse?.nama}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs text-gray-500">Stok: {stock.quantity}</span>
                    <span className="text-xs text-orange-600">Min: {stock.min_stock}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="table-container">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Produk</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Kode</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Gudang</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Stok Saat Ini</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Min. Stok</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {stocks.map((stock) => (
                  <tr key={`${stock.product_id}-${stock.warehouse_id}`} className="hover:bg-gray-50" data-testid={`stock-row-${stock.product?.kode}`}>
                    <td className="px-6 py-4 text-sm text-gray-900">{stock.product?.nama}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{stock.product?.kode}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{stock.warehouse?.nama}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">{stock.quantity}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{stock.min_stock}</td>
                    <td className="px-6 py-4">
                      {stock.is_low_stock ? (
                        <span className="px-2 py-1 text-xs rounded-full bg-orange-100 text-orange-700 flex items-center gap-1 w-fit">
                          <AlertTriangle className="w-3 h-3" /> Menipis
                        </span>
                      ) : (
                        <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700 flex items-center gap-1 w-fit">
                          <Package className="w-3 h-3" /> Aman
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}