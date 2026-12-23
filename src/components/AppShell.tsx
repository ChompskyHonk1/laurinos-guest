import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { BottomTabBar } from './BottomTabBar';
import { FloatingCartButton } from './FloatingCartButton';

/** Centered 480px column. Desktop is simply this phone-width column. */
export function AppShell() {
  const location = useLocation();
  const { itemCount } = useCart();
  const path = location.pathname;
  const isItemDetail = /^\/menu\/[^/]+\/?$/.test(path);
  const isAuthPage = /^\/(sign-in|sign-up|forgot-password|reset-password|sign-out)\/?$/.test(path);
  const hideChrome =
    isItemDetail ||
    isAuthPage ||
    path === '/cart' ||
    path === '/checkout' ||
    path.startsWith('/orders/');
  const showFloatingCart = !hideChrome && itemCount > 0;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  return (
    <div className={`app-column flex min-h-dvh flex-col ${showFloatingCart ? 'has-cart' : ''}`}>
      <main className="flex-1">
        <Outlet />
      </main>
      {!hideChrome && (
        <>
          <FloatingCartButton />
          <BottomTabBar />
        </>
      )}
    </div>
  );
}
