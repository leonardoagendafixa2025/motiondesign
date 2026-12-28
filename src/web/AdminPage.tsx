import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Film,
  ImagePlus,
  Layers,
  Loader2,
  Music,
  Sparkles,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { FlyerComposition } from '../FlyerComposition';
import type { EnterDirection, FlyerConfig, FlyerLayer, LayerRole } from '../types';

interface AdminPageProps {
  initialConfig: FlyerConfig;
  onBackHome: () => void;
}

const ROLE_OPTIONS: Array<{ value: LayerRole; label: string; color: string }> = [
  { value: 'background', label: 'Fundo', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'ornament', label: 'Enfeite', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { value: 'hero', label: 'Imagem Principal', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'title', label: 'Título', color: 'bg-violet-50 text-violet-700 border-violet-200' },
  { value: 'info', label: 'Informação', color: 'bg-slate-100 text-slate-700 border-slate-200' },
];

const ENTER_OPTIONS: Array<{ value: EnterDirection; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'top', label: 'Topo' },
  { value: 'bottom', label: 'Base' },
  { value: 'left', label: 'Esquerda' },
  { value: 'right', label: 'Direita' },
];

export const AdminPage: React.FC<AdminPageProps> = ({
  initialConfig,
  onBackHome,
}) => {
  const [config, setConfig] = useState<FlyerConfig>(initialConfig);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bpm, setBpm] = useState<number | null>(122.4);

  const [renderJob, setRenderJob] = useState<{
    id: string;
    status: 'rendering' | 'done' | 'error';
    progress: number;
    downloadUrl: string | null;
    error: string | null;
  } | null>(null);

  const psdInputRef = useRef<HTMLInputElement>(null);
  const pngInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  // Checa se a API local está ativa
  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setApiOnline(Boolean(d?.ok)))
      .catch(() => setApiOnline(false));
  }, []);

  // Poll de progresso do render MP4
  useEffect(() => {
    if (!renderJob || renderJob.status !== 'rendering') return;
    const t = setInterval(() => {
      fetch(`/api/render/${renderJob.id}`)
        .then((r) => r.json())
        .then((data) => {
          setRenderJob(data);
        })
        .catch(() => {});
    }, 1500);
    return () => clearInterval(t);
  }, [renderJob]);

  const handleLoadExample = useCallback(async () => {
    setErrorMsg(null);
    setConfig(initialConfig);
    setBpm(122.4);
  }, [initialConfig]);

  const handleUploadPsd = async (file: File) => {
    setErrorMsg(null);
    setBusyMessage(`Extraindo camadas de "${file.name}" (pode levar ~30-60s em PSDs grandes)...`);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/upload-psd', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao extrair PSD');

      setConfig((prev) => ({
        ...prev,
        name: file.name.replace(/\.psd$/i, ''),
        originalSrc: data.originalSrc,
        flyerAspectRatio: data.flyerAspectRatio,
        mode: data.layers.length > 0 ? 'layers' : 'blocks',
        layers: data.layers,
      }));
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Falha ao enviar PSD.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleUploadPngs = async (files: FileList) => {
    if (!files.length) return;
    setErrorMsg(null);
    setBusyMessage('Enviando imagens PNG...');
    try {
      if (apiOnline) {
        const form = new FormData();
        Array.from(files).forEach((f) => form.append('files', f));
        const res = await fetch('/api/upload-pngs', { method: 'POST', body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao enviar PNGs');
        setConfig((prev) => ({
          ...prev,
          name: files[0].name.replace(/\.png$/i, ''),
          originalSrc: data.originalSrc,
          flyerAspectRatio: undefined,
          mode: data.layers.length > 0 ? 'layers' : 'blocks',
          layers: data.layers,
        }));
      } else {
        // Fallback instantâneo 100% no navegador via blob URLs
        const arr = Array.from(files);
        const urls = arr.map((f) => ({ f, url: URL.createObjectURL(f) }));
        const orig =
          urls.find((u) => u.f.name.toLowerCase().includes('original')) || urls[0];
        const layers: FlyerLayer[] = urls
          .filter((u) => !(urls.length > 1 && u.url === orig.url && u.f.name.toLowerCase().includes('original')))
          .map((u, idx) => ({
            id: `local_${idx}_${Date.now()}`,
            src: u.url,
            role: 'info',
            label: u.f.name.replace(/\.png$/i, ''),
            enterFrom: 'auto',
            order: idx,
            zIndex: idx + 1,
            visible: true,
          }));
        setConfig((prev) => ({
          ...prev,
          name: orig.f.name.replace(/\.png$/i, ''),
          originalSrc: orig.url,
          mode: layers.length > 0 ? 'layers' : 'blocks',
          layers: urls.length === 1 ? [] : layers,
        }));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Falha ao enviar PNGs.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleUploadAudio = async (file: File) => {
    setErrorMsg(null);
    setBusyMessage('Analisando batidas da música...');
    try {
      if (apiOnline) {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/upload-audio', { method: 'POST', body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao enviar áudio');
        setBpm(data.bpm || null);
        setConfig((prev) => ({
          ...prev,
          audio: {
            ...prev.audio,
            src: data.src,
            beatTimesSec: data.beatTimesSec || [],
          },
        }));
      } else {
        const url = URL.createObjectURL(file);
        setBpm(null);
        setConfig((prev) => ({
          ...prev,
          audio: { ...prev.audio, src: url, beatTimesSec: [] },
        }));
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Falha ao enviar música.');
    } finally {
      setBusyMessage(null);
    }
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

  const handleExportMp4 = async () => {
    if (!apiOnline) {
      setErrorMsg('Servidor local desligado. Inicie com "npm run dev:all" para renderizar MP4.');
      return;
    }
    setErrorMsg(null);
    try {
      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao iniciar renderização');
      setRenderJob({
        id: data.jobId,
        status: 'rendering',
        progress: 2,
        downloadUrl: null,
        error: null,
      });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Erro ao exportar MP4.');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'flyer'}.config.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const durationFrames = Math.max(
    30,
    Math.round(config.durationInSeconds * config.fps)
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Topbar do Admin */}
      <header className="sticky top-0 z-40 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-bold text-xs sm:text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Site</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shrink-0">
              <Film className="w-4 h-4" />
            </div>
            <div className="truncate">
              <p className="text-sm font-extrabold text-slate-900 truncate">
                Estúdio Admin
              </p>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                {config.name}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
              apiOnline
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                apiOnline ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {apiOnline ? 'API PSD + MP4 Online' : 'Modo Prévia Local'}
          </span>

          <button
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-white border border-slate-200 hover:border-emerald-300 text-slate-700 font-bold text-xs transition-colors"
            title="Baixar configuração em JSON"
          >
            <FileCode2 className="w-4 h-4" />
            <span className="hidden sm:inline">JSON</span>
          </button>

          <button
            onClick={handleExportMp4}
            disabled={renderJob?.status === 'rendering'}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 disabled:opacity-60 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-emerald-600/25 transition-all"
          >
            {renderJob?.status === 'rendering' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{renderJob.progress}%</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Exportar MP4</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Avisos */}
      {(busyMessage || errorMsg || renderJob?.status === 'done') && (
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 pt-3 space-y-2">
          {busyMessage && (
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-800 text-sm font-semibold">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{busyMessage}</span>
            </div>
          )}
          {errorMsg && (
            <div className="flex items-center justify-between gap-2.5 px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                onClick={() => setErrorMsg(null)}
                className="text-xs font-extrabold underline"
              >
                Fechar
              </button>
            </div>
          )}
          {renderJob?.status === 'done' && renderJob.downloadUrl && (
            <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-bold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>MP4 1080×1920 renderizado com sucesso!</span>
              </div>
              <a
                href={renderJob.downloadUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar MP4
              </a>
            </div>
          )}
        </div>
      )}

      {/* Grid principal 3 colunas */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Coluna Esquerda: Uploads & Camadas */}
        <section className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm shadow-slate-200/50 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-600" />
                <span>Arquivos do Flyer</span>
              </h2>
              <button
                onClick={handleLoadExample}
                className="text-[11px] font-bold text-emerald-700 hover:underline"
              >
                Carregar exemplo
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all text-center min-h-[96px]"
              >
                <Layers className="w-5 h-5 text-emerald-600" />
                <span className="text-xs font-extrabold text-slate-800">
                  Enviar .PSD
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  Extrai camadas auto
                </span>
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
                className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl border-2 border-dashed border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition-all text-center min-h-[96px]"
              >
                <ImagePlus className="w-5 h-5 text-sky-600" />
                <span className="text-xs font-extrabold text-slate-800">
                  PNGs em camadas
                </span>
                <span className="text-[10px] font-semibold text-slate-400">
                  Ou só original.png
                </span>
              </button>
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
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50 hover:bg-emerald-50/60 border border-slate-200/80 hover:border-emerald-300 transition-all"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Music className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-xs font-bold text-slate-700 truncate">
                  {config.audio.src
                    ? config.audio.src.split('/').pop()
                    : 'Adicionar música opcional (.mp3 / .wav)'}
                </span>
              </div>
              {bpm && (
                <span className="shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {bpm} BPM
                </span>
              )}
            </button>
          </div>

          {/* Lista de Camadas */}
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm shadow-slate-200/50">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600" />
                <span>Camadas ({config.layers.length})</span>
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">
                {config.layers.length === 0 ? 'Modo blocos' : 'Ordem = z-index'}
              </span>
            </div>

            {config.layers.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-100">
                <Sparkles className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-600">
                  Nenhuma camada separada ainda.
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  No modo automático, o original.png é revelado por blocos (topo, meio, rodapé).
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1 thin-scroll">
                {config.layers.map((layer, idx) => {
                  const isVisible = layer.visible !== false;
                  return (
                    <div
                      key={layer.id}
                      className={`p-3 rounded-2xl border transition-all ${
                        isVisible
                          ? 'bg-slate-50/70 border-slate-200/80'
                          : 'bg-slate-50/30 border-slate-100 opacity-55'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-12 rounded-lg overflow-hidden bg-slate-900/5 border border-slate-200 shrink-0 flex items-center justify-center">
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
                            onChange={(e) =>
                              updateLayer(layer.id, { label: e.target.value })
                            }
                            className="w-full text-xs font-bold text-slate-900 bg-transparent border-b border-transparent focus:border-emerald-400 focus:outline-none truncate"
                          />
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <select
                              value={layer.role}
                              onChange={(e) =>
                                updateLayer(layer.id, {
                                  role: e.target.value as LayerRole,
                                })
                              }
                              className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 focus:border-emerald-400 focus:outline-none"
                            >
                              {ROLE_OPTIONS.map((opt) => (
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
                                className="text-[11px] font-semibold px-1.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 focus:outline-none"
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
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => moveLayer(idx, -1)}
                              disabled={idx === 0}
                              className="p-1 rounded-md hover:bg-slate-200 disabled:opacity-30 text-slate-600"
                              title="Subir"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => moveLayer(idx, 1)}
                              disabled={idx === config.layers.length - 1}
                              className="p-1 rounded-md hover:bg-slate-200 disabled:opacity-30 text-slate-600"
                              title="Descer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() =>
                                updateLayer(layer.id, { visible: !isVisible })
                              }
                              className="p-1 rounded-md hover:bg-slate-200 text-slate-600"
                              title={isVisible ? 'Ocultar' : 'Mostrar'}
                            >
                              {isVisible ? (
                                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              onClick={() => removeLayer(layer.id)}
                              className="p-1 rounded-md hover:bg-rose-100 text-rose-500"
                              title="Remover"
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
        </section>

        {/* Coluna Central: Player Remotion ao vivo */}
        <section className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[400px] bg-slate-950 rounded-[32px] p-3 shadow-2xl shadow-slate-900/20 ring-1 ring-white/10">
            <div className="rounded-[24px] overflow-hidden bg-black aspect-[9/16]">
              <Player
                key={`${config.originalSrc}-${config.durationInSeconds}-${config.mode}`}
                component={FlyerComposition}
                inputProps={{ config }}
                durationInFrames={durationFrames}
                fps={config.fps}
                compositionWidth={config.width}
                compositionHeight={config.height}
                style={{ width: '100%', height: '100%' }}
                controls
                loop
                acknowledgeRemotionLicense
              />
            </div>

            <div className="mt-3 px-2 grid grid-cols-6 gap-1 text-center">
              {[
                { label: 'BG', color: 'bg-amber-500' },
                { label: 'Hero', color: 'bg-emerald-500' },
                { label: 'Título', color: 'bg-sky-500' },
                { label: 'Info', color: 'bg-violet-500' },
                { label: 'Mont.', color: 'bg-pink-500' },
                { label: 'Stop', color: 'bg-slate-400' },
              ].map((b) => (
                <div key={b.label} className="space-y-1">
                  <div className={`h-1.5 rounded-full ${b.color}`} />
                  <span className="block text-[9px] font-bold text-slate-400 uppercase">
                    {b.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Coluna Direita: Controles */}
        <section className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 shadow-sm shadow-slate-200/50 space-y-4">
            <h2 className="text-sm font-extrabold text-slate-900">
              Configurações do Vídeo
            </h2>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">
                Nome do projeto
              </label>
              <input
                type="text"
                value={config.name}
                onChange={(e) => setConfig({ ...config, name: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500">Modo</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'auto', label: 'Auto' },
                  { id: 'layers', label: 'Camadas' },
                  { id: 'blocks', label: 'Blocos' },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() =>
                      setConfig({
                        ...config,
                        mode: m.id as FlyerConfig['mode'],
                      })
                    }
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      config.mode === m.id
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-500">Duração</span>
                <span className="text-slate-900">{config.durationInSeconds} s</span>
              </div>
              <input
                type="range"
                min={6}
                max={30}
                step={1}
                value={config.durationInSeconds}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    durationInSeconds: Number(e.target.value),
                  })
                }
                className="w-full accent-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-500">Intervalo das infos</span>
                <span className="text-slate-900">
                  {config.infoStaggerSec.toFixed(2)} s
                </span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.4}
                step={0.05}
                value={config.infoStaggerSec}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    infoStaggerSec: Number(e.target.value),
                  })
                }
                className="w-full accent-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-500">Desfoque do fundo</span>
                <span className="text-slate-900">{config.backdropBlurPx} px</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={2}
                value={config.backdropBlurPx}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    backdropBlurPx: Number(e.target.value),
                  })
                }
                className="w-full accent-emerald-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-slate-500">Volume da música</span>
                <span className="text-slate-900">
                  {Math.round((config.audio.volume ?? 0.85) * 100)}%
                </span>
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
                className="w-full accent-emerald-600"
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 cursor-pointer">
              <div>
                <span className="text-xs font-extrabold text-slate-800 block">
                  Motion blur leve
                </span>
                <span className="text-[11px] text-slate-400">
                  Desativado no final parado
                </span>
              </div>
              <input
                type="checkbox"
                checked={config.motionBlur.enabled}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    motionBlur: {
                      ...config.motionBlur,
                      enabled: e.target.checked,
                    },
                  })
                }
                className="w-5 h-5 accent-emerald-600 rounded"
              />
            </label>
          </div>
        </section>
      </main>
    </div>
  );
};
