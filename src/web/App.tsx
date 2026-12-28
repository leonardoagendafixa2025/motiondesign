import React, { useEffect, useState } from 'react';
import { LandingPage } from './LandingPage';
import { AdminPage } from './AdminPage';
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

export const App: React.FC = () => {
  const [route, setRoute] = useState<'home' | 'admin'>(() =>
    window.location.hash === '#/admin' || window.location.pathname === '/admin'
      ? 'admin'
      : 'home'
  );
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
    const onHash = () => {
      setRoute(window.location.hash === '#/admin' ? 'admin' : 'home');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (target: 'home' | 'admin') => {
    window.location.hash = target === 'admin' ? '#/admin' : '#/';
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route === 'admin') {
    return (
      <AdminPage
        initialConfig={demoConfig}
        onBackHome={() => go('home')}
      />
    );
  }

  return <LandingPage demoConfig={demoConfig} onOpenAdmin={() => go('admin')} />;
};
