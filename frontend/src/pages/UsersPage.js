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

export default function UsersPage({ user }) {
  const [users, setUsers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({ username: '', password: '', nama: '', email: '', role: 'Kasir', warehouse_id: '', status: 'aktif' });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      const [usersRes, whRes] = await Promise.all([
        apiClient.get(`/users?token=${token}`),
        apiClient.get(`/warehouses?token=${token}`)
      ]);
      setUsers(usersRes.data);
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
      if (editing) {
        const updateData = { ...formData };
        if (!updateData.password) delete updateData.password;
        await apiClient.put(`/users/${editing.id}?token=${token}`, updateData);
        toast.success('User berhasil diupdate');
      } else {
        await apiClient.post(`/users?token=${token}`, formData);
        toast.success('User berhasil ditambahkan');
      }
      setShowDialog(false);
      setEditing(null);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menyimpan user');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus user ini?')) return;
    try {
      const token = localStorage.getItem('token');
      await apiClient.delete(`/users/${id}?token=${token}`);
      toast.success('User berhasil dihapus');
      loadData();
    } catch (error) {
      toast.error('Gagal menghapus user');
    }
  };

  const resetForm = () => {
    setFormData({ username: '', password: '', nama: '', email: '', role: 'Kasir', warehouse_id: '', status: 'aktif' });
  };

  if (loading) return <div className="flex items-center justify-center h-96"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="users-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Pengguna</h1>
          <p className="text-gray-600 mt-1">Kelola data pengguna</p>
        </div>
        <Button onClick={() => { resetForm(); setEditing(null); setShowDialog(true); }} data-testid="add-user-button" className="bg-gradient-to-r from-emerald-500 to-teal-600">
          <Plus className="w-4 h-4 mr-2" /> Tambah User
        </Button>
      </div>

      <Card className="table-container">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Username</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Nama</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50" data-testid={`user-row-${u.username}`}>
                    <td className="px-6 py-4 text-sm text-gray-900">{u.username}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{u.nama}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{u.email || '-'}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{u.role}</td>
                    <td className="px-6 py-4"><span className={`px-2 py-1 text-xs rounded-full ${u.status === 'aktif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>{u.status}</span></td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => { setEditing(u); setFormData({username: u.username, password: '', nama: u.nama, email: u.email || '', role: u.role, warehouse_id: u.warehouse_id || '', status: u.status}); setShowDialog(true); }} data-testid={`edit-user-${u.username}`}><Edit className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(u.id)} data-testid={`delete-user-${u.username}`}><Trash2 className="w-4 h-4 text-red-600" /></Button>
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
        <DialogContent data-testid="user-dialog">
          <DialogHeader><DialogTitle>{editing ? 'Edit User' : 'Tambah User'}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div><Label>Username</Label><Input value={formData.username} onChange={(e) => setFormData({ ...formData, username: e.target.value })} required disabled={!!editing} data-testid="input-username" /></div>
            <div><Label>Password {editing && '(kosongkan jika tidak diubah)'}</Label><Input type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} required={!editing} data-testid="input-password" /></div>
            <div><Label>Nama</Label><Input value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} required data-testid="input-nama" /></div>
            <div><Label>Email</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} data-testid="input-email" /></div>
            <div><Label>Role</Label><Select value={formData.role} onValueChange={(value) => setFormData({ ...formData, role: value })}><SelectTrigger data-testid="select-role"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Admin">Admin</SelectItem><SelectItem value="Manager">Manager</SelectItem><SelectItem value="Kasir">Kasir</SelectItem><SelectItem value="Warehouse Staff">Warehouse Staff</SelectItem></SelectContent></Select></div>
            <div><Label>Gudang</Label><Select value={formData.warehouse_id} onValueChange={(value) => setFormData({ ...formData, warehouse_id: value })}><SelectTrigger data-testid="select-warehouse"><SelectValue placeholder="Pilih gudang (opsional)" /></SelectTrigger><SelectContent><SelectItem value="">Tidak ada</SelectItem>{warehouses.map(wh => <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>)}</SelectContent></Select></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>Batal</Button>
              <Button type="submit" data-testid="submit-user" className="bg-gradient-to-r from-emerald-500 to-teal-600">{editing ? 'Update' : 'Simpan'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}