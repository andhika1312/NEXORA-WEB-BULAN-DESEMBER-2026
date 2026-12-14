import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Shell from './components/Shell';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Product from './pages/Product';
import Checkout from './pages/Checkout';
import { Pay } from './pages/PayFlow';
import Invoice from './pages/Invoice';
import Contact from './pages/Contact';
import { Orders, Favorites } from './pages/Lists';

const AdminShell = lazy(() => import('./admin/AdminShell'));
const Login = lazy(() => import('./admin/Login'));
const Overview = lazy(() => import('./admin/Overview'));
const Products = lazy(() => import('./admin/Products'));
const Transactions = lazy(() => import('./admin/Transactions'));
const Categories = lazy(() => import('./admin/Categories'));
const Settings = lazy(() => import('./admin/Settings'));
const Points = lazy(() => import('./admin/Points'));
const Team = lazy(() => import('./admin/Team'));
const Activity = lazy(() => import('./admin/Activity'));
const CustomerAuth = lazy(() => import('./pages/CustomerAuth'));
const AccountShell = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountShell })));
const AccountHome = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountHome })));
const AccountOrders = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountOrders })));
const AccountPoints = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountPoints })));
const AccountProfile = lazy(() => import('./pages/Account').then((m) => ({ default: m.AccountProfile })));
const SellerList = lazy(() => import('./admin/Sellers').then((m) => ({ default: m.SellerList })));
const SellerDetail = lazy(() => import('./admin/Sellers').then((m) => ({ default: m.SellerDetail })));
const SellerShell = lazy(() => import('./seller/Seller').then((m) => ({ default: m.SellerShell })));
const SellerHome = lazy(() => import('./seller/Seller').then((m) => ({ default: m.SellerHome })));
const SellerProducts = lazy(() => import('./seller/Seller').then((m) => ({ default: m.SellerProducts })));
const SellerHistory = lazy(() => import('./seller/Seller').then((m) => ({ default: m.SellerHistory })));
const SellerProfile = lazy(() => import('./seller/Seller').then((m) => ({ default: m.SellerProfile })));

export default function App() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-400">Memuat…</div>}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="katalog" element={<Catalog />} />
          <Route path="produk/:id" element={<Product />} />
          <Route path="checkout/:id" element={<Checkout />} />
          <Route path="bayar/:id" element={<Pay />} />
          <Route path="invoice/:id" element={<Invoice />} />
          <Route path="kontak/:id" element={<Contact />} />
          <Route path="pesanan" element={<Orders />} />
          <Route path="favorit" element={<Favorites />} />
          <Route path="masuk" element={<CustomerAuth />} />
          <Route path="akun" element={<AccountShell />}>
            <Route index element={<AccountHome />} />
            <Route path="riwayat" element={<AccountOrders />} />
            <Route path="poin" element={<AccountPoints />} />
            <Route path="profil" element={<AccountProfile />} />
          </Route>
        </Route>
        <Route path="admin/masuk" element={<Login mode="admin" />} />
        <Route path="admin" element={<AdminShell />}>
          <Route index element={<Overview />} />
          <Route path="produk" element={<Products />} />
          <Route path="transaksi" element={<Transactions />} />
          <Route path="seller" element={<SellerList />} />
          <Route path="seller/:uid" element={<SellerDetail />} />
          <Route path="tim" element={<Team />} />
          <Route path="poin" element={<Points />} />
          <Route path="aktivitas" element={<Activity />} />
          <Route path="kategori" element={<Categories />} />
          <Route path="pengaturan" element={<Settings />} />
        </Route>
        <Route path="seller/masuk" element={<Login mode="seller" />} />
        <Route path="seller" element={<SellerShell />}>
          <Route index element={<SellerHome />} />
          <Route path="produk" element={<SellerProducts />} />
          <Route path="riwayat" element={<SellerHistory />} />
          <Route path="profil" element={<SellerProfile />} />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Suspense>
  );
}
