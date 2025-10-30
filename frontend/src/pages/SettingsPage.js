import React, { useState, useEffect } from 'react';
import { apiClient } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Building2, Save } from 'lucide-react';

export default function SettingsPage({ user }) {
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    nama: '',
    alamat: '',
    telepon: '',
    email: '',
    npwp: '',
    xendit_api_key: '',
    xendit_webhook_token: ''
  });

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await apiClient.get(`/settings?token=${token}`);
      setFormData(res.data);
    } catch (error) {
      toast.error('Gagal memuat pengaturan');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await apiClient.put(`/settings?token=${token}`, formData);
      toast.success('Pengaturan berhasil disimpan');
    } catch (error) {
      toast.error('Gagal menyimpan pengaturan');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div>
        <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Pengaturan</h1>
        <p className="text-gray-600 mt-1">Kelola pengaturan perusahaan</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Building2 className="w-5 h-5 mr-2" />
              Profil Perusahaan
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Nama Perusahaan</Label>
              <Input
                value={formData.nama}
                onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                placeholder="Nama toko/perusahaan"
                data-testid="input-nama"
              />
            </div>
            <div>
              <Label>Alamat</Label>
              <Input
                value={formData.alamat}
                onChange={(e) => setFormData({ ...formData, alamat: e.target.value })}
                placeholder="Alamat lengkap"
                data-testid="input-alamat"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Telepon</Label>
                <Input
                  value={formData.telepon}
                  onChange={(e) => setFormData({ ...formData, telepon: e.target.value })}
                  placeholder="08123456789"
                  data-testid="input-telepon"
                />
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@perusahaan.com"
                  data-testid="input-email"
                />
              </div>
            </div>
            <div>
              <Label>NPWP</Label>
              <Input
                value={formData.npwp}
                onChange={(e) => setFormData({ ...formData, npwp: e.target.value })}
                placeholder="00.000.000.0-000.000"
                data-testid="input-npwp"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pengaturan Xendit QRIS</CardTitle>
            <p className="text-sm text-gray-600 mt-2">
              Konfigurasi integrasi Xendit untuk pembayaran QRIS.
              Jika tidak diisi, sistem akan menggunakan mode simulasi.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Xendit API Key</Label>
              <Input
                type="password"
                value={formData.xendit_api_key || ''}
                onChange={(e) => setFormData({ ...formData, xendit_api_key: e.target.value })}
                placeholder="xnd_development_xxxxx"
                data-testid="input-xendit-key"
              />
              <p className="text-xs text-gray-500 mt-1">
                Dapatkan API key dari <a href="https://dashboard.xendit.co" target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">dashboard.xendit.co</a>
              </p>
            </div>
            <div>
              <Label>Xendit Webhook Token</Label>
              <Input
                type="password"
                value={formData.xendit_webhook_token || ''}
                onChange={(e) => setFormData({ ...formData, xendit_webhook_token: e.target.value })}
                placeholder="wt_xxxxxxxx"
                data-testid="input-xendit-webhook"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" data-testid="save-settings" className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700">
            <Save className="w-4 h-4 mr-2" />
            Simpan Pengaturan
          </Button>
        </div>
      </form>
    </div>
  );
}