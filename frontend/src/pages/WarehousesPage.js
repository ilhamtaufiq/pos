import React, { useState, useEffect } from 'react';
import { apiClient } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function WarehousesPage({ user }) {
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({ kode: '', nama: '', alamat: '', telepon: '', status: 'aktif' });

  useEffect(() => {
    loadWarehouses();
  }, []);

  const loadWarehouses = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/warehouses?token=${token}`);
      setWarehouses(res.data);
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
      if (editing) {
        await apiClient.put(`/warehouses/${editing.id}?token=${token}`, formData);
        toast.success('Gudang berhasil diupdate');
      } else {
        await apiClient.post(`/warehouses?token=${token}`, formData);
        toast.success('Gudang berhasil ditambahkan');
      }
      setShowDialog(false);
      setEditing(null);
      resetForm();
      loadWarehouses();
    } catch (error) {
      toast.error('Gagal menyimpan gudang');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus gudang ini?')) return;
    try {
      const token = localStorage.getItem('token');
      await apiClient.delete(`/warehouses/${id}?token=${token}`);
      toast.success('Gudang berhasil dihapus');
      loadWarehouses();
    } catch (error) {
      toast.error('Gagal menghapus gudang');
    }
  };

  const resetForm = () => {
    setFormData({ kode: '', nama: '', alamat: '', telepon: '', status: 'aktif' });
  };

  if (loading) return <div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="warehouses-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Gudang</h1>
          <p className="text-gray-600 mt-1">Kelola data gudang</p>
        </div>
        <Button onClick={() => { resetForm(); setEditing(null); setShowDialog(true); }} data-testid="add-warehouse-button" className="bg-gradient-to-r from-emerald-500 to-teal-600">
          <Plus className="w-4 h-4 mr-2" /> Tambah Gudang
        </Button>
      </div>

      <Card className="table-container">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Kode</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Nama</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Alamat</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Telepon</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {warehouses.map((wh) => (
                  <tr key={wh.id} className="hover:bg-gray-50" data-testid={`warehouse-row-${wh.kode}`}>
                    <td className="px-6 py-4 text-sm text-gray-900">{wh.kode}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{wh.nama}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{wh.alamat}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{wh.telepon}</td>
                    <td className="px-6 py-4"><span className={`px-2 py-1 text-xs rounded-full ${wh.status === 'aktif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>{wh.status}</span></td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => { setEditing(wh); setFormData({kode: wh.kode, nama: wh.nama, alamat: wh.alamat, telepon: wh.telepon, status: wh.status}); setShowDialog(true); }} data-testid={`edit-wh-${wh.kode}`}><Edit className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(wh.id)} data-testid={`delete-wh-${wh.kode}`}><Trash2 className="w-4 h-4 text-red-600" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent data-testid="warehouse-dialog">
          <DialogHeader><DialogTitle>{editing ? 'Edit Gudang' : 'Tambah Gudang'}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div><Label>Kode</Label><Input value={formData.kode} onChange={(e) => setFormData({ ...formData, kode: e.target.value })} required data-testid="input-kode" /></div>
            <div><Label>Nama</Label><Input value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} required data-testid="input-nama" /></div>
            <div><Label>Alamat</Label><Input value={formData.alamat} onChange={(e) => setFormData({ ...formData, alamat: e.target.value })} required data-testid="input-alamat" /></div>
            <div><Label>Telepon</Label><Input value={formData.telepon} onChange={(e) => setFormData({ ...formData, telepon: e.target.value })} required data-testid="input-telepon" /></div>
            <div><Label>Status</Label><Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}><SelectTrigger data-testid="select-status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="aktif">Aktif</SelectItem><SelectItem value="nonaktif">Nonaktif</SelectItem></SelectContent></Select></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>Batal</Button>
              <Button type="submit" data-testid="submit-warehouse" className="bg-gradient-to-r from-emerald-500 to-teal-600">{editing ? 'Update' : 'Simpan'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}