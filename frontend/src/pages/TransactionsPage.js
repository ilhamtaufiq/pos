import React, { useState, useEffect } from 'react';
import { apiClient, getErrorMessage } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileText, Download, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function TransactionsPage({ user }) {
  const [transactions, setTransactions] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showDetailDialog, setShowDetailDialog] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = localStorage.getItem('token');
      const [transRes, whRes] = await Promise.all([
        apiClient.get(`/transactions?start_date=${startDate}T00:00:00&end_date=${endDate}T23:59:59&warehouse_id=${selectedWarehouse}&token=${token}`),
        apiClient.get(`/warehouses?token=${token}`)
      ]);
      setTransactions(transRes.data);
      setWarehouses(whRes.data);
    } catch (error) {
      toast.error('Gagal memuat data');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    loadData();
  };

  const viewDetail = async (transaction) => {
    setSelectedTransaction(transaction);
    setShowDetailDialog(true);
  };

  const downloadSuratJalan = async (transactionId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await apiClient.get(`/surat-jalan/${transactionId}/pdf?token=${token}`, {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `surat_jalan_${transactionId}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      
      toast.success('Surat jalan berhasil diunduh');
    } catch (error) {
      toast.error('Gagal mengunduh surat jalan');
    }
  };

  const printReceipt = (transaction) => {
    const printWindow = window.open('', '', 'width=300,height=600');
    printWindow.document.write(`
      <html>
        <head>
          <title>Struk - ${transaction.nomor_transaksi}</title>
          <style>
            body { font-family: 'Courier New', monospace; font-size: 12px; padding: 10px; }
            .header { text-align: center; margin-bottom: 10px; border-bottom: 1px dashed #000; padding-bottom: 10px; }
            .item { margin: 5px 0; }
            .total { border-top: 1px dashed #000; padding-top: 10px; margin-top: 10px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>STRUK PEMBAYARAN</h2>
            <p>${transaction.nomor_transaksi}</p>
            <p>${new Date(transaction.created_at).toLocaleString('id-ID')}</p>
            <p>Kasir: ${transaction.kasir_nama}</p>
          </div>
          ${transaction.items.map(item => `
            <div class="item">
              <div>${item.nama_product}</div>
              <div>${item.quantity} x Rp ${item.harga.toLocaleString('id-ID')} = Rp ${item.subtotal.toLocaleString('id-ID')}</div>
            </div>
          `).join('')}
          <div class="total">
            <div>Subtotal: Rp ${transaction.subtotal.toLocaleString('id-ID')}</div>
            <div>Pajak (11%): Rp ${transaction.pajak.toLocaleString('id-ID')}</div>
            <div>Diskon: Rp ${transaction.diskon.toLocaleString('id-ID')}</div>
            <div style="font-size: 16px; margin-top: 5px;">TOTAL: Rp ${transaction.total.toLocaleString('id-ID')}</div>
            <div>Bayar (${transaction.metode_pembayaran}): Rp ${transaction.jumlah_bayar.toLocaleString('id-ID')}</div>
            ${transaction.kembalian > 0 ? `<div>Kembalian: Rp ${transaction.kembalian.toLocaleString('id-ID')}</div>` : ''}
          </div>
          <div style="text-align: center; margin-top: 20px;">
            <p>Terima Kasih</p>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="transactions-page">
      <div>
        <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Transaksi</h1>
        <p className="text-gray-600 mt-1">Riwayat transaksi penjualan</p>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label>Tanggal Mulai</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                data-testid="input-start-date"
              />
            </div>
            <div>
              <Label>Tanggal Akhir</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                data-testid="input-end-date"
              />
            </div>
            <div>
              <Label>Gudang</Label>
              <Select value={selectedWarehouse || undefined} onValueChange={setSelectedWarehouse}>
                <SelectTrigger data-testid="select-warehouse">
                  <SelectValue placeholder="Semua Gudang" />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map(wh => (
                    <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button onClick={handleSearch} data-testid="search-button" className="w-full bg-gradient-to-r from-emerald-500 to-teal-600">
                Cari
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="table-container">
        <CardHeader>
          <CardTitle>Riwayat Transaksi</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Tanggal</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">No. Transaksi</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Kasir</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Metode</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {transactions.map((transaction) => (
                  <tr key={transaction.id} className="hover:bg-gray-50" data-testid={`transaction-row-${transaction.nomor_transaksi}`}>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {new Date(transaction.created_at).toLocaleString('id-ID')}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">{transaction.nomor_transaksi}</td>
                    <td className="px-6 py-4 text-sm text-gray-600">{transaction.kasir_nama}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                      Rp {transaction.total.toLocaleString('id-ID')}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{transaction.metode_pembayaran}</td>
                    <td className="px-6 py-4">
                      <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-700">
                        {transaction.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => viewDetail(transaction)}
                          data-testid={`detail-button-${transaction.nomor_transaksi}`}
                          title="Lihat Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => printReceipt(transaction)}
                          data-testid={`print-receipt-${transaction.nomor_transaksi}`}
                          title="Print Struk"
                        >
                          <FileText className="w-4 h-4 text-blue-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => downloadSuratJalan(transaction.id)}
                          data-testid={`download-surat-jalan-${transaction.nomor_transaksi}`}
                          title="Download Surat Jalan"
                        >
                          <Download className="w-4 h-4 text-emerald-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {transactions.length === 0 && (
              <div className="text-center py-12 text-gray-500" data-testid="empty-transactions">
                Tidak ada transaksi
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-2xl" data-testid="transaction-detail-dialog">
          <DialogHeader>
            <DialogTitle>Detail Transaksi</DialogTitle>
          </DialogHeader>
          {selectedTransaction && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-gray-600">No. Transaksi</Label>
                  <p className="font-semibold">{selectedTransaction.nomor_transaksi}</p>
                </div>
                <div>
                  <Label className="text-gray-600">Tanggal</Label>
                  <p className="font-semibold">
                    {new Date(selectedTransaction.created_at).toLocaleString('id-ID')}
                  </p>
                </div>
                <div>
                  <Label className="text-gray-600">Kasir</Label>
                  <p className="font-semibold">{selectedTransaction.kasir_nama}</p>
                </div>
                <div>
                  <Label className="text-gray-600">Metode Pembayaran</Label>
                  <p className="font-semibold">{selectedTransaction.metode_pembayaran}</p>
                </div>
              </div>

              <div>
                <Label className="text-gray-600 mb-2 block">Item Transaksi</Label>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Produk</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Qty</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Harga</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {selectedTransaction.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 text-sm">{item.nama_product}</td>
                          <td className="px-4 py-2 text-sm">{item.quantity}</td>
                          <td className="px-4 py-2 text-sm">Rp {item.harga.toLocaleString('id-ID')}</td>
                          <td className="px-4 py-2 text-sm font-semibold">
                            Rp {item.subtotal.toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-semibold">Rp {selectedTransaction.subtotal.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Pajak (11%)</span>
                  <span className="font-semibold">Rp {selectedTransaction.pajak.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Diskon</span>
                  <span className="font-semibold text-red-600">
                    -Rp {selectedTransaction.diskon.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="font-bold text-lg">TOTAL</span>
                  <span className="font-bold text-xl text-emerald-600">
                    Rp {selectedTransaction.total.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Bayar</span>
                  <span className="font-semibold">Rp {selectedTransaction.jumlah_bayar.toLocaleString('id-ID')}</span>
                </div>
                {selectedTransaction.kembalian > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Kembalian</span>
                    <span className="font-semibold">Rp {selectedTransaction.kembalian.toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  onClick={() => printReceipt(selectedTransaction)}
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Print Struk
                </Button>
                <Button
                  onClick={() => downloadSuratJalan(selectedTransaction.id)}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download Surat Jalan
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
