import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Music,
  Pause,
  Play,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  Wand2,
  X,
} from 'lucide-react';
import { FlyerComposition } from '../FlyerComposition';
import { ANIMATION_PRESETS } from '../presets';
import type {
  AnimationPreset,
  CameraMode,
  EnterAnimation,
  EnterDirection,
  FlyerConfig,
  FlyerLayer,
  LayerRole,
  OverlayEffect,
} from '../types';
import { MUSIC_GALLERY, type MusicTrack } from './musicGallery';
import {
  CREDIT_PACKAGES,
  VIDEO_PRICE_CENTS,
  consumeQuota,
  createInfinitePayCheckout,
  fetchQuota,
  formatBRL,
  getOrCreateDeviceId,
  type CheckoutPlanId,
  type QuotaState,
} from './quotaClient';

interface AdminPageProps {
  initialConfig: FlyerConfig;
  onBackHome: () => void;
}

const MAX_DURATION_SEC = 12;

const detectBestFormat = (
  aspectRatio?: number
): { width: number; height: number } => {
  if (!aspectRatio) return { width: 1080, height: 1920 };
  // Mais próximo de 4:5 (0.8) -> Feed (1080x1350); mais vertical (<= 0.68) -> Stories/Reels (1080x1920)
  return aspectRatio >= 0.68
    ? { width: 1080, height: 1350 }
    : { width: 1080, height: 1920 };
};

const ROLE_OPTIONS: Array<{ value: LayerRole; label: string }> = [
  { value: 'background', label: 'Fundo' },
  { value: 'ornament', label: 'Destaque' },
  { value: 'hero', label: 'Foto principal' },
  { value: 'title', label: 'Título' },
  { value: 'info', label: 'Texto' },
];

const ENTER_OPTIONS: Array<{ value: EnterDirection; label: string }> = [
  { value: 'auto', label: 'Automático' },
  { value: 'top', label: 'De cima' },
  { value: 'bottom', label: 'De baixo' },
  { value: 'left', label: 'Da esquerda' },
  { value: 'right', label: 'Da direita' },
];

const OVERLAY_OPTIONS: Array<{ value: OverlayEffect; label: string }> = [
  { value: 'none', label: 'Nenhum' },
  { value: 'embers', label: 'Brasas' },
  { value: 'smoke', label: 'Fumaça' },
  { value: 'lights', label: 'Luzes' },
  { value: 'gold', label: 'Dourado' },
  { value: 'confetti', label: 'Confete' },
  { value: 'neon', label: 'Neon' },
];

const CAMERA_OPTIONS: Array<{ value: CameraMode; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'zoom', label: 'Zoom' },
  { value: 'eagle', label: 'Eagle' },
  { value: 'shake', label: 'Shake' },
  { value: 'static', label: 'Fixa' },
];

const EFFECT_OPTIONS: Array<{ value: EnterAnimation; label: string }> = [
  { value: 'auto', label: 'Efeito: Auto' },
  { value: 'spring', label: 'Mola' },
  { value: 'slideUp', label: 'Subir' },
  { value: 'slideLeft', label: 'Esq.' },
  { value: 'slideRight', label: 'Dir.' },
  { value: 'zoom', label: 'Zoom' },
  { value: 'fade', label: 'Fade' },
];

export const AdminPage: React.FC<AdminPageProps> = ({
  initialConfig,
  onBackHome,
}) => {
  const [config, setConfig] = useState<FlyerConfig>(() => ({
    ...initialConfig,
    durationInSeconds: Math.min(MAX_DURATION_SEC, initialConfig.durationInSeconds),
  }));
  const [appliedConfig, setAppliedConfig] = useState<FlyerConfig>(() => ({
    ...initialConfig,
    durationInSeconds: Math.min(MAX_DURATION_SEC, initialConfig.durationInSeconds),
  }));
  const [previewVersion, setPreviewVersion] = useState(0);
  const [previewAutoPlay, setPreviewAutoPlay] = useState(false);

  const hasPendingChanges =
    JSON.stringify(config) !== JSON.stringify(appliedConfig);

  // Quando sobe uma arte nova ou carrega exemplo, atualiza o player na hora
  useEffect(() => {
    if (config.originalSrc !== appliedConfig.originalSrc) {
      setAppliedConfig({
        ...config,
        durationInSeconds: Math.min(MAX_DURATION_SEC, config.durationInSeconds),
      });
      setPreviewVersion(0);
      setPreviewAutoPlay(false);
    }
  }, [config.originalSrc]);

  const handleGeneratePreview = () => {
    const safeCfg: FlyerConfig = {
      ...config,
      durationInSeconds: Math.min(MAX_DURATION_SEC, config.durationInSeconds),
    };
    setAppliedConfig(safeCfg);
    setPreviewAutoPlay(true);
    setPreviewVersion((v) => v + 1);
    if (window.innerWidth < 1024) {
      document.getElementById('video-preview')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  };
  const [serverReady, setServerReady] = useState<boolean>(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [renderProgress, setRenderProgress] = useState<number | null>(null);
  const [downloadItem, setDownloadItem] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [paymentSuccessMsg, setPaymentSuccessMsg] = useState<string | null>(null);

  const [quota, setQuota] = useState<QuotaState>({
    freeAvailable: true,
    paidCredits: 0,
    walletCents: 0,
    canExport: true,
  });
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<CheckoutPlanId>('pack5');
  const [customWalletInput, setCustomWalletInput] = useState('20');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  const parseBrlToCents = (raw: string): number => {
    const cleaned = raw.replace(/[^\d.,]/g, '');
    if (!cleaned) return 0;
    const normalized = cleaned.includes(',')
      ? cleaned.replace(/\./g, '').replace(',', '.')
      : cleaned;
    const val = Number(normalized);
    if (!Number.isFinite(val) || val <= 0) return 0;
    return Math.round(val * 100);
  };

  const walletCents = Math.max(0, Number(quota.walletCents) || 0);
  const customWalletCents = parseBrlToCents(customWalletInput);
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [museCopied, setMuseCopied] = useState(false);

  const handleRedeemCoupon = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true);
    setCouponMsg(null);
    try {
      const res = await fetch('/api/redeem-coupon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, deviceId: getOrCreateDeviceId() }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('Cupons só ficam ativos na versão online do site.');
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Cupom inválido.');
      setQuota(data.state);
      setCouponCode('');
      setCouponMsg({ ok: true, text: `+${data.bonus} vídeo(s) liberado(s) com sucesso!` });
      setTimeout(() => {
        setPayModalOpen(false);
      }, 900);
    } catch (err) {
      setCouponMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Cupom inválido.',
      });
    } finally {
      setCouponLoading(false);
    }
  };

  const [authUser, setAuthUser] = useState<{
    id: string;
    email: string;
    phone?: string | null;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('mf_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login' | 'reset' | 'reset_confirm'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authShowPassword, setAuthShowPassword] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleUserLogout = () => {
    try {
      localStorage.removeItem('mf_user');
    } catch {
      // ignore
    }
    setAuthUser(null);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (authMode === 'reset') {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'reset_request', email: authEmail }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao solicitar código.');
        setAuthNotice(
          data.sentTo === 'telegram'
            ? 'Enviamos um código de 6 dígitos no seu Telegram!'
            : 'Pedido registrado! Peça o código ao suporte no Telegram para criar sua nova senha.'
        );
        setAuthMode('reset_confirm');
        return;
      }

      if (authMode === 'reset_confirm') {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'reset_confirm',
            email: authEmail,
            code: resetCode,
            newPassword: authPassword,
            deviceId: getOrCreateDeviceId(),
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.user) {
          throw new Error(data.error || 'Código inválido.');
        }
        setAuthUser(data.user);
        localStorage.setItem('mf_user', JSON.stringify(data.user));
        setAuthModalOpen(false);
        setAuthPassword('');
        setResetCode('');
        return;
      }

      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: authMode,
          email: authEmail,
          phone: authPhone,
          password: authPassword,
          deviceId: getOrCreateDeviceId(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Não foi possível entrar agora.');
      }
      setAuthUser(data.user);
      try {
        localStorage.setItem('mf_user', JSON.stringify(data.user));
      } catch {
        // ignore
      }
      setAuthModalOpen(false);
      setAuthPassword('');
      if (!quota.freeAvailable && quota.paidCredits <= 0) {
        setPayModalOpen(true);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCopyMusePrompt = async () => {
    const url = window.location.origin + '/#/admin';
    const prompt = `Acesse ${url}, envie meu flyer (PSD ou PNG), organize as partes se necessário, escolha o formato ideal (Stories/Reels 1080x1920 ou Feed 1080x1350), selecione o melhor estilo de animação e uma música da galeria que combine, confira a prévia e me avise antes de finalizar o pagamento/download do vídeo MP4.`;
    try {
      await navigator.clipboard.writeText(prompt);
      setMuseCopied(true);
      setTimeout(() => setMuseCopied(false), 2600);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente.');
    }
  };

  const psdInputRef = useRef<HTMLInputElement>(null);
  const pngInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const [musicMoodFilter, setMusicMoodFilter] = useState<string>('Todas');
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<'arte' | 'estilo' | 'musica' | 'ajustes'>('arte');
  const [showSafeZone, setShowSafeZone] = useState(false);

  const allMoods = ['Todas', ...Array.from(new Set(MUSIC_GALLERY.map((t) => t.mood)))];
  const filteredTracks =
    musicMoodFilter === 'Todas'
      ? MUSIC_GALLERY
      : MUSIC_GALLERY.filter((t) => t.mood === musicMoodFilter);

  const stopPreviewAudio = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    setPlayingTrackId(null);
  };

  useEffect(() => () => stopPreviewAudio(), []);

  const togglePreviewTrack = (track: MusicTrack) => {
    if (playingTrackId === track.id) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    const audio = new Audio(track.src);
    audio.volume = config.audio.volume ?? 0.85;
    audio.onended = () => setPlayingTrackId(null);
    audio.play().catch(() => {});
    previewAudioRef.current = audio;
    setPlayingTrackId(track.id);
  };

  const selectGalleryTrack = (track: MusicTrack) => {
    setConfig((prev) => ({
      ...prev,
      audio: {
        ...prev.audio,
        src: track.src,
        beatTimesSec: track.beatTimesSec,
      },
    }));
  };

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setServerReady(Boolean(d?.ok)))
      .catch(() => setServerReady(false));
    fetchQuota().then(setQuota);

    // Ao voltar do checkout da InfinitePay, lê parâmetros tanto de ?search quanto de #/admin?query
    const hashQuery = window.location.hash.includes('?')
      ? window.location.hash.split('?')[1]
      : '';
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(hashQuery);
    const getParam = (k: string) => hashParams.get(k) || searchParams.get(k);
    const pagamento = getParam('pagamento');
    const orderNsu = getParam('order') || getParam('order_nsu');
    const transactionNsu = getParam('transaction_nsu');
    const slug = getParam('slug') || getParam('invoice_slug');

    if (pagamento === 'ok' || (orderNsu && transactionNsu && slug)) {
      if (orderNsu && transactionNsu && slug) {
        setBusyMessage('Confirmando seu pagamento na InfinitePay...');
        fetch('/api/verify-payment', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderNsu, transactionNsu, slug }),
        })
          .then(async (r) => {
            const ct = r.headers.get('content-type') || '';
            if (!ct.includes('application/json')) return null;
            return r.json();
          })
          .then((data) => {
            if (data?.ok && data?.state) {
              setQuota(data.state);
              if (data.orderType === 'wallet' && Number(data.walletAddedCents) > 0) {
                setPaymentSuccessMsg(
                  `Pagamento aprovado! ${formatBRL(data.walletAddedCents)} adicionados ao seu saldo — já pode gerar e baixar seus vídeos.`
                );
              } else {
                const added = Math.max(1, Number(data.creditsAdded) || 1);
                setPaymentSuccessMsg(
                  `Pagamento aprovado! +${added} crédito${added > 1 ? 's' : ''} liberado${added > 1 ? 's' : ''} — já pode gerar e baixar seu vídeo.`
                );
              }
              setPayModalOpen(false);
            } else {
              fetchQuota().then(setQuota);
            }
          })
          .catch(() => fetchQuota().then(setQuota))
          .finally(() => {
            setBusyMessage(null);
            window.history.replaceState(null, '', '/#/admin');
          });
      } else {
        fetchQuota().then((q) => {
          setQuota(q);
          if (q.paidCredits > 0) {
            setPaymentSuccessMsg('Pagamento aprovado! Seu crédito já está liberado.');
          }
        });
        window.history.replaceState(null, '', '/#/admin');
      }
    }
  }, []);

  const handleLoadExample = useCallback(() => {
    setErrorMsg(null);
    setDownloadItem(null);
    setConfig({
      ...initialConfig,
      durationInSeconds: Math.min(MAX_DURATION_SEC, initialConfig.durationInSeconds),
    });
  }, [initialConfig]);

  // Lê PSD 100% no navegador (zero servidor / zero Supabase)!
  // Se estiver rodando localmente E o arquivo for gigante (>150 MB), usa o Python local.
  const handleUploadPsd = async (file: File) => {
    setErrorMsg(null);
    setDownloadItem(null);
    const isHuge = file.size > 150 * 1024 * 1024;
    try {
      if (isHuge && serverReady) {
        setBusyMessage(`Abrindo arquivo grande "${file.name}"...`);
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/upload-psd', { method: 'POST', body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Não foi possível abrir esse arquivo.');
        const fmt = detectBestFormat(data.flyerAspectRatio);
        setConfig((prev) => ({
          ...prev,
          name: file.name.replace(/\.psd$/i, ''),
          width: fmt.width,
          height: fmt.height,
          originalSrc: data.originalSrc,
          flyerAspectRatio: data.flyerAspectRatio,
          mode: data.layers.length > 0 ? 'layers' : 'blocks',
          layers: data.layers,
          audio: { ...prev.audio, src: null, beatTimesSec: [] },
        }));
      } else {
        const { parsePsdInBrowser } = await import('./browserPsd');
        const parsed = await parsePsdInBrowser(file, (msg) => setBusyMessage(msg));
        const fmt = detectBestFormat(parsed.flyerAspectRatio);
        setConfig((prev) => ({
          ...prev,
          name: parsed.name,
          width: fmt.width,
          height: fmt.height,
          originalSrc: parsed.originalSrc,
          flyerAspectRatio: parsed.flyerAspectRatio,
          mode: parsed.layers.length > 0 ? 'layers' : 'blocks',
          layers: parsed.layers,
          audio: { ...prev.audio, src: null, beatTimesSec: [] },
        }));
        if (parsed.notice) {
          setPaymentSuccessMsg(parsed.notice);
        }
      }
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? e.message
          : 'Não foi possível abrir esse arquivo. Tente exportar as partes em PNG.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  // PNGs sempre rodam instantâneo direto no navegador (zero servidor / zero limite)!
  const handleUploadPngs = async (files: FileList) => {
    if (!files.length) return;
    setErrorMsg(null);
    setDownloadItem(null);
    const arr = Array.from(files);
    const urls = arr.map((f) => ({ f, url: URL.createObjectURL(f) }));
    const orig =
      urls.find((u) => u.f.name.toLowerCase().includes('original')) || urls[0];

    const layers: FlyerLayer[] = urls
      .filter(
        (u) =>
          !(
            urls.length > 1 &&
            u.url === orig.url &&
            u.f.name.toLowerCase().includes('original')
          )
      )
      .map((u, idx) => {
        const n = u.f.name.toLowerCase();
        let role: LayerRole = 'info';
        if (n.includes('fundo') || n.includes('bg') || n.includes('background')) role = 'background';
        else if (n.includes('enfeite') || n.includes('luz') || n.includes('smoke') || n.includes('arena') || n.includes('ring')) role = 'ornament';
        else if (n.includes('hero') || n.includes('principal') || n.includes('foto') || n.includes('lutador') || n.includes('pessoa')) role = 'hero';
        else if (n.includes('titulo') || n.includes('título') || n.includes('title')) role = 'title';
        return {
          id: `local_${idx}_${Date.now()}`,
          src: u.url,
          role,
          label: u.f.name.replace(/\.(png|jpe?g|webp)$/i, ''),
          enterFrom: 'auto',
          order: idx,
          zIndex: idx + 1,
          visible: true,
        };
      });

    setConfig((prev) => ({
      ...prev,
      name: orig.f.name.replace(/\.(png|jpe?g|webp)$/i, ''),
      originalSrc: orig.url,
      flyerAspectRatio: undefined,
      mode: layers.length > 0 ? 'layers' : 'blocks',
      layers: urls.length === 1 ? [] : layers,
      audio: { ...prev.audio, src: null, beatTimesSec: [] },
    }));
  };

  // Música carregada direto no navegador
  const handleUploadAudio = (file: File) => {
    setErrorMsg(null);
    const url = URL.createObjectURL(file);
    setConfig((prev) => ({
      ...prev,
      audio: { ...prev.audio, src: url, beatTimesSec: [] },
    }));
  };

  const updateLayer = (id: string, patch: Partial<FlyerLayer>) => {
    setConfig((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const moveLayer = (index: number, delta: number) => {
    setConfig((prev) => {
      const next = [...prev.layers];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return {
        ...prev,
        layers: next.map((l, idx) => ({ ...l, zIndex: idx + 1, order: idx })),
      };
    });
  };

  const removeLayer = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== id),
    }));
  };

  // Gera e baixa o vídeo 100% no navegador (1 grátis, depois R$ 3,00 via InfinitePay!)
  const handleExport = async () => {
    setErrorMsg(null);
    setDownloadItem(null);

    // Verifica e consome cota (IP + aparelho no servidor)
    const wasFree = quota.freeAvailable;
    const check = await consumeQuota();
    setQuota(check.state);
    if (!check.ok) {
      if (!authUser) {
        setAuthMode('register');
        setAuthModalOpen(true);
      } else {
        setPayModalOpen(true);
      }
      return;
    }

    setRenderProgress(1);
    try {
      const safeConfig: FlyerConfig = {
        ...config,
        durationInSeconds: Math.min(MAX_DURATION_SEC, config.durationInSeconds),
      };
      const { renderVideoInBrowser } = await import('./browserRender');
      const result = await renderVideoInBrowser(safeConfig, (pct) => {
        setRenderProgress(pct);
      });
      const url = URL.createObjectURL(result.blob);
      setDownloadItem({ url, filename: result.filename });

      const a = document.createElement('a');
      a.href = url;
      a.download = result.filename;
      a.click();

      // Após o 1º vídeo grátis, convida a criar login (e-mail + senha, sem confirmação!)
      if (wasFree && !authUser) {
        setTimeout(() => {
          setAuthMode('register');
          setAuthModalOpen(true);
        }, 700);
      }
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? e.message
          : 'Não foi possível gerar o vídeo neste navegador.'
      );
    } finally {
      setRenderProgress(null);
    }
  };

  const handlePayNow = async () => {
    setPayError(null);
    if (selectedPlan === 'wallet') {
      if (customWalletCents < VIDEO_PRICE_CENTS) {
        setPayError('O valor mínimo para depósito é R$ 3,00.');
        return;
      }
      if (customWalletCents > 50000) {
        setPayError('O valor máximo por depósito é R$ 500,00.');
        return;
      }
    }
    setPayLoading(true);
    setErrorMsg(null);
    try {
      const url = await createInfinitePayCheckout({
        plan: selectedPlan,
        amountCents: selectedPlan === 'wallet' ? customWalletCents : undefined,
        email: authUser?.email,
        phone: authUser?.phone,
      });
      window.location.href = url;
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : 'Não foi possível abrir o pagamento agora.';
      setPayError(msg);
      setErrorMsg(msg);
      setPayLoading(false);
    }
  };

  const durationSec = Math.min(MAX_DURATION_SEC, config.durationInSeconds);
  const durationFrames = Math.max(30, Math.round(durationSec * config.fps));

  return (
    <div className="min-h-screen bg-[#060608] text-white flex flex-col">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="orb-a absolute -top-48 -right-24 w-[620px] h-[620px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(234,88,12,0.14) 0%, rgba(234,88,12,0.03) 42%, transparent 70%)',
          }}
        />
        <div
          className="orb-b absolute -bottom-24 -left-40 w-[620px] h-[620px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(225,29,72,0.12) 0%, rgba(225,29,72,0.03) 42%, transparent 70%)',
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-40 h-16 bg-[#060608]/95 sm:bg-[#060608]/80 sm:backdrop-blur-xl border-b border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-zinc-200 font-semibold text-xs sm:text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Voltar</span>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/favicon.png"
              alt="MotionFlyer"
              className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(168,85,247,0.45)]"
            />
            <div className="truncate">
              <p className="font-display text-sm font-bold text-white truncate whitespace-nowrap">
                Criador
              </p>
              <p className="hidden sm:block text-[11px] text-zinc-400 truncate">
                {config.name}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {authUser ? (
            <div className="hidden lg:inline-flex items-center gap-2">
              {import.meta.env.VITE_TELEGRAM_BOT_USERNAME ? (
                <a
                  href={`https://t.me/${String(import.meta.env.VITE_TELEGRAM_BOT_USERNAME).replace(/^@/, '')}?start=${authUser.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 transition-colors"
                >
                  <Send className="w-3 h-3" />
                  Telegram
                </a>
              ) : null}
              <span className="inline-flex items-center px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/[0.06] border border-white/10 text-zinc-300 truncate max-w-[170px]">
                {authUser.email}
              </span>
              <button
                onClick={handleUserLogout}
                title="Sair da conta"
                className="p-1.5 rounded-full bg-white/[0.06] hover:bg-rose-500/20 border border-white/10 text-zinc-400 hover:text-rose-300 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => {
              setPayError(null);
              setPayModalOpen(true);
            }}
            title="Ver créditos, pacotes ou adicionar saldo"
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all active:scale-[0.97] ${
              quota.freeAvailable
                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                : quota.paidCredits > 0 || walletCents >= VIDEO_PRICE_CENTS
                ? 'bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 border-orange-500/30'
                : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
            }`}
          >
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            <span>
              {quota.freeAvailable
                ? '1 vídeo grátis'
                : quota.paidCredits > 0 && walletCents > 0
                ? `${quota.paidCredits} créd. · ${formatBRL(walletCents)}`
                : quota.paidCredits > 0
                ? `${quota.paidCredits} crédito${quota.paidCredits > 1 ? 's' : ''}`
                : walletCents > 0
                ? `Saldo: ${formatBRL(walletCents)}`
                : 'Adicionar saldo'}
            </span>
          </button>

          <button
            onClick={handleExport}
            disabled={renderProgress !== null}
            aria-label="Baixar vídeo MP4 pronto"
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 sm:gap-2 px-4 sm:px-5 py-2.5 min-h-[42px] rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:shadow-[0_0_30px_rgba(249,115,22,0.5)] disabled:opacity-60 text-white font-bold text-xs sm:text-sm transition-all active:scale-[0.97]"
          >
            {renderProgress !== null ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{renderProgress}%</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Baixar vídeo</span>
                <span className="sm:hidden">Baixar</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Avisos */}
      {(busyMessage || errorMsg || paymentSuccessMsg || downloadItem) && (
        <div className="relative z-20 max-w-[1600px] w-full mx-auto px-4 sm:px-6 pt-4 space-y-2">
          {paymentSuccessMsg && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-sm font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{paymentSuccessMsg}</span>
              </div>
              <button
                onClick={() => setPaymentSuccessMsg(null)}
                className="text-xs font-bold underline shrink-0"
              >
                Fechar
              </button>
            </div>
          )}
          {busyMessage && (
            <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white/[0.06] border border-orange-500/30 text-orange-200 text-sm font-medium">
              <Loader2 className="w-4 h-4 animate-spin text-orange-400 shrink-0" />
              <span>{busyMessage}</span>
            </div>
          )}
          {errorMsg && (
            <div className="flex items-center justify-between gap-2.5 px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-sm font-medium">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                onClick={() => setErrorMsg(null)}
                className="text-xs font-bold underline"
              >
                Fechar
              </button>
            </div>
          )}
          {downloadItem && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-sm font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>Seu vídeo ficou pronto!</span>
              </div>
              <a
                href={downloadItem.url}
                download={downloadItem.filename}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar de novo
              </a>
            </div>
          )}
        </div>
      )}

      {/* Estúdio limpo em 2 colunas: Abas à esquerda (1 foco por vez) + Prévia grande à direita */}
      <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* Player ao vivo (sempre no topo no celular, grande e centralizado no desktop!) */}
        <section
          id="video-preview"
          className="order-1 lg:order-2 lg:col-span-7 flex flex-col items-center justify-center w-full min-w-0 lg:sticky lg:top-20"
        >
          <div className="w-full max-w-[400px] sm:max-w-[420px] rounded-[34px] p-2.5 bg-[#0c0c11] border border-white/10 shadow-[0_25px_80px_rgba(0,0,0,0.65)] transition-all duration-300">
            <div
              className="relative rounded-[26px] overflow-hidden bg-black transition-all duration-300"
              style={{
                aspectRatio: `${appliedConfig.width} / ${appliedConfig.height}`,
              }}
            >
              <Player
                key={`${appliedConfig.originalSrc}-${appliedConfig.durationInSeconds}-${appliedConfig.mode}-${appliedConfig.width}x${appliedConfig.height}-${previewVersion}`}
                component={FlyerComposition}
                inputProps={{
                  config: {
                    ...appliedConfig,
                    durationInSeconds: Math.min(
                      MAX_DURATION_SEC,
                      appliedConfig.durationInSeconds
                    ),
                  },
                }}
                durationInFrames={Math.max(
                  30,
                  Math.round(
                    Math.min(MAX_DURATION_SEC, appliedConfig.durationInSeconds) *
                      appliedConfig.fps
                  )
                )}
                initialFrame={
                  previewVersion === 0
                    ? Math.max(
                        0,
                        Math.round(
                          Math.min(
                            MAX_DURATION_SEC,
                            appliedConfig.durationInSeconds
                          ) *
                            appliedConfig.fps *
                            0.92
                        )
                      )
                    : 0
                }
                fps={appliedConfig.fps}
                compositionWidth={appliedConfig.width}
                compositionHeight={appliedConfig.height}
                style={{ width: '100%', height: '100%' }}
                controls
                autoPlay={previewAutoPlay}
                loop
                acknowledgeRemotionLicense
              />

              {/* Guia opcional de Área Segura do Reels / TikTok (somente no preview — NÃO sai no vídeo!) */}
              {showSafeZone && (() => {
                const isStories = appliedConfig.height > 1500;
                const topPct = isStories ? 11.5 : 8;
                const bottomPct = isStories ? 16.7 : 10;
                const sidePct = 7.7;
                return (
                  <div className="pointer-events-none absolute inset-0 z-20">
                    <div
                      className="absolute inset-x-0 top-0 bg-rose-500/20 border-b border-dashed border-rose-400/80 flex items-end justify-center pb-1"
                      style={{ height: `${topPct}%` }}
                    >
                      <span className="text-[9px] font-bold uppercase tracking-wider text-rose-200 bg-black/60 px-1.5 py-0.5 rounded">
                        Topo do app
                      </span>
                    </div>
                    <div
                      className="absolute inset-x-0 bottom-0 bg-rose-500/20 border-t border-dashed border-rose-400/80 flex items-start justify-center pt-1"
                      style={{ height: `${bottomPct}%` }}
                    >
                      <span className="text-[9px] font-bold uppercase tracking-wider text-rose-200 bg-black/60 px-1.5 py-0.5 rounded">
                        Legenda / botões
                      </span>
                    </div>
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-400/10 border-r border-dashed border-amber-300/60"
                      style={{ width: `${sidePct}%`, top: `${topPct}%`, bottom: `${bottomPct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 right-0 bg-amber-400/15 border-l border-dashed border-amber-300/70"
                      style={{ width: `${isStories ? 11 : sidePct}%`, top: `${topPct}%`, bottom: `${bottomPct}%` }}
                    />
                  </div>
                );
              })()}
            </div>
            <div className="mt-2.5 px-2 flex items-center justify-between gap-2 text-[11px] font-semibold text-zinc-400">
              <div className="flex items-center gap-2 min-w-0">
                <span className="truncate">
                  {appliedConfig.width === 1080 && appliedConfig.height === 1350
                    ? 'Feed (4:5)'
                    : 'Stories / Reels (9:16)'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSafeZone((v) => !v)}
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all ${
                    showSafeZone
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-300'
                      : 'bg-white/[0.05] border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  Área segura
                </button>
              </div>
              {hasPendingChanges ? (
                <span className="text-orange-400 inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
                  Clique em Gerar vídeo
                </span>
              ) : (
                <span>
                  {Math.min(MAX_DURATION_SEC, appliedConfig.durationInSeconds)} s ·{' '}
                  {ANIMATION_PRESETS[appliedConfig.preset || 'impact']?.label ||
                    'Impacto'}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Painel de Controle com 4 abas limpas */}
        <section className="order-2 lg:order-1 lg:col-span-5 space-y-4 min-w-0">
          {/* Barra de 4 abas */}
          <div className="grid grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.08]">
            {[
              { id: 'arte' as const, icon: Layers, label: 'Arte' },
              { id: 'estilo' as const, icon: Sparkles, label: 'Estilo' },
              { id: 'musica' as const, icon: Music, label: 'Música' },
              { id: 'ajustes' as const, icon: Upload, label: 'Ajustes' },
            ].map((t) => {
              const Icon = t.icon;
              const active = editorTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setEditorTab(t.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all min-h-[44px] ${
                    active
                      ? 'bg-orange-500 text-black shadow-[0_0_20px_rgba(249,115,22,0.3)]'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* ABA 1: ARTE (Uploads + Partes + Muse) */}
          {editorTab === 'arte' && (
            <div className="space-y-4">
              <div className="rounded-3xl p-5 bg-[#0d0d13]/95 border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-white">
                    Enviar seu flyer
                  </h2>
                  <button
                    onClick={handleLoadExample}
                    className="text-xs font-semibold text-orange-400 hover:text-orange-300 transition-colors"
                  >
                    Ver exemplo
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    ref={psdInputRef}
                    type="file"
                    accept=".psd"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadPsd(f);
                      e.target.value = '';
                    }}
                  />
                  <button
                    onClick={() => psdInputRef.current?.click()}
                    aria-label="Enviar arquivo Photoshop PSD"
                    className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] hover:border-orange-500/60 hover:bg-orange-500/10 transition-all min-h-[92px]"
                  >
                    <Layers className="w-5 h-5 text-orange-400" />
                    <span className="text-xs font-bold text-white">Arquivo aberto</span>
                    <span className="text-[10px] text-zinc-400">Photoshop (.psd)</span>
                  </button>

                  <input
                    ref={pngInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleUploadPngs(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    onClick={() => pngInputRef.current?.click()}
                    aria-label="Enviar imagens PNG em camadas ou imagem única"
                    className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] hover:border-orange-500/60 hover:bg-orange-500/10 transition-all min-h-[92px]"
                  >
                    <ImagePlus className="w-5 h-5 text-rose-400" />
                    <span className="text-xs font-bold text-white">Imagens</span>
                    <span className="text-[10px] text-zinc-400">Uma ou várias</span>
                  </button>
                </div>

                <p className="text-[11px] text-zinc-500 px-1">
                  Tudo fica no seu navegador — seus arquivos não são enviados para nenhum lugar.
                </p>
              </div>

              <div className="rounded-3xl p-5 bg-[#0d0d13]/95 border border-white/[0.08]">
                <h2 className="font-display text-sm font-bold text-white flex items-center gap-2 mb-3">
                  <Layers className="w-4 h-4 text-orange-400" />
                  <span>Partes do flyer ({config.layers.length})</span>
                </h2>

                {config.layers.length === 0 ? (
                  <div className="p-5 text-center rounded-2xl bg-white/[0.02] border border-white/[0.06]">
                    <Sparkles className="w-5 h-5 text-orange-400 mx-auto mb-1.5" />
                    <p className="text-xs font-semibold text-zinc-300">Imagem única carregada.</p>
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Revelada em blocos suaves automaticamente.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1 thin-scroll">
                    {config.layers.map((layer, idx) => {
                      const isVisible = layer.visible !== false;
                      return (
                        <div
                          key={layer.id}
                          className={`p-2.5 rounded-2xl border transition-all ${
                            isVisible
                              ? 'bg-white/[0.04] border-white/[0.08]'
                              : 'bg-white/[0.015] border-white/[0.04] opacity-45'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-9 h-11 rounded-lg overflow-hidden border border-white/15 shrink-0"
                              style={{
                                backgroundImage:
                                  'linear-gradient(45deg, #27272a 25%, transparent 25%), linear-gradient(-45deg, #27272a 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #27272a 75%), linear-gradient(-45deg, transparent 75%, #27272a 75%)',
                                backgroundSize: '8px 8px',
                                backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
                                backgroundColor: '#18181b',
                              }}
                            >
                              <img
                                src={layer.src}
                                alt={layer.label}
                                className="w-full h-full object-contain"
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={layer.label}
                                onChange={(e) => updateLayer(layer.id, { label: e.target.value })}
                                className="w-full text-xs font-semibold text-white bg-transparent border-b border-transparent focus:border-orange-400 focus:outline-none truncate"
                              />
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <select
                                  value={layer.role}
                                  onChange={(e) =>
                                    updateLayer(layer.id, { role: e.target.value as LayerRole })
                                  }
                                  className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-[#14141a] border border-white/10 text-zinc-200 focus:outline-none"
                                >
                                  {ROLE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                <select
                                  value={layer.enterEffect || 'auto'}
                                  onChange={(e) =>
                                    updateLayer(layer.id, {
                                      enterEffect: e.target.value as EnterAnimation,
                                    })
                                  }
                                  className="text-[11px] px-1.5 py-0.5 rounded-lg bg-[#14141a] border border-white/10 text-orange-300 focus:outline-none"
                                >
                                  {EFFECT_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                {layer.role === 'ornament' && (
                                  <select
                                    value={layer.enterFrom || 'auto'}
                                    onChange={(e) =>
                                      updateLayer(layer.id, {
                                        enterFrom: e.target.value as EnterDirection,
                                      })
                                    }
                                    className="text-[11px] px-1.5 py-0.5 rounded-lg bg-[#14141a] border border-white/10 text-zinc-300 focus:outline-none"
                                  >
                                    {ENTER_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col gap-1 shrink-0">
                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => moveLayer(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1 rounded-md hover:bg-white/10 disabled:opacity-25 text-zinc-300"
                                  title="Subir"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => moveLayer(idx, 1)}
                                  disabled={idx === config.layers.length - 1}
                                  className="p-1 rounded-md hover:bg-white/10 disabled:opacity-25 text-zinc-300"
                                  title="Descer"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="flex items-center gap-0.5">
                                <button
                                  onClick={() => updateLayer(layer.id, { visible: !isVisible })}
                                  className="p-1 rounded-md hover:bg-white/10 text-zinc-300"
                                  title={isVisible ? 'Esconder' : 'Mostrar'}
                                >
                                  {isVisible ? (
                                    <Eye className="w-3.5 h-3.5 text-orange-400" />
                                  ) : (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  onClick={() => removeLayer(layer.id)}
                                  className="p-1 rounded-md hover:bg-rose-500/20 text-rose-400"
                                  title="Excluir"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Atalho Muse */}
              <div className="rounded-3xl p-4 bg-gradient-to-br from-violet-500/10 via-white/[0.02] to-sky-500/10 border border-violet-400/20 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
                    <Wand2 className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white leading-tight">
                      Usar com seu Muse (Meta)
                    </p>
                    <p className="text-[10px] text-zinc-400">
                      Deixe seu assistente montar tudo por você
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleCopyMusePrompt}
                  aria-label="Copiar comando pronto para o Meta Muse"
                  className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/10 text-xs font-bold text-white transition-all"
                >
                  {museCopied ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Comando copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-violet-300" />
                      <span>Copiar comando para o Muse</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ABA 2: ESTILO (Presets + Overlays + Câmera) */}
          {editorTab === 'estilo' && (
            <div className="rounded-3xl p-5 bg-[#0d0d13]/95 border border-white/[0.08] space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-300">
                  Estilo da animação
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(ANIMATION_PRESETS).map((p, idx, arr) => {
                    const active = (config.preset || 'impact') === p.id;
                    const isLastOdd = arr.length % 2 === 1 && idx === arr.length - 1;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setConfig({ ...config, preset: p.id as AnimationPreset })}
                        className={`p-3 rounded-2xl text-left border transition-all ${
                          isLastOdd ? 'col-span-2' : ''
                        } ${
                          active
                            ? 'bg-orange-500 text-black border-orange-400 shadow-[0_0_20px_rgba(249,115,22,0.3)]'
                            : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span className="block text-sm font-bold leading-tight">{p.label}</span>
                        <span
                          className={`block text-[11px] mt-0.5 truncate ${
                            active ? 'text-black/75' : 'text-zinc-500'
                          }`}
                        >
                          {p.tagline}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-300">
                  Overlay em 1 clique
                </label>
                <div className="flex flex-wrap gap-2">
                  {OVERLAY_OPTIONS.map((ov) => {
                    const active = (config.overlay || 'embers') === ov.value;
                    return (
                      <button
                        key={ov.value}
                        onClick={() => setConfig({ ...config, overlay: ov.value })}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-orange-500 text-black border-orange-400'
                            : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {ov.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-300">
                  Movimento de câmera
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {CAMERA_OPTIONS.map((cm) => {
                    const active = (config.cameraMode || 'auto') === cm.value;
                    return (
                      <button
                        key={cm.value}
                        onClick={() => setConfig({ ...config, cameraMode: cm.value })}
                        className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                        }`}
                      >
                        {cm.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ABA 3: MÚSICA (Galeria + Upload + Volume) */}
          {editorTab === 'musica' && (
            <div className="rounded-3xl p-5 bg-[#0d0d13]/95 border border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-white flex items-center gap-2">
                  <Music className="w-4 h-4 text-orange-400" />
                  <span>Galeria de músicas</span>
                </h2>
                {config.audio.src && (
                  <button
                    onClick={() => {
                      stopPreviewAudio();
                      setConfig({
                        ...config,
                        audio: { ...config.audio, src: null, beatTimesSec: [] },
                      });
                    }}
                    className="text-xs font-semibold text-zinc-400 hover:text-rose-400"
                  >
                    Sem música
                  </button>
                )}
              </div>

              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadAudio(f);
                  e.target.value = '';
                }}
              />
              <button
                onClick={() => audioInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] hover:border-orange-400/60 hover:bg-orange-500/10 text-xs font-bold text-zinc-200 transition-all"
              >
                <Upload className="w-4 h-4 text-orange-400" />
                <span>Enviar minha própria música</span>
              </button>

              <div className="flex flex-wrap gap-1.5">
                {allMoods.map((mood) => (
                  <button
                    key={mood}
                    onClick={() => setMusicMoodFilter(mood)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                      musicMoodFilter === mood
                        ? 'bg-orange-500 text-black border-orange-400'
                        : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                    }`}
                  >
                    {mood}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 thin-scroll">
                {filteredTracks.map((track) => {
                  const selected = config.audio.src === track.src;
                  const isPlaying = playingTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center gap-2.5 p-2.5 rounded-2xl border transition-all ${
                        selected
                          ? 'bg-orange-500/15 border-orange-400/50'
                          : 'bg-white/[0.03] border-white/[0.06] hover:border-white/15'
                      }`}
                    >
                      <button
                        onClick={() => togglePreviewTrack(track)}
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                          isPlaying
                            ? 'bg-orange-500 text-black'
                            : 'bg-white/10 hover:bg-white/20 text-white'
                        }`}
                        title={isPlaying ? 'Pausar' : 'Ouvir prévia'}
                      >
                        {isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>

                      <button
                        onClick={() => selectGalleryTrack(track)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <p className="text-xs font-bold text-white truncate">{track.title}</p>
                        <p className="text-[10px] font-semibold text-zinc-400">{track.mood}</p>
                      </button>

                      {selected && (
                        <span className="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-orange-500 text-black">
                          Ativa
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-white/[0.08] space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-zinc-400">Volume da música</span>
                  <span className="text-white">{Math.round((config.audio.volume ?? 0.85) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.audio.volume ?? 0.85}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      audio: { ...config.audio, volume: Number(e.target.value) },
                    })
                  }
                  className="studio-range w-full"
                />
              </div>
            </div>
          )}

          {/* ABA 4: AJUSTES (Nome, Formato, Enquadramento, Duração, Ritmo) */}
          {editorTab === 'ajustes' && (
            <div className="rounded-3xl p-5 bg-[#0d0d13]/95 border border-white/[0.08] space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300">Nome do vídeo</label>
                <input
                  type="text"
                  value={config.name}
                  onChange={(e) => setConfig({ ...config, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm font-medium text-white focus:border-orange-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-300">Formato do vídeo</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Stories / Reels', sub: '1080×1920', w: 1080, h: 1920 },
                    { label: 'Feed', sub: '1080×1350', w: 1080, h: 1350 },
                  ].map((f) => {
                    const active = config.width === f.w && config.height === f.h;
                    return (
                      <button
                        key={f.sub}
                        onClick={() =>
                          setConfig({
                            ...config,
                            width: f.w,
                            height: f.h,
                            fitMode:
                              f.h === 1920 && (config.flyerAspectRatio ?? 0.8) > 0.68
                                ? 'contain'
                                : 'cover',
                          })
                        }
                        className={`p-3 rounded-2xl text-left border transition-all ${
                          active
                            ? 'bg-orange-500 text-black border-orange-400'
                            : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        <span className="block text-xs font-bold leading-tight">{f.label}</span>
                        <span
                          className={`block text-[10px] font-semibold mt-0.5 ${
                            active ? 'text-black/75' : 'text-zinc-500'
                          }`}
                        >
                          {f.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {[
                    { id: 'cover' as const, label: 'Tela cheia' },
                    { id: 'contain' as const, label: 'Inteiro (sem cortar)' },
                  ].map((fm) => {
                    const active = (config.fitMode || 'cover') === fm.id;
                    return (
                      <button
                        key={fm.id}
                        onClick={() => setConfig({ ...config, fitMode: fm.id })}
                        className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                          active
                            ? 'bg-white text-black border-white'
                            : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                        }`}
                      >
                        {fm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-300">Estilo de entrada</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'auto', label: 'Auto' },
                    { id: 'layers', label: 'Partes' },
                    { id: 'blocks', label: 'Blocos' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setConfig({ ...config, mode: m.id as FlyerConfig['mode'] })}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        config.mode === m.id
                          ? 'bg-orange-500 text-black border-orange-400'
                          : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/25'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-zinc-400">Duração (máx. 12 s)</span>
                  <span className="text-white">{durationSec} s</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={MAX_DURATION_SEC}
                  step={1}
                  value={durationSec}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      durationInSeconds: Math.min(MAX_DURATION_SEC, Number(e.target.value)),
                    })
                  }
                  className="studio-range w-full"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-zinc-400">Ritmo dos textos</span>
                  <span className="text-white">{config.infoStaggerSec.toFixed(2)} s</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.4}
                  step={0.05}
                  value={config.infoStaggerSec}
                  onChange={(e) =>
                    setConfig({ ...config, infoStaggerSec: Number(e.target.value) })
                  }
                  className="studio-range w-full"
                />
              </div>

              <label className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08] cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-white block">Efeitos sonoros nos cortes</span>
                  <span className="text-[11px] text-zinc-500">Whoosh, impacto e pop sincronizados</span>
                </div>
                <input
                  type="checkbox"
                  checked={config.sfxEnabled !== false}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      sfxEnabled: e.target.checked,
                    })
                  }
                  className="w-5 h-5 accent-orange-500 rounded"
                />
              </label>

              <label className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.08] cursor-pointer">
                <div>
                  <span className="text-xs font-bold text-white block">Movimento suave</span>
                  <span className="text-[11px] text-zinc-500">Ativo no computador (leve no celular)</span>
                </div>
                <input
                  type="checkbox"
                  checked={config.motionBlur.enabled}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      motionBlur: { ...config.motionBlur, enabled: e.target.checked },
                    })
                  }
                  className="w-5 h-5 accent-orange-500 rounded"
                />
              </label>

              {/* Meu saldo e pacotes (visível no celular e desktop) */}
              <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-orange-400" />
                      Meu saldo e créditos
                    </p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {quota.freeAvailable
                        ? '1 vídeo grátis disponível'
                        : `${quota.paidCredits} crédito${quota.paidCredits === 1 ? '' : 's'} · ${formatBRL(walletCents)} em saldo`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPayError(null);
                      setPayModalOpen(true);
                    }}
                    className="shrink-0 px-3.5 py-2 min-h-[38px] rounded-xl bg-orange-500/20 hover:bg-orange-500 hover:text-black border border-orange-400/30 text-orange-300 text-xs font-bold transition-all active:scale-[0.97]"
                  >
                    Adicionar
                  </button>
                </div>
              </div>

              {authUser && import.meta.env.VITE_TELEGRAM_BOT_USERNAME ? (
                <div className="pt-3 border-t border-white/[0.08]">
                  <a
                    href={`https://t.me/${String(import.meta.env.VITE_TELEGRAM_BOT_USERNAME).replace(/^@/, '')}?start=${authUser.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold transition-all"
                  >
                    <Send className="w-4 h-4" />
                    Conectar meu Telegram (avisos e cupons)
                  </a>
                </div>
              ) : null}

              {/* Campo de Cupom Promocional */}
              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <label className="text-xs font-bold text-zinc-300 block">
                  Tem um cupom?
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Ex.: SEXTOU1"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRedeemCoupon()}
                    disabled={couponLoading || !couponCode.trim()}
                    className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-orange-500 hover:text-black disabled:opacity-40 text-xs font-bold text-white transition-all"
                  >
                    {couponLoading ? '...' : 'Aplicar'}
                  </button>
                </div>
                {couponMsg && (
                  <p
                    className={`text-[11px] font-semibold ${
                      couponMsg.ok ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {couponMsg.text}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Barra fixa de ação ao final das abas: Próximo passo + GERAR VÍDEO */}
          <div className="flex items-center gap-2.5 pt-1">
            {editorTab !== 'ajustes' && (
              <button
                type="button"
                onClick={() =>
                  setEditorTab(
                    editorTab === 'arte'
                      ? 'estilo'
                      : editorTab === 'estilo'
                      ? 'musica'
                      : 'ajustes'
                  )
                }
                className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-3.5 min-h-[50px] rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 font-bold text-xs sm:text-sm transition-all"
              >
                <span>
                  {editorTab === 'arte'
                    ? 'Estilo →'
                    : editorTab === 'estilo'
                    ? 'Música →'
                    : 'Ajustes →'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={handleGeneratePreview}
              aria-label="Gerar prévia do vídeo com os efeitos escolhidos"
              className={`flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 min-h-[50px] rounded-2xl font-extrabold text-sm transition-all active:scale-[0.98] ${
                hasPendingChanges
                  ? 'bg-gradient-to-r from-orange-500 to-rose-600 text-white shadow-[0_0_32px_rgba(249,115,22,0.55)] ring-2 ring-orange-300/60'
                  : 'bg-gradient-to-r from-orange-500/90 to-rose-600/90 hover:shadow-[0_0_28px_rgba(249,115,22,0.45)] text-white'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {hasPendingChanges ? 'Gerar vídeo (ver mudanças)' : 'Gerar vídeo'}
              </span>
            </button>
          </div>
        </section>
      </main>

      {/* Modal de Cadastro/Login rápido após o 1º vídeo grátis (sem confirmação por e-mail!) */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 sm:bg-black/75 sm:backdrop-blur-md p-4">
          <div className="relative w-full max-w-md rounded-[32px] p-7 bg-[#0f0f15] border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.8)] space-y-5">
            <button
              onClick={() => setAuthModalOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-zinc-400 hover:text-white transition-colors"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1.5">
              <h3 className="font-display text-2xl font-bold text-white">
                {authMode === 'register'
                  ? 'Crie sua conta grátis'
                  : 'Entrar na sua conta'}
              </h3>
              <p className="text-sm text-zinc-400">
                {authMode === 'register'
                  ? 'Leva 10 segundos — sem precisar confirmar e-mail! Assim você continua criando vídeos por R$ 3,00.'
                  : 'Entre com seu e-mail e senha para continuar.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.05]">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  authMode === 'register'
                    ? 'bg-orange-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Criar conta
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  authMode === 'login'
                    ? 'bg-orange-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Já tenho conta
              </button>
            </div>

            {authNotice && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs font-medium">
                {authNotice}
              </div>
            )}

            {authError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-medium">
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-3">
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Seu e-mail"
                className="w-full px-4 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
              />

              {authMode === 'register' && (
                <input
                  type="tel"
                  required
                  value={authPhone}
                  onChange={(e) => setAuthPhone(e.target.value)}
                  placeholder="Seu celular (WhatsApp / Telegram)"
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                />
              )}

              {authMode === 'reset_confirm' && (
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="Código de 6 dígitos"
                  className="w-full px-4 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm font-mono text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                />
              )}

              {authMode !== 'reset' && (
                <div className="relative">
                  <input
                    type={authShowPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder={
                      authMode === 'reset_confirm'
                        ? 'Nova senha (mínimo 6 caracteres)'
                        : 'Senha (mínimo 6 caracteres)'
                    }
                    className="w-full pl-4 pr-11 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setAuthShowPassword((v) => !v)}
                    aria-label={authShowPassword ? 'Ocultar senha' : 'Ver senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                  >
                    {authShowPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              )}

              {authMode === 'login' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('reset');
                      setAuthError(null);
                      setAuthNotice(null);
                    }}
                    className="text-xs font-semibold text-orange-400 hover:text-orange-300"
                  >
                    Esqueci minha senha
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 text-white font-bold text-sm hover:shadow-[0_0_30px_rgba(249,115,22,0.45)] disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-all"
              >
                {authLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <span>
                    {authMode === 'register'
                      ? 'Criar conta e continuar'
                      : authMode === 'login'
                      ? 'Entrar'
                      : authMode === 'reset'
                      ? 'Enviar código'
                      : 'Salvar nova senha'}
                  </span>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Pacotes (1, 5, 10 vídeos) e Saldo Livre via InfinitePay */}
      {payModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 sm:bg-black/80 sm:backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg my-auto rounded-[28px] p-5 sm:p-7 bg-[#0f0f15] border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.85)] space-y-4">
            <button
              onClick={() => setPayModalOpen(false)}
              className="absolute top-4 right-4 p-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-zinc-400 hover:text-white transition-colors"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-3 pr-10">
              <div className="w-11 h-11 shrink-0 rounded-2xl bg-gradient-to-br from-orange-500/25 to-rose-500/25 border border-orange-400/30 flex items-center justify-center text-orange-400">
                <Wallet className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                  {quota.freeAvailable || quota.paidCredits > 0 || walletCents >= VIDEO_PRICE_CENTS
                    ? 'Pacotes e saldo da conta'
                    : 'Escolha como prefere continuar'}
                </h3>
                <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                  Pague <strong className="text-white">1 vídeo</strong>, economize com pacote ou coloque{' '}
                  <strong className="text-orange-400">saldo livre</strong> para usar quando quiser.
                </p>
              </div>
            </div>

            {/* Resumo atual */}
            <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] text-xs">
              <div>
                <span className="text-zinc-500 block">Créditos de pacote</span>
                <strong className="text-white font-display text-base">
                  {quota.paidCredits} vídeo{quota.paidCredits === 1 ? '' : 's'}
                </strong>
              </div>
              <div>
                <span className="text-zinc-500 block">Saldo na conta</span>
                <strong className="text-emerald-300 font-display text-base">
                  {formatBRL(walletCents)}
                </strong>
              </div>
            </div>

            {/* 3 pacotes fixos */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {CREDIT_PACKAGES.map((pkg) => {
                const active = selectedPlan === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlan(pkg.id);
                      setPayError(null);
                    }}
                    className={`relative text-left p-3.5 min-h-[104px] rounded-2xl border transition-all duration-150 active:scale-[0.98] flex flex-col justify-between gap-2 ${
                      active
                        ? 'bg-orange-500/15 border-orange-400 shadow-[0_0_24px_rgba(249,115,22,0.25)]'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/25 hover:bg-white/[0.06]'
                    }`}
                  >
                    {pkg.badge && (
                      <span
                        className={`absolute -top-2.5 left-3 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                          pkg.id === 'pack5'
                            ? 'bg-orange-500 text-black'
                            : 'bg-emerald-500 text-black'
                        }`}
                      >
                        {pkg.badge}
                      </span>
                    )}
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <span className="text-xs font-bold text-white leading-tight">
                        {pkg.title}
                      </span>
                      {pkg.discountLabel && (
                        <span className="shrink-0 text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                          {pkg.discountLabel}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="font-display text-xl font-bold text-white leading-none">
                        {formatBRL(pkg.priceCents)}
                      </p>
                      <p className="text-[10px] text-zinc-400 mt-1">{pkg.unitLabel}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Opção 4: Colocar saldo livre */}
            <div
              onClick={() => {
                setSelectedPlan('wallet');
                setPayError(null);
              }}
              className={`cursor-pointer rounded-2xl p-4 border transition-all duration-150 space-y-3 ${
                selectedPlan === 'wallet'
                  ? 'bg-emerald-500/10 border-emerald-400/70 shadow-[0_0_24px_rgba(16,185,129,0.18)]'
                  : 'bg-white/[0.03] border-white/10 hover:border-white/25 hover:bg-white/[0.05]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">Colocar saldo na conta</p>
                  <p className="text-[11px] text-zinc-400">
                    Deposite o quanto quiser (cada vídeo desconta R$ 3,00)
                  </p>
                </div>
                <span
                  className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                    selectedPlan === 'wallet'
                      ? 'border-emerald-400 bg-emerald-400'
                      : 'border-zinc-600'
                  }`}
                >
                  {selectedPlan === 'wallet' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-black" />
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['10', '20', '50'].map((val) => {
                  const activeChip =
                    selectedPlan === 'wallet' && customWalletInput === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPlan('wallet');
                        setCustomWalletInput(val);
                        setPayError(null);
                      }}
                      className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold border transition-all ${
                        activeChip
                          ? 'bg-emerald-500 text-black border-emerald-400'
                          : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border-white/10'
                      }`}
                    >
                      R$ {val}
                    </button>
                  );
                })}
                <div
                  className="relative flex-1 min-w-[120px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                    R$
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={customWalletInput}
                    onFocus={() => setSelectedPlan('wallet')}
                    onChange={(e) => {
                      setSelectedPlan('wallet');
                      setCustomWalletInput(e.target.value);
                      setPayError(null);
                    }}
                    placeholder="Outro valor"
                    aria-label="Valor em reais para depositar"
                    className="w-full pl-9 pr-3 py-2 min-h-[38px] rounded-xl bg-black/40 border border-white/15 text-sm font-bold text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              {selectedPlan === 'wallet' && (
                <p className="text-[11px] font-medium text-emerald-300">
                  {customWalletCents < VIDEO_PRICE_CENTS
                    ? 'Valor mínimo para depósito: R$ 3,00'
                    : customWalletCents > 50000
                    ? 'Valor máximo por depósito: R$ 500,00'
                    : (() => {
                        const vids = Math.floor(customWalletCents / VIDEO_PRICE_CENTS);
                        const rest = customWalletCents % VIDEO_PRICE_CENTS;
                        return `Dá para fazer ${vids} vídeo${vids > 1 ? 's' : ''}${
                          rest > 0 ? ` e ainda sobram ${formatBRL(rest)} de saldo.` : '.'
                        }`;
                      })()}
                </p>
              )}
            </div>

            {/* Cupom promocional */}
            <form onSubmit={handleRedeemCoupon} className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Cupom promocional (opcional)"
                  className="flex-1 min-w-0 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white/[0.05] border border-white/10 text-xs font-mono text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={couponLoading || !couponCode.trim()}
                  className="px-4 py-2.5 min-h-[42px] rounded-xl bg-white/[0.1] hover:bg-white/[0.18] disabled:opacity-40 text-xs font-bold text-white transition-all"
                >
                  {couponLoading ? '...' : 'Usar'}
                </button>
              </div>
              {couponMsg && (
                <p
                  className={`text-[11px] font-semibold ${
                    couponMsg.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {couponMsg.text}
                </p>
              )}
            </form>

            {payError && (
              <p className="text-xs font-semibold text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3.5 py-2">
                {payError}
              </p>
            )}

            <button
              onClick={handlePayNow}
              disabled={payLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-4 min-h-[52px] rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:shadow-[0_0_40px_rgba(249,115,22,0.55)] disabled:opacity-60 text-white font-bold text-sm sm:text-base transition-all active:scale-[0.98]"
            >
              {payLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Abrindo pagamento...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 shrink-0" />
                  <span>
                    {selectedPlan === 'single'
                      ? 'Pagar R$ 3,00 (1 vídeo)'
                      : selectedPlan === 'pack5'
                      ? 'Comprar 5 vídeos por R$ 13,00'
                      : selectedPlan === 'pack10'
                      ? 'Comprar 10 vídeos por R$ 25,00'
                      : `Depositar ${formatBRL(customWalletCents)} de saldo`}
                  </span>
                </>
              )}
            </button>

            <p className="text-[11px] text-center text-zinc-500">
              Pagamento seguro para <span className="text-zinc-300 font-semibold">$toyesterday</span> · Você preenche os dados 1 só vez e o crédito/saldo entra na hora.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
