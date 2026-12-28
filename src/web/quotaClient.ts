export interface QuotaState {
  freeAvailable: boolean;
  paidCredits: number;
  canExport: boolean;
  configured?: boolean;
}

const DEVICE_KEY = 'mf_device_id';
const LOCAL_USED_KEY = 'mf_free_used_local';

export function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_KEY, id);
    }
    const sig = `${screen.width}x${screen.height}_${Intl.DateTimeFormat().resolvedOptions().timeZone}_${navigator.language}`;
    return `${id}_${sig}`;
  } catch {
    return `${screen.width}x${screen.height}_${navigator.language}`;
  }
}

const getLocalUsed = (): boolean => {
  try {
    return localStorage.getItem(LOCAL_USED_KEY) === '1';
  } catch {
    return false;
  }
};

const setLocalUsed = (): void => {
  try {
    localStorage.setItem(LOCAL_USED_KEY, '1');
  } catch {
    // ignore
  }
};

export async function fetchQuota(): Promise<QuotaState> {
  const deviceId = getOrCreateDeviceId();
  const localUsed = getLocalUsed();
  try {
    const res = await fetch(`/api/quota?deviceId=${encodeURIComponent(deviceId)}`);
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      throw new Error('api unavailable');
    }
    const data = await res.json();
    // Se servidor ainda não está configurado com Supabase, respeita trava local
    if (data.configured === false) {
      return {
        freeAvailable: !localUsed,
        paidCredits: 0,
        canExport: !localUsed,
        configured: false,
      };
    }
    if (data.freeAvailable === false) setLocalUsed();
    return data;
  } catch {
    return {
      freeAvailable: !localUsed,
      paidCredits: 0,
      canExport: !localUsed,
      configured: false,
    };
  }
}

export async function consumeQuota(): Promise<{ ok: boolean; state: QuotaState }> {
  const deviceId = getOrCreateDeviceId();
  const localUsed = getLocalUsed();
  try {
    const res = await fetch('/api/quota', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'consume', deviceId }),
    });
    const ct = res.headers.get('content-type') || '';
    if (res.status === 402) {
      const data = await res.json();
      setLocalUsed();
      return { ok: false, state: data };
    }
    if (!res.ok || !ct.includes('application/json')) {
      throw new Error('api unavailable');
    }
    const data = await res.json();

    // Se servidor não tem Supabase configurado ainda, aplica trava local imediatamente!
    if (data.configured === false) {
      if (localUsed) {
        return {
          ok: false,
          state: { freeAvailable: false, paidCredits: 0, canExport: false, configured: false },
        };
      }
      setLocalUsed();
      return {
        ok: true,
        state: { freeAvailable: false, paidCredits: 0, canExport: false, configured: false },
      };
    }

    if (data.ok === false) {
      setLocalUsed();
      return { ok: false, state: data };
    }

    setLocalUsed();
    return { ok: true, state: data };
  } catch {
    if (localUsed) {
      return {
        ok: false,
        state: { freeAvailable: false, paidCredits: 0, canExport: false, configured: false },
      };
    }
    setLocalUsed();
    return {
      ok: true,
      state: { freeAvailable: false, paidCredits: 0, canExport: false, configured: false },
    };
  }
}

export async function createInfinitePayCheckout(customer?: {
  email?: string;
  phone?: string | null;
}): Promise<string> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      deviceId,
      email: customer?.email,
      phone: customer?.phone || undefined,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Não foi possível abrir o pagamento.');
  }
  return data.url;
}
