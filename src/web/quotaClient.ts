export interface QuotaState {
  freeAvailable: boolean;
  paidCredits: number;
  canExport: boolean;
  configured?: boolean;
}

const DEVICE_KEY = 'mf_device_id';

export function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(DEVICE_KEY, id);
    }
    // Combina com características básicas do navegador (dificulta trocar só em aba anônima)
    const sig = `${screen.width}x${screen.height}_${Intl.DateTimeFormat().resolvedOptions().timeZone}_${navigator.language}`;
    return `${id}_${sig}`;
  } catch {
    return `${screen.width}x${screen.height}_${navigator.language}`;
  }
}

export async function fetchQuota(): Promise<QuotaState> {
  const deviceId = getOrCreateDeviceId();
  try {
    const res = await fetch(`/api/quota?deviceId=${encodeURIComponent(deviceId)}`);
    if (!res.ok) throw new Error('quota fetch failed');
    return await res.json();
  } catch {
    // Fallback local se API ainda não estiver ativa
    const localUsed = localStorage.getItem('mf_free_used_local') === '1';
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
  try {
    const res = await fetch('/api/quota', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'consume', deviceId }),
    });
    if (res.status === 402) {
      const data = await res.json();
      return { ok: false, state: data };
    }
    if (!res.ok) throw new Error('consume failed');
    const data = await res.json();
    return { ok: true, state: data };
  } catch {
    // Fallback local quando rodando sem serverless
    const localUsed = localStorage.getItem('mf_free_used_local') === '1';
    if (localUsed) {
      return {
        ok: false,
        state: { freeAvailable: false, paidCredits: 0, canExport: false, configured: false },
      };
    }
    localStorage.setItem('mf_free_used_local', '1');
    return {
      ok: true,
      state: { freeAvailable: false, paidCredits: 0, canExport: false, configured: false },
    };
  }
}

export async function createInfinitePayCheckout(): Promise<string> {
  const deviceId = getOrCreateDeviceId();
  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceId }),
  });
  const data = await res.json();
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Não foi possível abrir o pagamento.');
  }
  return data.url;
}
