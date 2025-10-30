import React, { useState, useEffect } from 'react';
import { apiClient, getErrorMessage } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function StockTransferPage({ user }) {
  const [transfers, setTransfers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [formData, setFormData] = useState({ dari_warehouse: '', ke_warehouse: '', product_id: '', quantity: '', catatan: '' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      const [transferRes, prodRes, whRes] = await Promise.all([
        apiClient.get(`/stock-transfers?token=${token}`),
        apiClient.get(`/products?token=${token}`),
        apiClient.get(`/warehouses?token=${token}`)
      ]);
      setTransfers(transferRes.data);
      setProducts(prodRes.data);
      setWarehouses(whRes.data);
    } catch (error) {
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await apiClient.post(`/stock-transfers?token=${token}`, { ...formData, quantity: parseInt(formData.quantity) });
      toast.success('Transfer stok berhasil dibuat');
      setShowDialog(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error('Gagal membuat transfer');
    }
  };

  const approveTransfer = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await apiClient.put(`/stock-transfers/${id}/approve?token=${token}`);
      toast.success('Transfer berhasil disetujui');
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menyetujui transfer');
    }
  };

  const resetForm = () => {
    setFormData({ dari_warehouse: '', ke_warehouse: '', product_id: '', quantity: '', catatan: '' });
  };

  if (loading) return <div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="stock-transfer-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Transfer Stok</h1>
          <p className="text-gray-600 mt-1">Kelola transfer stok antar gudang</p>
        </div>
        <Button onClick={() => { resetForm(); setShowDialog(true); }} data-testid="add-transfer-button" className="bg-gradient-to-r from-emerald-500 to-teal-600">
          <Plus className="w-4 h-4 mr-2" /> Buat Transfer
        </Button>
      </div>

      <Card className="table-container">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Tanggal</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Produk</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Dari Gudang</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Ke Gudang</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Jumlah</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {transfers.map((transfer) => (
                  <tr key={transfer.id} className="hover:bg-gray-50" data-testid={`transfer-row-${transfer.id}`}>
                    <td className="px-6 py-4 text-sm text-gray-600">{new Date(transfer.created_at).toLocaleDateString('id-ID')}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{transfer.product?.nama}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{transfer.dari_warehouse_data?.nama}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{transfer.ke_warehouse_data?.nama}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">{transfer.quantity}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        transfer.status === 'selesai' ? 'bg-green-100 text-green-700' :
                        transfer.status === 'dibatalkan' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>{transfer.status}</span>
                    </td>
                    <td className="px-6 py-4">
                      {transfer.status === 'pending' && (user.role === 'Admin' || user.role === 'Manager') && (
                        <Button size="sm" onClick={() => approveTransfer(transfer.id)} data-testid={`approve-${transfer.id}`} className="bg-emerald-600 hover:bg-emerald-700">
                          <Check className="w-4 h-4 mr-1" /> Setujui
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent data-testid="transfer-dialog">
          <DialogHeader><DialogTitle>Buat Transfer Stok</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div><Label>Produk</Label><Select value={formData.product_id} onValueChange={(value) => setFormData({ ...formData, product_id: value })}><SelectTrigger data-testid="select-product"><SelectValue placeholder="Pilih produk" /></SelectTrigger><SelectContent>{products.map(p => <SelectItem key={p.id} value={p.id}>{p.nama}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Dari Gudang</Label><Select value={formData.dari_warehouse} onValueChange={(value) => setFormData({ ...formData, dari_warehouse: value })}><SelectTrigger data-testid="select-from-warehouse"><SelectValue placeholder="Pilih gudang asal" /></SelectTrigger><SelectContent>{warehouses.map(wh => <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Ke Gudang</Label><Select value={formData.ke_warehouse} onValueChange={(value) => setFormData({ ...formData, ke_warehouse: value })}><SelectTrigger data-testid="select-to-warehouse"><SelectValue placeholder="Pilih gudang tujuan" /></SelectTrigger><SelectContent>{warehouses.filter(wh => wh.id !== formData.dari_warehouse).map(wh => <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Jumlah</Label><Input type="number" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} required data-testid="input-quantity" /></div>
            <div><Label>Catatan (opsional)</Label><Input value={formData.catatan} onChange={(e) => setFormData({ ...formData, catatan: e.target.value })} data-testid="input-catatan" /></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>Batal</Button>
              <Button type="submit" data-testid="submit-transfer" className="bg-gradient-to-r from-emerald-500 to-teal-600">Buat Transfer</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}