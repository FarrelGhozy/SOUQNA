import { lazy, useEffect } from 'react';
import { createBrowserRouter, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AccountLayout,
  AdminLayout,
  AuthLayout,
  MerchantLayout,
  PublicLayout,
} from '../layouts/index.js';
import { FloatingChatWidget } from '../features/chat/components/FloatingChatWidget.js';
import { useAuthStore } from '../stores/useAuthStore.js';
import { useCartStore } from '../stores/useCartStore.js';
import { registerChatAuthRequiredHandler } from '../stores/useChatStore.js';
import { HomePage } from '../pages/public/HomePage.js';
import { SearchPage } from '../pages/public/SearchPage.js';
import { ProductDetailPage } from '../pages/public/ProductDetailPage.js';
import { StoreDetailPage } from '../pages/public/StoreDetailPage.js';
import { CategoryListPage } from '../pages/public/CategoryListPage.js';
import { LoginPage } from '../pages/auth/LoginPage.js';
import { RegisterPage } from '../pages/auth/RegisterPage.js';
import { ResetPasswordPage } from '../pages/auth/ResetPasswordPage.js';
import { ProfilePage } from '../pages/buyer/ProfilePage.js';
import { CartPage } from '../pages/buyer/CartPage.js';
import { CheckoutPage } from '../pages/buyer/CheckoutPage.js';
import { CheckoutSuccessPage } from '../pages/buyer/CheckoutSuccessPage.js';
import { OrdersPage } from '../pages/buyer/OrdersPage.js';
import { OrderDetailPage } from '../pages/buyer/OrderDetailPage.js';
import { BecomeMerchantPage } from '../pages/buyer/BecomeMerchantPage.js';
import { WishlistPage } from '../pages/buyer/WishlistPage.js';
import { ChatPage } from '../pages/buyer/ChatPage.js';
import { NotFoundPage } from '../pages/public/NotFoundPage.js';
import { RequireAdmin, RequireAuth, RequireMerchant } from './guards.js';

const MerchantDashboardPage = lazy(() =>
  import('../pages/merchant/MerchantDashboardPage.js').then((m) => ({
    default: m.MerchantDashboardPage,
  }))
);
const StoreProfilePage = lazy(() =>
  import('../pages/merchant/StoreProfilePage.js').then((m) => ({ default: m.StoreProfilePage }))
);
const MerchantProductsPage = lazy(() =>
  import('../pages/merchant/MerchantProductsPage.js').then((m) => ({
    default: m.MerchantProductsPage,
  }))
);
const MerchantProductFormPage = lazy(() =>
  import('../pages/merchant/MerchantProductFormPage.js').then((m) => ({
    default: m.MerchantProductFormPage,
  }))
);
const MerchantOrdersPage = lazy(() =>
  import('../pages/merchant/MerchantOrdersPage.js').then((m) => ({
    default: m.MerchantOrdersPage,
  }))
);

const AdminDashboardPage = lazy(() =>
  import('../pages/admin/AdminDashboardPage.js').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminUsersPage = lazy(() =>
  import('../pages/admin/AdminUsersPage.js').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminStoresPage = lazy(() =>
  import('../pages/admin/AdminStoresPage.js').then((m) => ({ default: m.AdminStoresPage }))
);
const AdminCategoriesPage = lazy(() =>
  import('../pages/admin/AdminCategoriesPage.js').then((m) => ({
    default: m.AdminCategoriesPage,
  }))
);
const AdminProductsPage = lazy(() =>
  import('../pages/admin/AdminProductsPage.js').then((m) => ({ default: m.AdminProductsPage }))
);
const AdminOrdersPage = lazy(() =>
  import('../pages/admin/AdminOrdersPage.js').then((m) => ({ default: m.AdminOrdersPage }))
);
const AdminVouchersPage = lazy(() =>
  import('../pages/admin/AdminVouchersPage.js').then((m) => ({ default: m.AdminVouchersPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import('../pages/admin/AdminAuditLogsPage.js').then((m) => ({ default: m.AdminAuditLogsPage }))
);

function RootApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const hydrate = useAuthStore((s) => s.hydrate);
  const setSessionFromExternal = useAuthStore((s) => s.setSessionFromExternal);
  const loadCart = useCartStore((s) => s.loadCart);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    registerChatAuthRequiredHandler(() => {
      navigate('/login', { state: { from: location.pathname + location.search } });
    });
    return () => {
      registerChatAuthRequiredHandler(null);
    };
  }, [navigate, location.pathname, location.search]);

  useEffect(() => {
    const handleExternalAuth = () => setSessionFromExternal();
    const handleExternalCart = () => {
      void loadCart().catch(() => {});
    };
    window.addEventListener('souqna:auth-changed', handleExternalAuth);
    window.addEventListener('souqna:cart-changed', handleExternalCart);
    window.addEventListener('storage', handleExternalAuth);
    return () => {
      window.removeEventListener('souqna:auth-changed', handleExternalAuth);
      window.removeEventListener('souqna:cart-changed', handleExternalCart);
      window.removeEventListener('storage', handleExternalAuth);
    };
  }, [setSessionFromExternal, loadCart]);

  return (
    <>
      <Outlet />
      <FloatingChatWidget />
    </>
  );
}

export const router = createBrowserRouter([
  {
    element: <RootApp />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/search', element: <SearchPage /> },
          { path: '/categories', element: <CategoryListPage /> },
          { path: '/products/:productId', element: <ProductDetailPage /> },
          { path: '/stores/:storeId', element: <StoreDetailPage /> },
        ],
      },
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/register', element: <RegisterPage /> },
          { path: '/reset-password', element: <ResetPasswordPage /> },
        ],
      },
      {
        element: <AccountLayout />,
        children: [
          { path: '/cart', element: <CartPage /> },
          { path: '/checkout', element: <RequireAuth><CheckoutPage /></RequireAuth> },
          { path: '/checkout/success/:checkoutId', element: <RequireAuth><CheckoutSuccessPage /></RequireAuth> },
          { path: '/orders', element: <RequireAuth><OrdersPage /></RequireAuth> },
          { path: '/orders/:orderId', element: <RequireAuth><OrderDetailPage /></RequireAuth> },
          { path: '/wishlist', element: <RequireAuth><WishlistPage /></RequireAuth> },
          { path: '/chat', element: <RequireAuth><ChatPage /></RequireAuth> },
          { path: '/me', element: <RequireAuth><ProfilePage /></RequireAuth> },
          { path: '/become-merchant', element: <RequireAuth><BecomeMerchantPage /></RequireAuth> },
        ],
      },
      {
        element: <MerchantLayout />,
        children: [
          { path: '/merchant', element: <RequireMerchant><MerchantDashboardPage /></RequireMerchant> },
          { path: '/merchant/store', element: <RequireMerchant><StoreProfilePage /></RequireMerchant> },
          { path: '/merchant/products', element: <RequireMerchant><MerchantProductsPage /></RequireMerchant> },
          { path: '/merchant/products/new', element: <RequireMerchant><MerchantProductFormPage /></RequireMerchant> },
          { path: '/merchant/products/:productId/edit', element: <RequireMerchant><MerchantProductFormPage /></RequireMerchant> },
          { path: '/merchant/orders', element: <RequireMerchant><MerchantOrdersPage /></RequireMerchant> },
          { path: '/merchant/orders/:orderId', element: <RequireMerchant><OrderDetailPage /></RequireMerchant> },
        ],
      },
      {
        element: <AdminLayout />,
        children: [
          { path: '/admin', element: <RequireAdmin><AdminDashboardPage /></RequireAdmin> },
          { path: '/admin/users', element: <RequireAdmin><AdminUsersPage /></RequireAdmin> },
          { path: '/admin/stores', element: <RequireAdmin><AdminStoresPage /></RequireAdmin> },
          { path: '/admin/categories', element: <RequireAdmin><AdminCategoriesPage /></RequireAdmin> },
          { path: '/admin/products', element: <RequireAdmin><AdminProductsPage /></RequireAdmin> },
          { path: '/admin/orders', element: <RequireAdmin><AdminOrdersPage /></RequireAdmin> },
          { path: '/admin/vouchers', element: <RequireAdmin><AdminVouchersPage /></RequireAdmin> },
          { path: '/admin/audit-logs', element: <RequireAdmin><AdminAuditLogsPage /></RequireAdmin> },
        ],
      },
      {
        element: <PublicLayout />,
        children: [
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
