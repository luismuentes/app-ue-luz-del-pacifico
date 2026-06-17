/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  Smartphone, 
  Download, 
  Info, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Sparkles, 
  AlertCircle,
  QrCode,
  Laptop,
  Apple,
  Chrome,
  ArrowRight,
  ArrowLeft,
  MonitorCheck,
  CheckCircle,
  ExternalLink,
  LaptopMinimal,
  Check,
  SmartphoneNfc
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type SelectedPlatform = 'android' | 'ios' | 'pc';

interface AndroidInstallerProps {
  onClose?: () => void;
  showDismissButton?: boolean;
  forceOpen?: boolean;
}

export default function AndroidInstaller({ onClose, showDismissButton = true, forceOpen = false }: AndroidInstallerProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [activePlatform, setActivePlatform] = useState<SelectedPlatform>('android');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('');
  const [currentUrl, setCurrentUrl] = useState<string>('');
  const [showManualHelp, setShowManualHelp] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isDismissed, setIsDismissed] = useState(() => {
    if (forceOpen) return false;
    return localStorage.getItem('ue_luz_universal_installer_dismissed') === 'true';
  });

  useEffect(() => {
    if (forceOpen) {
      setIsDismissed(false);
    }
  }, [forceOpen]);

  useEffect(() => {
    // Determine active URL securely in client mode
    const url = window.location.href;
    setCurrentUrl(url);

    // Dynamic QR Code generation using local "qrcode" package
    QRCode.toDataURL(url, {
      width: 256,
      margin: 2,
      color: {
        dark: '#0f172a', // slate-900
        light: '#ffffff'
      }
    })
    .then(dataUrl => {
      setQrCodeDataUrl(dataUrl);
    })
    .catch(err => {
      console.error('Error generating installer QR code:', err);
    });

    // Detect browser environment/OS and set natural default tab
    const ua = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setActivePlatform('ios');
    } else if (/android/.test(ua)) {
      setActivePlatform('android');
    } else {
      setActivePlatform('pc');
    }

    // Capture standard PWA installation event (for Chrome on Android or compatible PCs)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();

    const { outcome } = await deferredPrompt.userChoice;
    console.log(`Resultado de la instalación: ${outcome}`);

    setDeferredPrompt(null);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDismiss = () => {
    setIsDismissed(true);
    if (!forceOpen) {
      localStorage.setItem('ue_luz_universal_installer_dismissed', 'true');
    }
    if (onClose) {
      onClose();
    }
  };

  // Generate a .url internet shortcut file for Windows and Mac
  const handleDownloadShortcut = () => {
    const fileContent = `[InternetShortcut]\nURL=${currentUrl}\nIDList=\nIconIndex=0\nHotKey=0\n`;
    const blob = new Blob([fileContent], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Luz_del_Pacifico_Asistencia.url');
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isDismissed) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden text-white"
    >
      {/* Aesthetic background decorations */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/3 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
      
      {/* Return to System (Dismiss) button */}
      <button 
        onClick={handleDismiss}
        className="absolute top-4 right-4 group px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 hover:border-white/20 text-slate-200 hover:text-white transition-all cursor-pointer z-20 flex items-center gap-1.5 text-xs font-bold shadow-md hover:shadow-indigo-500/20"
        title="Volver al sistema"
      >
        <ArrowLeft className="w-4 h-4 text-cyan-400 group-hover:-translate-x-0.5 transition-transform duration-200 shrink-0" />
        <span className="hidden sm:inline">Volver al Sistema Principal</span>
        <span className="inline sm:hidden">Volver</span>
      </button>

      {/* Main Grid: Header & Platform selectors on left, Dynamic QR preview on the right */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 relative z-10">
        
        {/* Left column: Text content and platform choosing system */}
        <div className="md:col-span-8 flex flex-col justify-between space-y-4">
          
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-cyan-500/15 border border-cyan-500/20 text-cyan-300 font-bold text-[9px] tracking-widest uppercase px-2 py-0.5 rounded-full flex items-center gap-1.5 font-mono">
                <Sparkles className="w-2.5 h-2.5 animate-pulse" />
                Instalador Multiplataforma
              </span>
              <span className="bg-indigo-500/20 border border-indigo-400/20 text-indigo-300 font-bold text-[9px] tracking-widest uppercase px-2 py-0.5 rounded-full">
                Acceso Rápido PWA
              </span>
            </div>

            <h3 className="text-base sm:text-lg font-black tracking-tight font-display text-white">
              Soporte de Instalación para Docentes y Administradores
            </h3>
            <p className="text-xs text-indigo-100/90 leading-relaxed max-w-xl">
              Nuestra aplicación opera como una <strong>PWA (Progressive Web App)</strong>. Puedes instalarla en cualquier dispositivo para tener acceso directo instantáneo y omitir el navegador.
            </p>
          </div>

          {/* Platforms Tab Selector */}
          <div className="flex p-1 bg-slate-950/40 rounded-xl border border-indigo-900/35 max-w-md w-full">
            <button
              onClick={() => setActivePlatform('android')}
              className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                activePlatform === 'android' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android</span>
            </button>
            <button
              onClick={() => setActivePlatform('ios')}
              className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                activePlatform === 'ios' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Apple className="w-3.5 h-3.5" />
              <span>iPhone/iPad</span>
            </button>
            <button
              onClick={() => setActivePlatform('pc')}
              className={`flex-1 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition cursor-pointer ${
                activePlatform === 'pc' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LaptopMinimal className="w-3.5 h-3.5" />
              <span>PC / Laptop</span>
            </button>
          </div>

          {/* Render Platform-specific content */}
          <div className="min-h-24 bg-slate-950/20 border border-indigo-500/10 p-4 rounded-2xl">
            
            {/* ANDROID PANEL */}
            {activePlatform === 'android' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-1 px-2 rounded-lg bg-emerald-500/10 text-emerald-400 font-mono text-xs font-bold mt-0.5 shrink-0">Android OS</div>
                  <div>
                    <p className="text-xs font-bold text-white">Instalación automática mediante Google Chrome:</p>
                    <p className="text-[11px] text-slate-300 mt-0.5">La app es compatible con la instalación directa para un inicio rápido en smartphones.</p>
                  </div>
                </div>

                {deferredPrompt ? (
                  <button
                    onClick={handleInstallClick}
                    className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 active:scale-[0.98] text-slate-950 font-black tracking-wide text-xs rounded-xl shadow-md transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Instalar en mi Android</span>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-amber-300 text-[11px] font-bold">
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>Instrucciones manuales de instalación (Android):</span>
                    </div>
                    <ol className="list-decimal list-inside text-[11px] text-slate-300 space-y-1 pl-1">
                      <li>Escanea el código QR de la derecha con tu cámara.</li>
                      <li>Abre el enlace en el navegador <strong className="text-white">Google Chrome</strong>.</li>
                      <li>Pulsa el botón de opciones <strong className="text-white">"⋮" (tres puntos)</strong> arriba a la derecha.</li>
                      <li>Selecciona <strong className="text-cyan-400 font-semibold">"Instalar aplicación"</strong> o "Añadir a pantalla de inicio".</li>
                    </ol>
                  </div>
                )}
              </div>
            )}

            {/* IOS PANEL */}
            {activePlatform === 'ios' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-1 px-2 rounded-lg bg-indigo-500/10 text-indigo-400 font-mono text-xs font-bold mt-0.5 shrink-0">Apple iOS</div>
                  <div>
                    <p className="text-xs font-bold text-white">Guía de Acceso en pantalla para iPhone / iPad:</p>
                    <p className="text-[11px] text-slate-300 mt-0.5">Safari es el único navegador en iOS permitido para registrar accesos directos.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-cyan-300 text-[11px] font-bold">
                    <Info className="w-3.5 h-3.5 shrink-0" />
                    <span>Sigue estos pasos en tu iPhone:</span>
                  </div>
                  <ol className="list-decimal list-inside text-[11px] text-slate-300 space-y-1.5 pl-1">
                    <li>Escanea el código QR de la derecha con la cámara oficial de tu Apple.</li>
                    <li>Ábrelo utilizando el navegador de fábrica <strong className="text-white">Safari</strong>.</li>
                    <li>Toca el botón <strong className="text-white">Compartir (el icono de la flecha hacia arriba)</strong> en la barra inferior.</li>
                    <li>Desliza el menú de opciones y elige <strong className="text-cyan-400 font-bold">"Añadir a la pantalla de inicio"</strong>.</li>
                  </ol>
                </div>
              </div>
            )}

            {/* PC / LAPTOP PANEL */}
            {activePlatform === 'pc' && (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="p-1 px-2 rounded-lg bg-cyan-500/10 text-cyan-400 font-mono text-xs font-bold mt-0.5 shrink-0">Escritorio</div>
                  <div>
                    <p className="text-xs font-bold text-white">Generar Acceso Directo de Escritorio para PC / Laptop:</p>
                    <p className="text-[11px] text-slate-300 mt-0.5">Crea un archivo de acceso rápido interactivo para abrir la aplicación instantáneamente desde tu escritorio de Windows o macOS.</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={handleDownloadShortcut}
                    className="flex items-center gap-1.5 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 active:scale-[0.98] text-slate-950 font-black tracking-wide text-xs rounded-xl shadow-md transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-950" />
                    <span>Descargar Acceso Directo (.url)</span>
                  </button>

                  <button
                    onClick={handleCopyLink}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-750 active:scale-[0.98] text-slate-205 text-xs font-semibold rounded-xl border border-slate-700 transition cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>¡Enlace Copiado!</span>
                      </>
                    ) : (
                      <>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                        <span>Copiar Enlace del Sistema</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="bg-slate-950/40 p-2.5 rounded-xl border border-indigo-900/20 text-[10px] text-slate-300 mt-2">
                  <span className="font-bold text-white uppercase font-sans border-b border-indigo-500/20 pb-0.5 block mb-1">Método Directo de Navegador</span>
                  En Chrome o Edge de PC, verás un icono de <strong>"Instalar" (pantalla con flecha)</strong> al final de la barra de direcciones superior. Haz clic para anclarlo nativamente en tu sistema operativo.
                </div>
              </div>
            )}

          </div>

        </div>

        {/* Right column: The rendered dynamic installation QR code */}
        <div className="md:col-span-4 flex flex-col items-center justify-center p-3 sm:p-4 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-md">
          <div className="text-center space-y-1 mb-2">
            <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
              <QrCode className="w-3 h-3 text-indigo-600" />
              Escanear Código
            </span>
            <p className="text-[11px] font-black uppercase text-slate-800 tracking-wide">
              Instalar en Celular
            </p>
          </div>

          <div className="relative w-36 h-36 sm:w-40 sm:h-40 bg-slate-50 border border-slate-100 p-1.5 rounded-2xl flex items-center justify-center shadow-inner overflow-hidden">
            {qrCodeDataUrl ? (
              <img 
                src={qrCodeDataUrl} 
                alt="Instalador QR" 
                className="w-full h-full object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="animate-pulse flex items-center justify-center h-full w-full">
                <SpinnerIcon className="w-6 h-6 text-slate-300" />
              </div>
            )}
            
            {/* Tiny app logo overlay in the center of QR code for premium aesthetic */}
            <div className="absolute w-8 h-8 rounded-lg bg-white p-0.5 shadow-md flex items-center justify-center border border-slate-100">
              <img 
                src="/app_icon.png" 
                alt="App" 
                className="w-full h-full object-contain rounded-md"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="mt-2.5 text-center leading-tight">
            <span className="text-[9px] text-slate-400 font-semibold font-mono block">Enlace Autodetectado:</span>
            <span className="text-[9.5px] font-bold text-indigo-900 break-all select-all font-mono">
              {currentUrl ? currentUrl.replace(/^https?:\/\//, '').substring(0, 24) + '...' : 'Generando...'}
            </span>
          </div>
        </div>

      </div>

    </motion.div>
  );
}

// Minimalist Spinner Vector Icon
function SpinnerIcon({ className }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
    </svg>
  );
}
