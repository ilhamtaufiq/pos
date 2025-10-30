import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import '@/App.css';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';

// Pages
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import ProductsPage from './pages/ProductsPage';
import WarehousesPage from './pages/WarehousesPage';
import UsersPage from './pages/UsersPage';
import StockPage from './pages/StockPage';
import StockTransferPage from './pages/StockTransferPage';
import TransactionsPage from './pages/TransactionsPage';
import PosPage from './pages/PosPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import Layout from './components/Layout';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const apiClient = axios.create({
  baseURL: API,
});

// Helper function to format error messages
export const getErrorMessage = (error) => {
  if (!error.response) return 'Terjadi kesalahan koneksi';
  
  const detail = error.response.data?.detail;
  
  // If detail is an array (validation errors)
  if (Array.isArray(detail)) {
    return detail.map(err => err.msg || JSON.stringify(err)).join(', ');
  }
  
  // If detail is a string
  if (typeof detail === 'string') {
    return detail;
  }
  
  // If detail is an object
  if (typeof detail === 'object') {
    return JSON.stringify(detail);
  }
  
  return 'Terjadi kesalahan';
};

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      apiClient.get('/auth/me', { params: { token } })
        .then(res => {
          setUser(res.data);
        })
        .catch(() => {
          localStorage.removeItem('token');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (username, password) => {
    try {
      const res = await apiClient.post('/auth/login', { username, password });
      localStorage.setItem('token', res.data.access_token);
      setUser(res.data.user);
      toast.success('Login berhasil!');
      return true;
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Login gagal');
      return false;
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    toast.success('Logout berhasil');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={
            user ? <Navigate to="/" /> : <LoginPage onLogin={login} />
          } />
          
          <Route path="/" element={
            user ? <Layout user={user} onLogout={logout} /> : <Navigate to="/login" />
          }>
            <Route index element={<Dashboard user={user} />} />
            <Route path="products" element={<ProductsPage user={user} />} />
            <Route path="warehouses" element={<WarehousesPage user={user} />} />
            <Route path="users" element={<UsersPage user={user} />} />
            <Route path="stock" element={<StockPage user={user} />} />
            <Route path="stock-transfer" element={<StockTransferPage user={user} />} />
            <Route path="transactions" element={<TransactionsPage user={user} />} />
            <Route path="pos" element={<PosPage user={user} />} />
            <Route path="reports" element={<ReportsPage user={user} />} />
            <Route path="settings" element={<SettingsPage user={user} />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </>
  );
}

export default App;