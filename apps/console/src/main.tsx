'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createKit } from '@able.online/design';
import { Button, DesignProvider } from '@able.online/design/react';
import '@able.online/design/styles.css';
import './styles.css';
import { focusTitle } from './navigation';
import { Line } from './Line';
import { Kiosk } from './Kiosk';

const params = new URLSearchParams(location.search);
const kiosk = location.pathname.startsWith('/kiosk');
const purpose = params.get('purpose');
const language = params.get('language');
const kit = createKit({
  language: language === 'friendly' || language === 'technical' ? language : kiosk ? 'friendly' : 'technical',
  purpose: purpose === 'marketing' || purpose === 'product' ? purpose : 'machine',
});

function App() {
  const [path, navigate] = useState(location.pathname);
  const [dark, setDark] = useState((params.get('scheme') ?? sessionStorage.getItem('scheme') ?? (kiosk ? 'light' : 'dark')) === 'dark');
  useEffect(() => {
    const sync = () => navigate(location.pathname);
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  useLayoutEffect(() => {
    document.title = document.querySelector('h1')?.textContent + (kiosk ? ' · North Quay · Parcel Room' : ' · Line 4 · North Works');
    focusTitle();
  }, [path]);
  const theme = <Button onPress={() => {
    const scheme = dark ? 'light' : 'dark';
    sessionStorage.setItem('scheme', scheme);
    const url = new URL(location.href);
    url.searchParams.set('scheme', scheme);
    history.replaceState(null, '', url);
    setDark(!dark);
  }}>{dark ? 'Light' : 'Dark'} mode</Button>;
  return <DesignProvider paint kit={kit} scheme={kiosk && !params.has('scheme') ? 'auto' : dark ? 'dark' : 'light'} className={kiosk ? 'shell kiosk' : 'shell line'}>
    {kiosk ? <Kiosk path={path} /> : <Line path={path} theme={theme} />}
  </DesignProvider>;
}

createRoot(document.getElementById('root')!).render(<App />);
