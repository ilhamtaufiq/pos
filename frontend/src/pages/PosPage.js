import React, { useState, useEffect } from 'react';
import { apiClient, getErrorMessage } from '../App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Camera, Search, Plus, Minus, Trash2, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import { Html5Qrcode } from 'html5-qrcode';

export default function PosPage({ user }) {
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedWarehouse, setSelectedWarehouse] = useState('');
  const [cart, setCart] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [scanning, setScanning] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [jumlahBayar, setJumlahBayar] = useState('');
  const [diskon, setDiskon] = useState(0);

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      const token = localStorage.getItem('token');
      const [prodRes, whRes] = await Promise.all([
        apiClient.get(`/products?token=${token}`),
        apiClient.get(`/warehouses?token=${token}`)
      ]);
      setProducts(prodRes.data.filter(p => p.status === 'aktif'));
      setWarehouses(whRes.data.filter(w => w.status === 'aktif'));
      
      if (whRes.data.length > 0) {
        setSelectedWarehouse(user.warehouse_id || whRes.data[0].id);
      }
    } catch (error) {
      toast.error('Gagal memuat data');
    }
  };

  const startScanning = async () => {
    setScanning(true);
    try {
      const html5QrCode = new Html5Qrcode("qr-reader");
      const config = { fps: 10, qrbox: { width: 250, height: 250 } };
      
      await html5QrCode.start(
        { facingMode: "environment" },
        config,
        (decodedText) => {
          const product = products.find(p => p.kode === decodedText);
          if (product) {
            addToCart(product);
            html5QrCode.stop();
            setScanning(false);
            toast.success(`Produk ${product.nama} ditambahkan`);
          }
        },
        (errorMessage) => {
          // Silent error - scanning continues
        }
      );
    } catch (error) {
      toast.error('Gagal membuka kamera');
      setScanning(false);
    }
  };

  const addToCart = (product) => {
    const existing = cart.find(item => item.product_id === product.id);
    if (existing) {
      setCart(cart.map(item => 
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1, subtotal: (item.quantity + 1) * item.harga }
          : item
      ));
    } else {
      setCart([...cart, {
        product_id: product.id,
        nama_product: product.nama,
        quantity: 1,
        harga: product.harga_jual,
        subtotal: product.harga_jual
      }]);
    }
  };

  const updateQuantity = (productId, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart(cart.map(item =>
      item.product_id === productId
        ? { ...item, quantity: newQuantity, subtotal: newQuantity * item.harga }
        : item
    ));
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.product_id !== productId));
  };

  const subtotal = cart.reduce((sum, item) => sum + item.subtotal, 0);
  const pajak = subtotal * 0.11; // PPN 11%
  const total = subtotal + pajak - diskon;
  const kembalian = parseFloat(jumlahBayar) - total;

  const handleCheckout = async () => {
    if (!selectedWarehouse) {
      toast.error('Pilih gudang terlebih dahulu');
      return;
    }
    if (cart.length === 0) {
      toast.error('Keranjang masih kosong');
      return;
    }
    setShowPaymentDialog(true);
  };

  const processPayment = async () => {
    if (paymentMethod === 'Cash' && parseFloat(jumlahBayar) < total) {
      toast.error('Jumlah bayar kurang');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const transactionData = {
        warehouse_id: selectedWarehouse,
        items: cart,
        subtotal,
        diskon,
        pajak,
        total,
        metode_pembayaran: paymentMethod,
        jumlah_bayar: parseFloat(jumlahBayar) || total,
        kembalian: paymentMethod === 'Cash' ? kembalian : 0,
        status: 'selesai',
        kasir_id: user.id,
        kasir_nama: user.nama,
        nomor_transaksi: ''
      };

      const res = await apiClient.post(`/transactions?token=${token}`, transactionData);
      
      toast.success('Transaksi berhasil!');
      
      // Print receipt
      printReceipt(res.data);
      
      // Reset
      setCart([]);
      setDiskon(0);
      setJumlahBayar('');
      setShowPaymentDialog(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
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

  const filteredProducts = products.filter(p =>
    p.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.kode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6" data-testid="pos-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900" style={{ fontFamily: 'Space Grotesk' }}>Kasir (POS)</h1>
          <p className="text-gray-600 mt-1">Sistem kasir dan transaksi</p>
        </div>
        <Select value={selectedWarehouse} onValueChange={setSelectedWarehouse}>
          <SelectTrigger className="w-64" data-testid="select-warehouse">
            <SelectValue placeholder="Pilih Gudang" />
          </SelectTrigger>
          <SelectContent>
            {warehouses.map(wh => (
              <SelectItem key={wh.id} value={wh.id}>{wh.nama}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product List */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Daftar Produk</CardTitle>
              <div className="flex gap-2 mt-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="Cari produk..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                    data-testid="search-product"
                  />
                </div>
                <Button onClick={startScanning} data-testid="scan-button" className="bg-gradient-to-r from-blue-500 to-blue-600">
                  <Camera className="w-4 h-4 mr-2" />
                  Scan QR
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto">
                {filteredProducts.map(product => (
                  <button
                    key={product.id}
                    onClick={() => addToCart(product)}
                    data-testid={`product-card-${product.kode}`}
                    className="p-4 bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl hover:shadow-lg transition-all text-left"
                  >
                    <p className="font-semibold text-gray-900 text-sm">{product.nama}</p>
                    <p className="text-xs text-gray-600 mt-1">{product.kode}</p>
                    <p className="text-emerald-600 font-bold mt-2">Rp {product.harga_jual.toLocaleString('id-ID')}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Cart */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Keranjang</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-[300px] overflow-y-auto">
                {cart.length === 0 ? (
                  <p className="text-center text-gray-500 py-8" data-testid="empty-cart">Keranjang kosong</p>
                ) : (
                  cart.map(item => (
                    <div key={item.product_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg" data-testid={`cart-item-${item.product_id}`}>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{item.nama_product}</p>
                        <p className="text-xs text-gray-600">Rp {item.harga.toLocaleString('id-ID')}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => updateQuantity(item.product_id, item.quantity - 1)} data-testid={`decrease-qty-${item.product_id}`}>
                          <Minus className="w-3 h-3" />
                        </Button>
                        <span className="w-8 text-center font-medium" data-testid={`qty-${item.product_id}`}>{item.quantity}</span>
                        <Button size="sm" variant="outline" onClick={() => updateQuantity(item.product_id, item.quantity + 1)} data-testid={`increase-qty-${item.product_id}`}>
                          <Plus className="w-3 h-3" />
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => removeFromCart(item.product_id)} data-testid={`remove-${item.product_id}`}>
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium" data-testid="subtotal">Rp {subtotal.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Pajak (11%)</span>
                <span className="font-medium" data-testid="pajak">Rp {pajak.toLocaleString('id-ID')}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Diskon</span>
                <Input
                  type="number"
                  value={diskon}
                  onChange={(e) => setDiskon(parseFloat(e.target.value) || 0)}
                  className="w-32 h-8 text-right"
                  placeholder="0"
                  data-testid="input-diskon"
                />
              </div>
              <div className="border-t pt-3 flex justify-between">
                <span className="font-bold">TOTAL</span>
                <span className="font-bold text-xl text-emerald-600" data-testid="total">Rp {total.toLocaleString('id-ID')}</span>
              </div>
              <Button
                onClick={handleCheckout}
                disabled={cart.length === 0}
                data-testid="checkout-button"
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700"
              >
                <ShoppingCart className="w-4 h-4 mr-2" />
                Bayar
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Scanner Modal */}
      {scanning && (
        <div className="scanner-overlay" data-testid="scanner-overlay">
          <div className="bg-white rounded-xl p-6 max-w-md w-full">
            <div className="text-center mb-4">
              <h3 className="text-xl font-bold">Scan QR Code Produk</h3>
            </div>
            <div id="qr-reader" className="w-full"></div>
            <Button onClick={() => setScanning(false)} className="w-full mt-4" variant="outline">Tutup</Button>
          </div>
        </div>
      )}

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent data-testid="payment-dialog">
          <DialogHeader>
            <DialogTitle>Pembayaran</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Metode Pembayaran</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger data-testid="select-payment-method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash">Tunai</SelectItem>
                  <SelectItem value="Card">Kartu Debit/Kredit</SelectItem>
                  <SelectItem value="QRIS">QRIS</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span>Total Bayar:</span>
                <span className="font-bold text-xl">Rp {total.toLocaleString('id-ID')}</span>
              </div>
            </div>

            {paymentMethod === 'Cash' && (
              <>
                <div>
                  <Label>Jumlah Bayar</Label>
                  <Input
                    type="number"
                    value={jumlahBayar}
                    onChange={(e) => setJumlahBayar(e.target.value)}
                    placeholder="Masukkan jumlah bayar"
                    data-testid="input-jumlah-bayar"
                  />
                </div>
                {jumlahBayar && parseFloat(jumlahBayar) >= total && (
                  <div className="bg-emerald-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-600">Kembalian</p>
                    <p className="text-2xl font-bold text-emerald-600" data-testid="kembalian">Rp {kembalian.toLocaleString('id-ID')}</p>
                  </div>
                )}
              </>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setShowPaymentDialog(false)} className="flex-1">Batal</Button>
              <Button onClick={processPayment} data-testid="process-payment-button" className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-600">Proses Pembayaran</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}