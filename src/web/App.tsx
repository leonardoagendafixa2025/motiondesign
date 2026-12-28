import React, { useEffect, useState } from 'react';
import { LandingPage } from './LandingPage';
import { AdminPage } from './AdminPage';
import { SuperAdminPage } from './SuperAdminPage';
import type { FlyerConfig } from '../types';
import { flyerConfig as fallbackConfig } from '../flyer.config';

const normalizeFallback = (): FlyerConfig => ({
  ...fallbackConfig,
  originalSrc: `/${fallbackConfig.originalSrc}`,
  layers: fallbackConfig.layers.map((l) => ({
    ...l,
    src: `/${l.src}`,
    visible: true,
  })),
  audio: {
    ...fallbackConfig.audio,
    src: fallbackConfig.audio.src ? `/${fallbackConfig.audio.src}` : null,
  },
});

type Route = 'home' | 'admin' | 'super';

const parseRoute = (): Route => {
  if (window.location.hash === '#/super' || window.location.pathname === '/super') {
    return 'super';
  }
  if (window.location.hash === '#/admin' || window.location.pathname === '/admin') {
    return 'admin';
  }
  return 'home';
};

export const App: React.FC = () => {
  const [route, setRoute] = useState<Route>(parseRoute);
  const [demoConfig, setDemoConfig] = useState<FlyerConfig>(normalizeFallback);

  useEffect(() => {
    fetch('/api/default-flyer')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.originalSrc) setDemoConfig(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (target: Route) => {
    window.location.hash =
      target === 'super' ? '#/super' : target === 'admin' ? '#/admin' : '#/';
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route === 'super') {
    return <SuperAdminPage onBackHome={() => go('home')} />;
  }

  if (route === 'admin') {
    return <AdminPage initialConfig={demoConfig} onBackHome={() => go('home')} />;
  }

  return <LandingPage demoConfig={demoConfig} onOpenAdmin={() => go('admin')} />;
};
