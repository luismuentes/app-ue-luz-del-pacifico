/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, Image, AlertCircle, CheckCircle, RefreshCw, Volume2, VolumeX, ShieldAlert, LogIn, LogOut, FileSpreadsheet, Layers, QrCode, Scan, UserCheck, UserMinus, IdCard, FileText, Upload } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Student } from '../types';

interface QRScannerProps {
  onScan: (scannedCode: string, mode: 'Entrada' | 'Salida') => void;
  isLoading: boolean;
  students: Student[];
  onBulkLoad: (importedStudents: Student[], markAttendanceMode?: 'Entrada' | 'Salida') => void;
}

export default function QRScanner({ onScan, isLoading, students, onBulkLoad }: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  const [cameraPermission, setCameraPermission] = useState<'prompt' | 'granted' | 'denied' | 'notsupported'>('prompt');
  const [isScanning, setIsScanning] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [scanMode, setScanMode] = useState<'Entrada' | 'Salida'>('Entrada');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeCameraId, setActiveCameraId] = useState<string>('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [manualCode, setManualCode] = useState('');

  // States for importing Google Sheets / Excel files
  const [parsedStudents, setParsedStudents] = useState<Student[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [isImportLoading, setIsImportLoading] = useState(false);

  // Sound generator using Web Audio API (cross-platform, offline-safe, zero external dependencies)
  const playBeepSound = (type: 'success' | 'error') => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      if (type === 'success') {
        // Double sweet notification tone (high-high)
        osc.type = 'sine';
        osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.15);
        
        // Second pitch
        setTimeout(() => {
          const osc2 = audioCtx.createOscillator();
          const gain2 = audioCtx.createGain();
          osc2.connect(gain2);
          gain2.connect(audioCtx.destination);
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(880.00, audioCtx.currentTime); // A5
          gain2.gain.setValueAtTime(0.12, audioCtx.currentTime);
          gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
          osc2.start();
          osc2.stop(audioCtx.currentTime + 0.25);
        }, 100);
      } else {
        // Deep warning tone
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.4);
      }
    } catch (e) {
      console.warn('Audio Context failed to play sound', e);
    }
  };

  // Enumerate cameras
  useEffect(() => {
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then(devices => {
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        setCameras(videoDevices);
        if (videoDevices.length > 0 && !activeCameraId) {
          // Default to environment/outward facing camera if available, otherwise first
          const backCam = videoDevices.find(d => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('entorno') || d.label.toLowerCase().includes('rear'));
          setActiveCameraId(backCam ? backCam.deviceId : videoDevices[0].deviceId);
        }
      }).catch(err => {
        console.error('Error enumerating video devices:', err);
      });
    } else {
      setCameraPermission('notsupported');
    }
  }, []);

  // Keep the capture handler in a mutable ref to handle changing scanMode, onScan, etc. without pausing or recreating stream tracks
  const handleCapturedCodeRef = useRef<((code: string) => void) | null>(null);
  useEffect(() => {
    handleCapturedCodeRef.current = handleCapturedCode;
  });

  // Manage Camera Streaming loop
  useEffect(() => {
    let stream: MediaStream | null = null;
    let animationFrameId: number;

    const startCamera = async () => {
      if (!isCameraActive || !activeCameraId) return;
      try {
        if (stream) {
          stream.getTracks().forEach(t => t.stop());
        }
        
        stream = await navigator.mediaDevices.getUserMedia({
          video: { 
            deviceId: activeCameraId ? { exact: activeCameraId } : undefined,
            width: { ideal: 640 },
            height: { ideal: 480 }
          }
        });
        
        setCameraPermission('granted');
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play();
          setIsScanning(true);
        }
      } catch (err) {
        console.error('Camera stream error:', err);
        setCameraPermission('denied');
        setIsScanning(false);
      }
    };

    if (isCameraActive && (cameraPermission === 'granted' || isScanning)) {
      startCamera();
    }

    // Decoding Loop
    const scanLoop = () => {
      if (!isCameraActive || !isScanning || !videoRef.current || !canvasRef.current) {
        animationFrameId = requestAnimationFrame(scanLoop);
        return;
      }

      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      if (ctx && video.readyState === video.HAVE_ENOUGH_DATA) {
        // match canvas sizing to video metadata
        if (canvas.width !== video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        // Draw camera frame to hidden canvas
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Read canvas frame pixels
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        
        // Scan with jsQR
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        if (code && code.data.trim()) {
          // Found QR Code!
          const scannedText = code.data.trim();
          if (handleCapturedCodeRef.current) {
            handleCapturedCodeRef.current(scannedText);
          } else {
            handleCapturedCode(scannedText);
          }
        }
      }

      animationFrameId = requestAnimationFrame(scanLoop);
    };

    if (isScanning && isCameraActive) {
      animationFrameId = requestAnimationFrame(scanLoop);
    }

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isScanning, activeCameraId, isCameraActive]);

  const handleCapturedCode = (codeText: string) => {
    // Temporary pause scan to avoid double triggering
    setIsScanning(false);
    
    // Play sound & notify
    playBeepSound('success');
    
    setFeedback({
      type: 'success',
      message: `¡Código detectado!: ${codeText}`
    });

    onScan(codeText, scanMode);

    // Resume scanning after 1.8 seconds delay
    setTimeout(() => {
      setFeedback(null);
      setIsScanning(true);
    }, 1800);
  };

  const requestPermissionAndStart = async (mode?: 'Entrada' | 'Salida') => {
    if (mode) {
      setScanMode(mode);
    }
    setIsCameraActive(true);
    try {
      const initialStream = await navigator.mediaDevices.getUserMedia({ video: true });
      initialStream.getTracks().forEach(t => t.stop());
      setCameraPermission('granted');
      setIsScanning(true);
      // Fetch devices list
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(d => d.kind === 'videoinput');
        setCameras(videoDevices);
        if (videoDevices.length > 0) {
          const backCam = videoDevices.find(d => d.label.toLowerCase().includes('back') || d.label.toLowerCase().includes('entorno') || d.label.toLowerCase().includes('rear'));
          setActiveCameraId(backCam ? backCam.deviceId : videoDevices[0].deviceId);
        }
      }
    } catch (e) {
      console.error('Permission denied', e);
      setCameraPermission('denied');
    }
  };

  // Decode from file uploaded (drag & drop or direct choose)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileType = file.type;
    const fileName = file.name.toLowerCase();
    
    // Check if the file is a Google Sheet/Excel/CSV/CBR spreadsheet
    const isSpreadsheet = 
      fileName.endsWith('.xlsx') || 
      fileName.endsWith('.xls') || 
      fileName.endsWith('.csv') || 
      fileName.endsWith('.tsv') || 
      fileName.endsWith('.cbr') || 
      fileName.endsWith('.txt') ||
      fileType.includes('spreadsheet') ||
      fileType.includes('excel') ||
      fileType.includes('csv');

    if (isSpreadsheet) {
      setImportFileName(file.name);
      setIsImportLoading(true);

      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const data = new Uint8Array(event.target?.result as ArrayBuffer);
          const XLSX = await import('xlsx');
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          
          // Convert worksheet rows to raw 2D array
          const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
          processSpreadsheetRows(rawRows);
        } catch (err) {
          console.warn('SheetJS binary parse failed, initiating plain text fallback:', err);
          readAsTextFallback(file);
        } finally {
          setIsImportLoading(false);
        }
      };

      reader.onerror = () => {
        setIsImportLoading(false);
        playBeepSound('error');
        setFeedback({
          type: 'error',
          message: 'No se pudo leer el archivo seleccionado.'
        });
        setTimeout(() => setFeedback(null), 3000);
      };

      reader.readAsArrayBuffer(file);
      return;
    }

    // Default image loading for QR code
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = img.width;
        tempCanvas.height = img.height;
        const tempCtx = tempCanvas.getContext('2d');
        if (tempCtx) {
          tempCtx.drawImage(img, 0, 0);
          const imgData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
          const code = jsQR(imgData.data, imgData.width, imgData.height);
          if (code && code.data.trim()) {
            handleCapturedCode(code.data.trim());
          } else {
            playBeepSound('error');
            setFeedback({
              type: 'error',
              message: 'No se pudo detectar un código QR válido en la imagen. Intenta con otra.'
            });
            setTimeout(() => setFeedback(null), 3000);
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Load and decode Google Sheet exported files or Excel spreadsheets (.xlsx, .csv, etc.)
  const handleSpreadsheetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFileName(file.name);
    setIsImportLoading(true);

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const XLSX = await import('xlsx');
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert worksheet rows to raw 2D array
        const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
        processSpreadsheetRows(rawRows);
      } catch (err) {
        console.warn('SheetJS binary parse failed, initiating plain text fallback:', err);
        readAsTextFallback(file);
      } finally {
        setIsImportLoading(false);
      }
    };

    reader.onerror = () => {
      setIsImportLoading(false);
      playBeepSound('error');
      setFeedback({
        type: 'error',
        message: 'No se pudo leer el archivo seleccionado.'
      });
      setTimeout(() => setFeedback(null), 3000);
    };

    reader.readAsArrayBuffer(file);
  };

  const readAsTextFallback = (file: File) => {
    const textReader = new FileReader();
    textReader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const rows = text.split('\n').map(line => {
          if (line.includes('\t')) return line.split('\t');
          if (line.includes(';')) return line.split(';');
          return line.split(',');
        });
        processSpreadsheetRows(rows);
      } catch (err) {
        playBeepSound('error');
        setFeedback({
          type: 'error',
          message: 'Error al interpretar el archivo de texto. Intenta exportarlo en formato CSV nativo.'
        });
        setTimeout(() => setFeedback(null), 4000);
      }
    };
    textReader.readAsText(file);
  };

  const processSpreadsheetRows = (rows: any[][]) => {
    if (!rows || rows.length === 0) {
      playBeepSound('error');
      setFeedback({ type: 'error', message: 'El archivo está vacío o no contiene filas con datos.' });
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    // Attempt to locate first non-empty row containing column headings
    const headerRowIdx = rows.findIndex(row => Array.isArray(row) && row.some(cell => cell && String(cell).trim() !== ''));
    if (headerRowIdx === -1) {
      playBeepSound('error');
      setFeedback({ type: 'error', message: 'Estructura ilegible. No se encontraron títulos en la planilla.' });
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    const headerRow = rows[headerRowIdx];
    
    let idColIdx = -1;
    let nameColIdx = -1;
    let qrColIdx = -1;
    let gradeColIdx = -1;
    let shiftColIdx = -1;

    headerRow.forEach((cell, idx) => {
      if (!cell) return;
      const str = String(cell).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      // Look for columns: CEDULA, IDENTIFICACION, ID
      if (str.includes('cedula') || str.includes('identificacion') || str.includes('id') || str.includes('dni')) {
        idColIdx = idx;
      }
      // Look for columns containing NOMBRES, APELLIDOS, ESTUDIANTE, ALUMNO
      else if (str.includes('nombre') || str.includes('apellido') || str.includes('estudiante') || str.includes('alumno')) {
        nameColIdx = idx;
      }
      // Look for columns containing QR, CODIGO, LECTOR
      else if (str.includes('qr') || str.includes('codigo') || str.includes('lector') || str.includes('codificado')) {
        qrColIdx = idx;
      }
      // Optional columns
      else if (str.includes('curso') || str.includes('grado') || str.includes('nivel') || str.includes('grade')) {
        gradeColIdx = idx;
      }
      else if (str.includes('jornada') || str.includes('turno') || str.includes('shift')) {
        shiftColIdx = idx;
      }
    });

    // Clever fallback indexes if not found explicitly
    if (idColIdx === -1) idColIdx = 0;
    if (nameColIdx === -1) nameColIdx = rows[headerRowIdx].length > 1 ? 1 : 0;
    if (qrColIdx === -1) qrColIdx = rows[headerRowIdx].length > 2 ? 2 : idColIdx;

    const imported: Student[] = [];

    rows.forEach((row, idx) => {
      if (idx <= headerRowIdx) return; // Skip headers
      if (!Array.isArray(row) || row.length === 0) return;

      const rawId = row[idColIdx];
      const rawName = row[nameColIdx];
      const rawQr = qrColIdx !== -1 ? row[qrColIdx] : rawId;
      const rawGrade = gradeColIdx !== -1 ? row[gradeColIdx] : '10mo EGB';
      const rawShift = shiftColIdx !== -1 ? row[shiftColIdx] : 'Matutina';

      const id = String(rawId || '').trim();
      const name = String(rawName || '').trim();
      const qrValue = String(rawQr || id || '').trim();
      const grade = String(rawGrade || '10mo EGB').trim();

      let shift: 'Matutina' | 'Vespertina' | 'Nocturna' = 'Matutina';
      const shiftStr = String(rawShift).toLowerCase();
      if (shiftStr.includes('ve') || shiftStr.includes('tarde')) shift = 'Vespertina';
      else if (shiftStr.includes('no') || shiftStr.includes('noche')) shift = 'Nocturna';

      // Ensure we have a valid key (id) and a name to import the student
      if (id && id.length >= 3 && name && name.length >= 2) {
        imported.push({
          id: id,
          name: name,
          grade: grade,
          shift: shift,
          phone: '',
          status: 'Activo',
          createdAt: new Date().toISOString()
        });
      }
    });

    if (imported.length === 0) {
      playBeepSound('error');
      setFeedback({
        type: 'error',
        message: 'No se encontraron alumnos con Cédula y Nombres válidos en la planilla.'
      });
      setTimeout(() => setFeedback(null), 4000);
      return;
    }

    setParsedStudents(imported);
    setShowImportModal(true);
    playBeepSound('success');
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim() === '') return;
    handleCapturedCode(manualCode.trim());
    setManualCode('');
  };

  return (
    <div className="bg-white rounded-3xl border border-blue-50 shadow-xl overflow-hidden flex flex-col md:flex-row max-w-4xl mx-auto">
      {/* 1. Camera View / Upload Section */}
      <div className="flex-1 bg-slate-950 p-6 flex flex-col items-center justify-center relative min-h-[350px] overflow-hidden">
        
        {/* Decorative Grid Theme */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:24px_24px] opacity-20 pointer-events-none" />

        {/* --- INACTIVE CAMERA DASHBOARD --- */}
        {!isCameraActive ? (
          <div className="z-10 text-center text-slate-300 max-w-lg px-6 py-8 flex flex-col items-center">
            {/* Super stylized giant glowing pulsing QR reader container */}
            <div className="relative w-24 h-24 mb-6 flex items-center justify-center">
              {/* Outer pulsing ring 1 */}
              <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-500 via-indigo-500 to-amber-400 opacity-20 animate-ping" />
              {/* Pulsing ring 2 */}
              <div className="absolute -inset-2 rounded-2xl border-2 border-cyan-500/30 animate-pulse" />
              
              {/* Central high contrast card with QR code */}
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-indigo-700 flex items-center justify-center shadow-xl shadow-cyan-950/40 border border-cyan-400/30">
                <QrCode className="w-9 h-9 text-white animate-pulse" />
                <Scan className="w-12 h-12 text-cyan-300 absolute opacity-80" />
              </div>
            </div>
            <h3 className="text-xl font-extrabold text-white mb-1.5 tracking-tight font-sans">
              Asistencia UE Luz del Pacífico
            </h3>
            <p className="text-slate-400 text-xs mb-4 max-w-sm leading-relaxed font-mono">
              Para iniciar el lector y activar la cámara, presiona los botones de <span className="text-cyan-455 font-bold">Entrada</span> o <span className="text-amber-455 font-bold">Salida</span> a la derecha.
            </p>
          </div>
        ) : (
          <>
            {/* Live Video Frame */}
            {cameraPermission === 'granted' && (
              <div className={`relative w-full max-w-[260px] aspect-square rounded-2xl overflow-hidden border-2 bg-black flex items-center justify-center transition-all duration-300 ${
                scanMode === 'Entrada'
                  ? 'border-cyan-500 shadow-[0_0_15px_rgba(6,182,212,0.2)]'
                  : 'border-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.2)]'
              }`}>
                <video
                  ref={videoRef}
                  className="absolute inset-0 w-full h-full object-cover rounded-xl"
                  muted
                  playsInline
                />

                {/* Turn Off Camera Button */}
                <button
                  type="button"
                  onClick={() => {
                    setIsCameraActive(false);
                    setIsScanning(false);
                  }}
                  className="absolute top-2 right-2 z-20 bg-rose-950/85 hover:bg-rose-900 border border-rose-500/40 hover:border-rose-400 text-rose-100 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider text-[8px] flex items-center gap-1 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <CameraOff className="w-2.5 h-2.5" />
                  <span>Apagar</span>
                </button>
                
                {/* Holographic Glowing Scanner Scope */}
                {isScanning && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                    <div className={`w-36 h-36 border-2 rounded-2xl relative flex items-center justify-center transition-all duration-300 ${
                      scanMode === 'Entrada'
                        ? 'border-cyan-400/50 shadow-[0_0_15px_rgba(34,211,238,0.15)]'
                        : 'border-amber-400/50 shadow-[0_0_15px_rgba(251,191,36,0.15)]'
                    }`}>
                      {/* Corner Targets */}
                      <div className={`absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 rounded-tl mt-[-2px] ml-[-2px] ${scanMode === 'Entrada' ? 'border-cyan-400' : 'border-amber-400'}`} />
                      <div className={`absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 rounded-tr mt-[-2px] mr-[-2px] ${scanMode === 'Entrada' ? 'border-cyan-400' : 'border-amber-400'}`} />
                      <div className={`absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 rounded-bl mb-[-2px] ml-[-2px] ${scanMode === 'Entrada' ? 'border-cyan-400' : 'border-amber-400'}`} />
                      <div className={`absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 rounded-br mb-[-2px] mr-[-2px] ${scanMode === 'Entrada' ? 'border-cyan-400' : 'border-amber-400'}`} />
                      
                      {/* Laser Scanning Sweep Line */}
                      <motion.div 
                        className={`absolute left-0 w-full h-[3px] bg-gradient-to-r from-transparent to-transparent shadow-[0_0_12px_rgba(34,211,238,0.8)] ${
                          scanMode === 'Entrada' ? 'via-cyan-400' : 'via-amber-400'
                        }`}
                        animate={{
                          top: ['10%', '90%', '10%']
                        }}
                        transition={{
                          duration: 2.2,
                          repeat: Infinity,
                          ease: "easeInOut"
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Not granted or not supported fallbacks */}
            {cameraPermission !== 'granted' && (
              <div className="z-10 text-center text-slate-300 max-w-sm px-4">
                <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto mb-4 text-cyan-400">
                  <Camera className="w-8 h-8" />
                </div>
                
                {cameraPermission === 'prompt' && (
                  <>
                    <h3 className="text-lg font-semibold text-white mb-2">Acceso a la Cámara</h3>
                    <p className="text-slate-400 text-sm mb-5 leading-relaxed">
                      Para registrar la asistencia con QR de manera rápida, concede permiso para usar la cámara del dispositivo.
                    </p>
                    <button
                      type="button"
                      onClick={() => requestPermissionAndStart()}
                      className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-xl font-medium tracking-wide shadow-lg shadow-cyan-950/40 hover:from-blue-500 hover:to-cyan-400 transition-all duration-300 transform active:scale-95 text-sm cursor-pointer"
                    >
                      Activar Cámara Escáner
                    </button>
                  </>
                )}

                {cameraPermission === 'denied' && (
                  <>
                    <h3 className="text-lg font-semibold text-rose-400 mb-2 flex items-center justify-center gap-2">
                      <ShieldAlert className="w-5 h-5" /> Cámara Bloqueada
                    </h3>
                    <p className="text-slate-400 text-sm mb-4 leading-relaxed">
                      Has denegado el acceso a la cámara. Por favor, habilítalo en la barra de direcciones de tu navegador o utiliza la opción de subir imagen de galería abajo.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCameraActive(false)}
                      className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                    >
                      Volver a Selección
                    </button>
                  </>
                )}

                {cameraPermission === 'notsupported' && (
                  <>
                    <h3 className="text-lg font-semibold text-slate-300 mb-2">Cámara No Soportada</h3>
                    <p className="text-slate-400 text-sm mb-4 leading-relaxed">
                      Tu navegador o dispositivo actual no soporta el acceso directo de video. Utiliza el módulo de galería o búsqueda rápida de cédula.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCameraActive(false)}
                      className="px-4 py-2 bg-slate-900 border border-slate-800 text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
                    >
                      Volver a Selección
                    </button>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* Hidden decoding canvas */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Feedback Messages Indicator */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className={`absolute top-4 left-4 right-4 z-20 rounded-xl p-3 shadow-2xl backdrop-blur-md flex items-start gap-3 border ${
                feedback.type === 'success' 
                  ? 'bg-emerald-950/90 border-emerald-500/30 text-emerald-200'
                  : 'bg-rose-950/90 border-rose-500/30 text-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {feedback.type === 'success' ? 'Verificación de Asistencia' : 'Escáner Advertencia'}
                </p>
                <p className="text-xs sm:text-sm font-medium mt-0.5 leading-snug">{feedback.message}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Camera Selector & Audio Switch bar */}
        {cameras.length > 1 && cameraPermission === 'granted' && isCameraActive && (
          <div className="absolute bottom-4 left-4 right-4 z-10 flex justify-between gap-2 bg-slate-900/80 backdrop-blur border border-slate-850 p-2 rounded-xl text-xs text-slate-400">
            <div className="flex items-center gap-1.5 overflow-hidden">
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400 shrink-0 animate-spin-slow" />
              <select
                value={activeCameraId}
                onChange={(e) => setActiveCameraId(e.target.value)}
                className="bg-transparent border-none text-white focus:ring-0 text-xs py-0 pl-1 pr-6 cursor-pointer max-w-[140px] md:max-w-[200px]"
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.deviceId} value={cam.deviceId} className="bg-slate-900 text-white">
                    {cam.label || `Cámara ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="flex items-center gap-1 text-slate-300 hover:text-white transition px-2"
              title={soundEnabled ? "Desactivar Chime" : "Activar Chime"}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5 text-rose-400" />}
            </button>
          </div>
        )}
      </div>

      {/* 2. Upload and Quick Manual Register Panel */}
      <div className="w-full md:w-[360px] p-6 flex flex-col justify-between border-t md:border-t-0 md:border-l border-blue-50 bg-slate-50/50">
        <div>
          <div className="border-b border-blue-100 pb-4 mb-4">
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Módulo Escáner</span>
            <h2 className="text-lg font-bold text-slate-900 mt-2">Registrar Asistencia</h2>
            <p className="text-xs text-slate-500 mt-1 leading-snug">
              Activa el escáner haciendo clic en los botones de "Entrada" o "Salida" abajo para abrir la cámara:
            </p>

            {/* Interactive Mode Switches inside Sidebar with requested Icons - Enlarged Tappable Tiles */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <button
                type="button"
                onClick={() => {
                  setScanMode('Entrada');
                  playBeepSound('success');
                  if (!isCameraActive) {
                    requestPermissionAndStart('Entrada');
                  }
                }}
                className={`flex flex-col items-center justify-center gap-3 py-6 px-4 rounded-2xl border-2 transition-all duration-300 transform active:scale-95 shadow-md cursor-pointer ${
                  scanMode === 'Entrada' && isCameraActive
                    ? 'bg-gradient-to-br from-cyan-500 to-cyan-600 border-cyan-400 text-white shadow-[0_6px_20px_rgba(6,182,212,0.3)]'
                    : 'bg-white border-slate-200 hover:border-cyan-300 text-slate-600 hover:text-cyan-600'
                }`}
              >
                <UserCheck className={`w-8 h-8 transition-transform duration-300 ${scanMode === 'Entrada' && isCameraActive ? 'scale-115 text-white' : 'text-cyan-500'}`} />
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider">Entrada</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setScanMode('Salida');
                  playBeepSound('success');
                  if (!isCameraActive) {
                    requestPermissionAndStart('Salida');
                  }
                }}
                className={`flex flex-col items-center justify-center gap-3 py-6 px-4 rounded-2xl border-2 transition-all duration-300 transform active:scale-95 shadow-md cursor-pointer ${
                  scanMode === 'Salida' && isCameraActive
                    ? 'bg-gradient-to-br from-amber-500 to-amber-600 border-amber-400 text-white shadow-[0_6px_20px_rgba(245,158,11,0.3)]'
                    : 'bg-white border-slate-200 hover:border-amber-300 text-slate-600 hover:text-amber-600'
                }`}
              >
                <UserMinus className={`w-8 h-8 transition-transform duration-300 ${scanMode === 'Salida' && isCameraActive ? 'scale-115 text-white' : 'text-amber-500'}`} />
                <span className="text-xs sm:text-sm font-black uppercase tracking-wider">Salida</span>
              </button>
            </div>
          </div>

          {/* Option B: Manual Identification entry & Spreadsheet Uploader */}
          <div className="mb-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-md">
            <label className="text-[10.5px] font-black flex items-center gap-1.5 mb-2.5 uppercase tracking-wider text-slate-600 font-sans">
              <IdCard className="w-4 h-4 text-cyan-600 shrink-0" />
              <span>Identificación Alumno ({scanMode})</span>
            </label>
            
            {/* Input field with embedded icon */}
            <form onSubmit={handleManualSubmit} className="mb-3">
              <div className="relative">
                <input
                  id="manualId"
                  type="text"
                  placeholder="Ej. Cédula"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.replace(/[^0-9A-Za-z-]/g, ''))}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 font-mono font-bold transition"
                  maxLength={20}
                />
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Scan className="w-3.5 h-3.5" />
                </div>
              </div>
            </form>

            {/* Action Buttons: Registrar Manual action */}
            <div className="mb-4">
              <button
                type="submit"
                onClick={(e) => {
                  if (manualCode.trim() !== '') {
                    handleCapturedCode(manualCode.trim());
                    setManualCode('');
                  }
                }}
                disabled={isLoading || !manualCode.trim()}
                className="w-full py-2 bg-slate-900 hover:bg-slate-850 disabled:bg-slate-50 disabled:border-slate-100 disabled:text-slate-400 text-white font-bold text-xs rounded-xl tracking-wide transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5 shadow-sm border border-transparent"
              >
                <UserCheck className="w-4 h-4 shrink-0 text-cyan-400" />
                <span>Registrar Entrada / Salida</span>
              </button>
            </div>

            {/* Segment separator for Bulk Base uploader */}
            <div className="relative flex py-2 items-center mb-3">
              <div className="flex-grow border-t border-slate-150"></div>
              <span className="flex-shrink mx-3 text-[9px] text-slate-400 uppercase tracking-widest font-mono font-bold">Carga de Estudiantes</span>
              <div className="flex-grow border-t border-slate-150"></div>
            </div>

            {/* Lateral Buttons layout: Subir Excel (Left) and Subir CSV/CVR (Right) */}
            <div className="grid grid-cols-2 gap-2">
              <label
                id="subir-excel-btn"
                className="py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] rounded-xl tracking-wide transition active:scale-[0.97] cursor-pointer flex flex-col items-center justify-center gap-1 shadow-sm text-center select-none border border-emerald-500"
                title="Subir archivo Excel (.xlsx, .xls)"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-100" />
                <span>Subir Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleSpreadsheetUpload}
                  className="hidden"
                />
              </label>

              <label
                id="subir-cvr-btn"
                className="py-2.5 bg-indigo-600 hover:bg-indigo-550 text-white font-bold text-[11px] rounded-xl tracking-wide transition active:scale-[0.97] cursor-pointer flex flex-col items-center justify-center gap-1 shadow-sm text-center select-none border border-indigo-500"
                title="Subir archivo CSV / CVR (.csv, .cvr, .tsv)"
              >
                <FileText className="w-4 h-4 shrink-0 text-indigo-100" />
                <span>Subir CSV / CVR</span>
                <input
                  type="file"
                  accept=".csv,.cvr,.tsv,.txt"
                  onChange={handleSpreadsheetUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Informative Instructions / Installation Tips */}
        <div className="mt-4 border-t border-slate-100 pt-3 text-[10px] text-slate-500 leading-normal flex flex-col gap-1.5 bg-slate-50 p-3 rounded-xl border border-slate-200/60">
          <p className="font-bold text-slate-700 flex items-center gap-1 uppercase tracking-wider text-[9px]">
            <span>💡</span> Guía de Carga y Registro:
          </p>
          <ul className="list-disc list-inside space-y-1 text-[9.5px] text-slate-650">
            <li>Suba planillas <span className="font-semibold text-emerald-700">Excel</span> o archivos <span className="font-semibold text-indigo-700">CSV / CVR</span> con la nómina de estudiantes.</li>
            <li>Asegúrese de incluir las columnas con encabezado <span className="font-medium text-slate-800 bg-slate-100 px-1 rounded font-mono">Cédula</span> y <span className="font-medium text-slate-800 bg-slate-100 px-1 rounded font-mono">Nombres</span>.</li>
            <li>Para asistencia individual rápida, digite la cédula y presione <span className="font-bold text-slate-700 font-sans">Registrar</span>.</li>
          </ul>
        </div>
      </div>

      {/* 3. Bulk Import Confirmation Modal overlay inside AnimatePresence */}
      <AnimatePresence>
        {showImportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-100 flex flex-col"
            >
              {/* Header */}
              <div className="bg-gradient-to-r from-emerald-600 to-teal-700 p-5 text-white text-center">
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-2">
                  <FileSpreadsheet className="w-6 h-6 text-emerald-100" />
                </div>
                <h3 className="text-base font-black uppercase tracking-wide">Importación de Google Sheets</h3>
                <p className="text-emerald-100 text-[10px] mt-0.5 truncate">Archivo: {importFileName}</p>
              </div>

              {/* Body */}
              <div className="p-5 overflow-y-auto max-h-[300px]">
                <p className="text-xs text-slate-600 font-sans leading-relaxed mb-3">
                  Se ha interpretado el archivo con éxito. Detectamos <strong>{parsedStudents.length}</strong> alumnos con Cédula, Nombres y Apellidos listos para registrarse.
                </p>

                {/* Table Preview */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 text-[11px] mb-3">
                  <div className="bg-slate-100 p-2 font-bold text-slate-700 grid grid-cols-3 border-b border-slate-200 text-[9px] uppercase tracking-wider">
                    <span>Cédula</span>
                    <span>Nombres y Apellidos</span>
                    <span>Jornada / Curso</span>
                  </div>
                  <div className="divide-y divide-slate-200">
                    {parsedStudents.slice(0, 5).map((st, idx) => (
                      <div key={idx} className="p-2 grid grid-cols-3 text-slate-600 truncate">
                        <span className="font-mono">{st.id}</span>
                        <span className="font-semibold">{st.name}</span>
                        <span>{st.shift} / {st.grade}</span>
                      </div>
                    ))}
                  </div>
                  {parsedStudents.length > 5 && (
                    <div className="bg-slate-100/50 p-1.5 text-center text-[9px] text-slate-500 font-mono italic">
                      ... y {parsedStudents.length - 5} alumnos más en el archivo.
                    </div>
                  )}
                </div>

                <div className="bg-blue-50/50 p-3 rounded-xl border border-blue-100 text-[10px] text-slate-600 leading-normal flex flex-col gap-1">
                  <p className="font-bold text-slate-700 flex items-center gap-1 uppercase tracking-wide text-[9px]">
                    <span>⚡</span> Elige Acción de Importación:
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 text-[9.5px]">
                    <li><strong>Solo Importar Alumnado</strong>: Agrega la lista de estudiantes al sistema (Fichero de base de datos) sin registrar asistencia.</li>
                    <li><strong>Importar + Registrar Asistencia</strong>: Crea los perfiles de alumnos faltantes y firma automáticamente su asistencia (Entrada/Salida) de hoy.</li>
                  </ul>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-3.5 py-2 border border-slate-350 hover:bg-slate-100 text-slate-600 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkLoad(parsedStudents);
                    setShowImportModal(false);
                  }}
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-850 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Solo Importar Estudiantes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkLoad(parsedStudents, 'Entrada');
                    setShowImportModal(false);
                  }}
                  className="px-3.5 py-2 bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Importar + Entrada
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkLoad(parsedStudents, 'Salida');
                    setShowImportModal(false);
                  }}
                  className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Importar + Salida
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
