import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { DesignProvider, RouterProvider } from '@able.online/design/react';
import '@able.online/design/styles.css';
import './app.css';
import { applyToPage, kitFor, usePrefs } from './app/prefs';
import { match, navigate, useRoute } from './app/router';
import { Shell } from './app/Shell';
import { OverviewPage } from './pages/Overview';
import { InboxPage } from './pages/Inbox';
import { OrdersPage } from './pages/Orders';
import { OrderDetail } from './pages/OrderDetail';
import { OrderForm } from './pages/OrderForm';
import { CustomersPage, ShipmentsPage, ReturnsPage, ProductsPage, SuppliersPage, PeoplePage, AuditPage, PriceListsPage, ImportsPage } from './pages/Directories';
import { CustomerDetail, ShipmentDetail } from './pages/RecordDetails';
import { ImportPage } from './pages/Import';
import { RulesPage, RuleEditor } from './pages/Rules';
import { SettingsPage } from './pages/Settings';
import { ReportsPage } from './pages/Reports';
import { StockPage } from './pages/Stock';
import { SignInPage } from './pages/SignIn';
import { NotFound } from './pages/NotFound';

const routes: ReadonlyArray<[string, (p: Record<string, string>) => ReactNode]> = [
  ['/', () => <OverviewPage />],
  ['/inbox', () => <InboxPage />],
  ['/orders', () => <OrdersPage />],
  ['/orders/new', () => <OrderForm key="new" />],
  ['/orders/:id', ({ id }) => <OrderDetail key={id} id={id!} />],
  ['/orders/:id/edit', ({ id }) => <OrderForm key={id} id={id!} />],
  ['/shipments', () => <ShipmentsPage />],
  ['/shipments/:id', ({ id }) => <ShipmentDetail key={id} id={id!} />],
  ['/returns', () => <ReturnsPage />],
  ['/products', () => <ProductsPage />],
  ['/stock', () => <StockPage />],
  ['/suppliers', () => <SuppliersPage />],
  ['/imports', () => <ImportsPage />],
  ['/imports/new', () => <ImportPage key="import" />],
  ['/welcome', () => <ImportPage key="welcome" welcome />],
  ['/customers', () => <CustomersPage />],
  ['/customers/:id', ({ id }) => <CustomerDetail key={id} id={id!} />],
  ['/price-lists', () => <PriceListsPage />],
  ['/reports', () => <ReportsPage />],
  ['/rules', () => <RulesPage />],
  ['/rules/:id', ({ id }) => <RuleEditor id={id!} />],
  ['/people', () => <PeoplePage />],
  ['/audit-log', () => <AuditPage />],
  ['/settings', () => <SettingsPage section="general" />],
  ['/settings/:section', ({ section }) => <SettingsPage key={section} section={section!} />],
];

function App() {
  const prefs = usePrefs();
  const { path } = useRoute();
  const found = routes.flatMap(([pattern, render]) => {
    const params = match(pattern, path);
    return params ? [render(params)] : [];
  })[0];
  return (
    <DesignProvider kit={kitFor(prefs)} scheme={prefs.scheme} paint>
      <RouterProvider navigate={navigate}>
        {path === '/sign-in' ? <SignInPage /> : <Shell bare={path === '/welcome'}>{found ?? <NotFound />}</Shell>}
      </RouterProvider>
    </DesignProvider>
  );
}

applyToPage();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
