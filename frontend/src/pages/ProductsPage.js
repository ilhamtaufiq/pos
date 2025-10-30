import React, { useState, useEffect } from 'react';
import { apiClient, getErrorMessage } from '../App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Edit, Trash2, QrCode } from 'lucide-react';
import { toast } from 'sonner';

export default function ProductsPage({ user }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [showQRDialog, setShowQRDialog] = useState(false);
  const [selectedQR, setSelectedQR] = useState(null);
  const [formData, setFormData] = useState({
    kode: '',
    nama: '',
    kategori: '',
    harga_beli: '',
    harga_jual: '',
    status: 'aktif'
  });

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/products?token=${token}`);
      setProducts(res.data);
    } catch (error) {
      toast.error('Gagal memuat data produk');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const data = {
        ...formData,
        harga_beli: parseFloat(formData.harga_beli),
        harga_jual: parseFloat(formData.harga_jual)
      };

      if (editingProduct) {
        await apiClient.put(`/products/${editingProduct.id}?token=${token}`, data);
        toast.success('Produk berhasil diupdate');
      } else {
        await apiClient.post(`/products?token=${token}`, data);
        toast.success('Produk berhasil ditambahkan');
      }

      setShowDialog(false);
      setEditingProduct(null);
      resetForm();
      loadProducts();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Gagal menyimpan produk');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Yakin ingin menghapus produk ini?')) return;

    try {
      const token = localStorage.getItem('token');
      await apiClient.delete(`/products/${id}?token=${token}`);
      toast.success('Produk berhasil dihapus');
      loadProducts();
    } catch (error) {
      toast.error('Gagal menghapus produk');
    }
  };

  const resetForm = () => {
    setFormData({
      kode: '',
      nama: '',
      kategori: '',
      harga_beli: '',
      harga_jual: '',
      status: 'aktif'
    });
  };

  const openEditDialog = (product) => {
    setEditingProduct(product);
    setFormData({
      kode: product.kode,
      nama: product.nama,
      kategori: product.kategori,
      harga_beli: product.harga_beli.toString(),
      harga_jual: product.harga_jual.toString(),
      status: product.status
    });
    setShowDialog(true);
  };

  const showQRCode = (product) => {
    setSelectedQR(product);
    setShowQRDialog(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="products-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Produk</h1>
          <p className="text-gray-600 mt-1">Kelola data produk</p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setEditingProduct(null);
            setShowDialog(true);
          }}
          data-testid="add-product-button"
          className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Tambah Produk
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
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Kategori</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Harga Beli</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Harga Jual</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50" data-testid={`product-row-${product.kode}`}>
                    <td className="px-6 py-4 text-sm text-gray-900">{product.kode}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{product.nama}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{product.kategori}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">Rp {product.harga_beli.toLocaleString('id-ID')}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">Rp {product.harga_jual.toLocaleString('id-ID')}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        product.status === 'aktif' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {product.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => showQRCode(product)} data-testid={`qr-button-${product.kode}`}>
                          <QrCode className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEditDialog(product)} data-testid={`edit-button-${product.kode}`}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(product.id)} data-testid={`delete-button-${product.kode}`}>
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent data-testid="product-dialog">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Produk' : 'Tambah Produk'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Kode Produk</Label>
              <Input
                value={formData.kode}
                onChange={(e) => setFormData({ ...formData, kode: e.target.value })}
                placeholder="Contoh: PRD001"
                required
                data-testid="input-kode"
              />
            </div>
            <div className="space-y-2">
              <Label>Nama Produk</Label>
              <Input
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                placeholder="Nama produk"
                required
                data-testid="input-nama"
              />
            </div>
            <div className="space-y-2">
              <Label>Kategori</Label>
              <Input
                value={formData.kategori}
                onChange={(e) => setFormData({ ...formData, kategori: e.target.value })}
                placeholder="Kategori produk"
                required
                data-testid="input-kategori"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Harga Beli</Label>
                <Input
                  type="number"
                  value={formData.harga_beli}
                  onChange={(e) => setFormData({ ...formData, harga_beli: e.target.value })}
                  placeholder="0"
                  required
                  data-testid="input-harga-beli"
                />
              </div>
              <div className="space-y-2">
                <Label>Harga Jual</Label>
                <Input
                  type="number"
                  value={formData.harga_jual}
                  onChange={(e) => setFormData({ ...formData, harga_jual: e.target.value })}
                  placeholder="0"
                  required
                  data-testid="input-harga-jual"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                <SelectTrigger data-testid="select-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aktif">Aktif</SelectItem>
                  <SelectItem value="nonaktif">Nonaktif</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowDialog(false)}>Batal</Button>
              <Button type="submit" data-testid="submit-product" className="bg-gradient-to-r from-emerald-500 to-teal-600">
                {editingProduct ? 'Update' : 'Simpan'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* QR Code Dialog */}
      <Dialog open={showQRDialog} onOpenChange={setShowQRDialog}>
        <DialogContent data-testid="qr-dialog">
          <DialogHeader>
            <DialogTitle>QR Code - {selectedQR?.nama}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center p-6">
            {selectedQR?.qr_code && (
              <img src={selectedQR.qr_code} alt="QR Code" className="w-64 h-64" data-testid="qr-code-image" />
            )}
            <p className="mt-4 text-sm text-gray-600">Kode: {selectedQR?.kode}</p>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowQRDialog(false)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}