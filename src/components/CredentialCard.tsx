/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from 'react';
import { Student } from '../types';
import QRCode from 'qrcode';
import { Download, Printer, GraduationCap, Lightbulb, BookOpen, Globe, Cloud, Check, Loader2, AlertTriangle, ExternalLink } from 'lucide-react';
import { motion } from 'motion/react';
import { registerStudentCredentialToSheetsAndDrive, getCachedToken } from '../lib/sheetsService';

interface CredentialCardProps {
  student: Student;
  onClose?: () => void;
}

export default function CredentialCard({ student, onClose }: CredentialCardProps) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const [activeSide, setActiveSide] = useState<'front' | 'back'>('front');
  const badgeFrontRef = useRef<HTMLDivElement | null>(null);
  const badgeBackRef = useRef<HTMLDivElement | null>(null);

  const [isRegistering, setIsRegistering] = useState(false);
  const [registerStatus, setRegisterStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [registerMessage, setRegisterMessage] = useState('');
  const [driveLink, setDriveLink] = useState('');

  const handleRegisterToCloud = async (force: boolean = false) => {
    const token = getCachedToken();
    if (!token) {
      if (force) {
        setRegisterStatus('error');
        setRegisterMessage('⚠️ Por favor conecte Google Sheets y Drive desde la barra superior.');
      } else {
        setRegisterStatus('idle');
      }
      return;
    }

    setIsRegistering(true);
    setRegisterStatus('idle');
    setRegisterMessage('');

    try {
      const res = await registerStudentCredentialToSheetsAndDrive(token, student, qrUrl);
      if (res.success) {
        setRegisterStatus('success');
        setDriveLink(res.driveUrl || '');
        setRegisterMessage('¡Se registró correctamente el estudiante!');
      } else {
        setRegisterStatus('error');
        setRegisterMessage(res.error || 'Ocurrió un error al registrar el estudiante.');
      }
    } catch (e: any) {
      setRegisterStatus('error');
      setRegisterMessage(e.message || 'Error de red al establecer conexión.');
    } finally {
      setIsRegistering(false);
    }
  };

  // Auto trigger registration to Cloud (Drive & Sheets) once QR code is computed and a token is cached
  useEffect(() => {
    if (qrUrl) {
      const token = getCachedToken();
      if (token) {
        handleRegisterToCloud(false);
      }
    }
  }, [qrUrl]);

  useEffect(() => {
    // Generate QR using 'qrcode' library
    QRCode.toDataURL(
      student.id,
      {
        margin: 1.5,
        width: 250,
        color: {
          dark: '#01011a', // Rich dark color
          light: '#ffffff'
        }
      },
      (err, url) => {
        if (err) {
          console.error(err);
          return;
        }
        setQrUrl(url);
      }
    );
  }, [student]);

  const handlePrint = (side: 'front' | 'back' = 'front') => {
    const targetRef = side === 'front' ? badgeFrontRef : badgeBackRef;
    const printContent = targetRef.current?.innerHTML;
    if (!printContent) return;

    // Create a fine-tuned print window
    const win = window.open('', '_blank');
    if (!win) {
      alert('Por favor, active las ventanas emergentes (popups) para poder imprimir la credencial.');
      return;
    }

    win.document.write(`
      <html>
        <head>
          <title>Carnet_${side === 'front' ? 'Frente' : 'Reverso'}_${student.name.replace(/\s+/g, '_')}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <script>
            tailwind.config = {
              theme: {
                extend: {
                  colors: {
                    schoolBlue: '#0c2540',
                    schoolGold: '#e5b20d',
                  }
                }
              }
            }
          </script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;900&display=swap');
            body { 
              font-family: 'Inter', sans-serif; 
              display: flex; 
              justify-content: center; 
              align-items: center; 
              min-height: 100vh;
              margin: 0;
              background-color: #f8fafc;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .card-wrapper {
              background: #ffffff;
              padding: 0;
              border-radius: 24px;
            }
            @media print {
              body { background-color: white; }
              .card-wrapper { box-shadow: none; border: none; padding: 0; margin: 0; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="card-wrapper">
            ${printContent}
          </div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                setTimeout(function() { window.close(); }, 500);
              }, 1000); // 1s buffer for Tailwind parser
            }
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handlePrintSheet = (side: 'front' | 'back' = 'front') => {
    const targetRef = side === 'front' ? badgeFrontRef : badgeBackRef;
    const printContent = targetRef.current?.innerHTML;
    if (!printContent) return;

    // Create a fine-tuned print window
    const win = window.open('', '_blank');
    if (!win) {
      alert('Por favor, active las ventanas emergentes (popups) para poder imprimir la planilla.');
      return;
    }

    win.document.write(`
      <html>
        <head>
          <title>Planilla_8_${side === 'front' ? 'Frente' : 'Reverso'}_${student.name.replace(/\s+/g, '_')}</title>
          <script src="https://cdn.tailwindcss.com"></script>
          <script>
            tailwind.config = {
              theme: {
                extend: {
                  colors: {
                    schoolBlue: '#0c2540',
                    schoolGold: '#e5b20d',
                  }
                }
              }
            }
          </script>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;900&display=swap');
            @page {
              size: A4 portrait;
              margin: 0;
            }
            body { 
              font-family: 'Inter', sans-serif; 
              margin: 0;
              padding: 0;
              background-color: #ffffff;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .a4-page {
              width: 210mm;
              height: 297mm;
              padding: 10mm 15mm;
              box-sizing: border-box;
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              grid-template-rows: repeat(4, 1fr);
              gap: 4mm 8mm;
              justify-content: center;
              align-content: center;
            }
            .card-container {
              width: 172px; /* 325px * 0.53 */
              height: 270px; /* 510px * 0.53 */
              border: 1px dotted #cbd5e1;
              border-radius: 12px;
              overflow: hidden;
              position: relative;
              background: #ffffff;
              box-sizing: border-box;
            }
            .card-scaled {
              transform: scale(0.53);
              transform-origin: top left;
              width: 325px;
              height: 510px;
              position: absolute;
              top: 0;
              left: 0;
            }
            @media print {
              body { background-color: white; }
              .card-container { border: 1px dotted #94a3b8 !important; }
            }
          </style>
        </head>
        <body>
          <div class="a4-page">
            \${Array(8).fill(\`
              <div class="card-container">
                <div class="card-scaled">
                  \${printContent}
                </div>
              </div>
            \`).join('')}
          </div>
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                setTimeout(function() { window.close(); }, 500);
              }, 1000);
            }
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  const handleDownload = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    link.download = `QR_${student.id}_${student.name.split(' ')[0]}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-slate-900/40 backdrop-blur-md fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-3xl p-6 shadow-2xl max-w-md w-full border border-blue-50 relative my-8"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 transition cursor-pointer"
        >
          ✕
        </button>

        <div className="text-center mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-250 uppercase tracking-wider">
            Credencial Digital
          </span>
          <h3 className="text-md font-extrabold text-slate-800 mt-1">Gafete de Estudiante</h3>
        </div>

        {/* Premium student details informational panel */}
        <div className="bg-slate-50 border border-slate-150 rounded-2xl p-3 text-xs text-slate-650 grid grid-cols-2 gap-x-4 gap-y-1.5 my-3 pointer-events-none">
          <div>
            <span className="text-slate-400 font-medium block text-[9px] uppercase">Curso:</span>
            <span className="font-bold text-slate-800">{student.grade}</span>
          </div>
          <div>
            <span className="text-slate-400 font-medium block text-[9px] uppercase">Jornada Escolar:</span>
            <span className="font-bold text-slate-800">{student.shift}</span>
          </div>
          <div>
            <span className="text-slate-400 font-medium block text-[9px] uppercase">Cédula Identidad:</span>
            <span className="font-mono font-bold text-slate-800">{student.id}</span>
          </div>
          <div>
            <span className="text-slate-400 font-medium block text-[9px] uppercase">Estado Actual:</span>
            <span className={`font-bold inline-flex items-center gap-1 ${student.status === 'Activo' ? 'text-emerald-600' : 'text-rose-600'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${student.status === 'Activo' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              {student.status}
            </span>
          </div>
        </div>

        {/* Tabs switcher for Front / Back */}
        <div className="flex bg-slate-100 p-1 rounded-xl mb-4">
          <button
            onClick={() => setActiveSide('front')}
            className={`flex-1 py-1.5 font-bold text-[11px] rounded-lg transition-all cursor-pointer ${
              activeSide === 'front'
                ? 'bg-white text-[#0c2540] shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Frente (Carnet Estudiante)
          </button>
          <button
            onClick={() => setActiveSide('back')}
            className={`flex-1 py-1.5 font-bold text-[11px] rounded-lg transition-all cursor-pointer ${
              activeSide === 'back'
                ? 'bg-white text-[#0c2540] shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Atrás (Info Estudiante)
          </button>
        </div>

        {/* --- PRINTABLE CARNET GAFETE BLOCK --- */}
        <div className="my-5 flex justify-center">
          
          {/* Card Front Side */}
          <div ref={badgeFrontRef} style={{ display: activeSide === 'front' ? 'block' : 'none' }}>
            <div className="w-[325px] h-[510px] bg-white rounded-3xl shadow-xl border border-slate-200 relative overflow-hidden flex flex-col justify-between select-none">
              
              {/* Top decorative header inspired by school illustration */}
              <div className="relative bg-gradient-to-b from-[#bce0f5] via-[#e6f4fc] to-white h-[185px] overflow-hidden flex flex-col items-center justify-center pt-3 pb-1 border-b border-slate-100 shrink-0">
                
                {/* Floating Hand-Drawn / Chalk Doodles of School Themes */}
                <div className="absolute left-6 top-5 text-[#0c2540]/6 select-none pointer-events-none transform -rotate-12">
                  <GraduationCap className="w-10 h-10" strokeWidth={1.2} />
                </div>
                <div className="absolute right-6 top-5 text-[#0c2540]/6 select-none pointer-events-none transform rotate-12">
                  <Lightbulb className="w-10 h-10" strokeWidth={1.2} />
                </div>
                <div className="absolute left-28 top-3 text-[#0c2540]/5 select-none pointer-events-none">
                  <Globe className="w-8 h-8" strokeWidth={1.2} />
                </div>

                {/* BOOK PILE & PENCIL CUP ILLUSTRATION (LEFT SIDE) */}
                <svg className="absolute left-1.5 bottom-0 z-10 w-24 h-16 pointer-events-none select-none" viewBox="0 0 100 66" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Green Book */}
                  <rect x="5" y="44" width="52" height="12" rx="1.5" fill="#15803d" />
                  <rect x="50" y="45" width="6" height="10" fill="#f8fafc" />
                  
                  {/* Orange Book */}
                  <rect x="7" y="34" width="48" height="11" rx="1.5" fill="#ea580c" />
                  <rect x="48" y="35" width="6" height="9" fill="#f8fafc" />
                  
                  {/* Blue Book */}
                  <rect x="4" y="24" width="52" height="11" rx="1.5" fill="#1d4ed8" />
                  <rect x="49" y="25" width="6" height="9" fill="#f8fafc" />

                  {/* Pencil Holder Tumbler */}
                  <rect x="64" y="26" width="24" height="30" rx="3" fill="#0284c7" />
                  <line x1="70" y1="30" x2="70" y2="52" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
                  <line x1="76" y1="30" x2="76" y2="52" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
                  <line x1="82" y1="30" x2="82" y2="52" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
                  
                  {/* Pencil 1 (Yellow, left slant) */}
                  <g transform="translate(68, 6) rotate(-15)">
                    <rect x="0" y="4" width="4.5" height="18" fill="#facc15" />
                    <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                    <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                  </g>
                  
                  {/* Pencil 2 (Orange, straight) */}
                  <g transform="translate(74, 5) rotate(2)">
                    <rect x="0" y="4" width="4.5" height="18" fill="#f97316" />
                    <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                    <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                  </g>

                  {/* Pencil 3 (Teal, right slant) */}
                  <g transform="translate(80, 8) rotate(15)">
                    <rect x="0" y="4" width="4.5" height="18" fill="#0d9488" />
                    <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                    <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                  </g>
                </svg>

                {/* OPEN BOOK ILLUSTRATION (RIGHT SIDE) */}
                <svg className="absolute right-2.5 bottom-0 z-10 w-24 h-16 pointer-events-none select-none" viewBox="0 0 100 66" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Book Cover */}
                  <path d="M10 50 C30 46, 50 49, 50 49 C50 49, 70 46, 90 50 L90 22 C70 18, 50 21, 50 21 C50 21, 30 18, 10 22 Z" fill="#b45309" />
                  
                  {/* Book Pages Thickness */}
                  <path d="M12 48 C30 44, 49 47, 49 47 M49 47 C49 47, 69 44, 88 48 L88 20 C69 16, 49 19, 49 19 M49 19 C49 19, 30 16, 12 20 Z" fill="#e2e8f0" />
                  <path d="M14 46 C30 42, 48 45, 48 45 L48 17 C30 14, 14 18, 14 18 Z" fill="#ffffff" />
                  <path d="M86 46 C70 42, 52 45, 52 45 L52 17 C70 14, 86 18, 86 18 Z" fill="#ffffff" />
                  
                  {/* Book Spine Fold */}
                  <line x1="50" y1="18" x2="50" y2="48" stroke="#78350f" strokeWidth="1.5" />
                  
                  {/* Text Lines */}
                  <path d="M18 24 H38 M18 28 H34 M18 32 H38 M18 36 H30" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M58 24 H78 M58 28 H74 M58 32 H78 M58 36 H70" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" />
                </svg>

                {/* High-Fidelity SVG Brand Shield Logo */}
                <svg className="w-24 h-24 drop-shadow-md relative z-20" viewBox="0 0 200 240" fill="none" xmlns="http://www.w3.org/2000/svg">
                  {/* Shield Body */}
                  <path d="M20 20 C20 20, 100 0, 100 0 C100 0, 180 20, 180 20 C180 120, 160 180, 100 220 C40 180, 20 120, 20 20 Z" fill="#0A2540" stroke="#FFBF00" strokeWidth="6" strokeLinejoin="round"/>
                  
                  {/* Sun Rays inside the shield */}
                  <g stroke="#FFC72C" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="100" y1="130" x2="100" y2="85" />
                    <line x1="100" y1="130" x2="80" y2="90" />
                    <line x1="100" y1="130" x2="120" y2="90" />
                    <line x1="100" y1="130" x2="62" y2="100" />
                    <line x1="100" y1="130" x2="138" y2="100" />
                    <line x1="100" y1="130" x2="50" y2="115" />
                    <line x1="100" y1="130" x2="150" y2="115" />
                    <line x1="100" y1="130" x2="45" y2="135" />
                    <line x1="100" y1="130" x2="155" y2="135" />
                  </g>
                  
                  {/* Rising Sun */}
                  <path d="M60 135 A40 40 0 0 1 140 135 Z" fill="#FFC72C"/>
                  
                  {/* Sea Waves */}
                  <path d="M24 150 Q60 132, 100 150 T176 150 L176 195 Q140 185, 100 216 Q60 185, 24 195 Z" fill="#0A2540" />
                  <path d="M23 150 Q60 130, 100 150 T177 150" stroke="#38BDF8" strokeWidth="4.5" fill="none" strokeLinecap="round"/>
                  <path d="M23 162 Q60 142, 100 162 T177 162" stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round"/>
                  <path d="M23 174 Q60 154, 100 174 T177 174" stroke="#0284C7" strokeWidth="3" fill="none" strokeLinecap="round"/>

                  {/* Curved Banner */}
                  <path d="M22 45 C60 38, 140 38, 178 45 L178 70 C140 63, 60 63, 22 70 Z" fill="#FFC72C" stroke="#000000" strokeWidth="1.5" strokeLinejoin="round"/>
                  <text x="100" y="61" fontFamily="'Inter', sans-serif" fontWeight="900" fontSize="10.5" fill="#000" textAnchor="middle" letterSpacing="0.2">
                    LUZ DEL PACIFICO
                  </text>
                </svg>
              </div>

              {/* Main Credential Info Block */}
              <div className="flex-grow flex flex-col items-center justify-center text-center px-4 py-2 relative">
                
                {/* Custom Golden Separator line */}
                <div className="flex items-center justify-center gap-2 w-full px-12 mb-4">
                  <div className="h-[1.5px] bg-[#e5b20d] flex-grow" />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#e5b20d]" />
                  <div className="h-[1.5px] bg-[#e5b20d] flex-grow" />
                </div>

                {/* Student Name Display - Clean and bold */}
                <div className="w-full px-2 mb-6">
                  <div className="mx-auto max-w-[290px] px-4 py-3 bg-[#0c2540]/5 border border-slate-200 rounded-2xl shadow-sm flex items-center justify-center">
                    <span className="text-[13.5px] font-extrabold text-[#0c2540] uppercase tracking-widest text-center leading-normal break-words w-full">
                      {student.name}
                    </span>
                  </div>
                </div>

                {/* QR Code Container */}
                <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-md inline-block z-10">
                  {qrUrl ? (
                    <img src={qrUrl} alt="Cédula QR" className="w-[125px] h-[125px] object-contain" />
                  ) : (
                    <div className="w-[125px] h-[125px] bg-slate-100 animate-pulse rounded-xl flex items-center justify-center text-slate-400 font-mono text-[10px]">
                      Generando...
                    </div>
                  )}
                </div>
              </div>

              {/* Bottom Swoosh wave container */}
              <div className="relative h-[64px] shrink-0 overflow-hidden select-none">
                {/* Dynamic Wavy SVG matching image background pattern */}
                <svg className="absolute inset-x-0 bottom-0 w-full h-[64px] pointer-events-none select-none z-10" viewBox="0 0 325 64" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
                  {/* Gold wave (background) */}
                  <path d="M0 34 C85 20, 220 54, 325 18 L325 64 L0 64 Z" fill="#e5b20d" />
                  {/* Navy blue wave (foreground) */}
                  <path d="M0 40 C85 27, 220 58, 325 24 L325 64 L0 64 Z" fill="#0c2540" />
                </svg>

                {/* Disclaimer text */}
                <div className="absolute inset-x-0 bottom-1 z-20 text-center flex flex-col justify-end px-4 h-full pointer-events-none pb-1">
                  <p className="text-[7.2px] font-black leading-[1.3] tracking-widest text-slate-100 uppercase m-0 max-w-[290px] mx-auto text-shadow">
                    ESTA CREDENCIAL ES PROPIEDAD DE LA UNIDAD EDUCATIVA<br />
                    EN CASO DE PERDIDA COMUNICAR DE INMEDIATO<br />
                    A LAS AUTORIDADES DE LA INSTITUCION
                  </p>
                </div>
              </div>
              
            </div>
          </div>

          {/* Card Back Side */}
          <div ref={badgeBackRef} style={{ display: activeSide === 'back' ? 'block' : 'none' }}>
            <div className="w-[325px] h-[510px] bg-slate-50 rounded-3xl shadow-xl border border-slate-200 relative overflow-hidden flex flex-col justify-between select-none">
              
              {/* Background circular decorations */}
              <div className="absolute -right-16 -top-16 w-36 h-36 rounded-full bg-[#0c2540]/5 pointer-events-none" />
              <div className="absolute -left-20 -bottom-20 w-48 h-48 rounded-full bg-[#e5b20d]/5 pointer-events-none" />
              
              <div className="p-6 relative z-10 flex-grow flex flex-col justify-between">
                <div>
                  {/* Back Header */}
                  <div className="border-b-2 border-[#e5b20d] pb-2 mb-5">
                    <h4 className="text-[#0c2540] font-black text-xs tracking-widest uppercase">Información Académica</h4>
                    <p className="text-[9px] text-[#0c2540]/70 font-semibold uppercase">U.E. "Luz del Pacífico"</p>
                  </div>
                  
                  {/* Student details list */}
                  <div className="space-y-4">
                    <div>
                      <span className="text-[9.5px] text-[#0c2540]/60 font-bold block uppercase tracking-wider">Estudiante:</span>
                      <span className="text-[13px] font-black text-[#0c2540] uppercase leading-tight block">{student.name}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-[#0c2540]/60 font-bold block uppercase tracking-wider">Curso / Año:</span>
                      <span className="text-[11.5px] font-extrabold text-slate-700 uppercase leading-tight block">{student.grade}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-[#0c2540]/60 font-bold block uppercase tracking-wider">Cédula de Identidad:</span>
                      <span className="text-[11.5px] font-mono font-bold text-slate-700 block">{student.id}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-[#0c2540]/60 font-bold block uppercase tracking-wider">Jornada:</span>
                      <span className="text-[11.5px] font-extrabold text-slate-700 uppercase block">{student.shift}</span>
                    </div>
                    <div>
                      <span className="text-[9.5px] text-[#0c2540]/60 font-bold block uppercase tracking-wider">Estado de Matrícula:</span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-100 text-emerald-800 border border-emerald-250 uppercase mt-1">
                        ● {student.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Back Footer brand statement */}
                <div className="border-t border-slate-200 pt-3 text-center">
                  <p className="text-[7.5px] font-bold text-[#0c2540]/80 leading-normal uppercase">
                    Este documento es intransferible.<br />
                    En caso de pérdida, reportar de inmediato.<br />
                    Luz del Pacífico - Jaramijó, Ecuador
                  </p>
                </div>
              </div>
              
            </div>
          </div>

        </div>

        {/* Actions Button panel */}
        <div className="flex flex-col gap-2.5 mt-6 border-b border-slate-100 pb-5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleDownload}
              disabled={!qrUrl}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs tracking-wider transition disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4 text-slate-600" />
              Descargar QR
            </button>
            <button
              onClick={() => handlePrint(activeSide)}
              disabled={!qrUrl}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs tracking-wider transition disabled:opacity-50 cursor-pointer"
              title={`Abre el ${activeSide === 'front' ? 'frente' : 'reverso'} individual para impresión`}
            >
              <Printer className="w-4 h-4 text-slate-600" />
              Imprimir {activeSide === 'front' ? 'Frente' : 'Reverso'}
            </button>
          </div>
          <button
            onClick={() => handlePrintSheet(activeSide)}
            disabled={!qrUrl}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-700 to-indigo-600 hover:from-blue-600 hover:to-indigo-500 text-white rounded-xl font-black text-xs tracking-wider shadow-lg shadow-blue-100 transition disabled:opacity-50 cursor-pointer"
            title={`Genera una planilla A4 con 8 copias del ${activeSide === 'front' ? 'frente' : 'reverso'} listas para cortar`}
          >
            <Printer className="w-4 h-4 text-white hover:scale-110 transition-transform" />
            IMPRIMIR PLANILLA A4 ({activeSide === 'front' ? 'FRENTES' : 'REVERSOS'})
          </button>
        </div>

        {/* Google Workspace Registry Panel */}
        <div className="mt-4 text-left">
          <div className="bg-slate-50 border border-slate-205 rounded-2xl p-4">
            <div className="flex items-center gap-2 mb-2.5">
              <div className="p-1 px-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-extrabold text-[9px] uppercase tracking-wider border border-emerald-100">
                Google Workspace
              </div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Sincronizar Cloud</span>
            </div>

            {registerStatus === 'success' ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-[11px] font-semibold space-y-1.5">
                <div className="flex items-center gap-1.5 text-emerald-800 font-black uppercase tracking-wide">
                  <Check className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                  {registerMessage}
                </div>
                <p className="text-emerald-700/90 leading-relaxed font-bold">
                  El código QR y la información académica del estudiante se han registrado exitosamente.
                </p>
                {driveLink && (
                  <a
                    href={driveLink}
                    target="_blank"
                    referrerPolicy="no-referrer"
                    className="inline-flex items-center gap-1 mt-1 text-emerald-700 hover:text-emerald-950 underline font-black transition cursor-pointer"
                  >
                    Ver Gafete en Google Drive <ExternalLink className="w-3 h-3 text-emerald-650" />
                  </a>
                )}
              </div>
            ) : registerStatus === 'error' ? (
              <div className="space-y-3">
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-rose-800 text-[11px] font-semibold leading-relaxed flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div>{registerMessage}</div>
                </div>
                <button
                  onClick={handleRegisterToCloud}
                  disabled={isRegistering || !qrUrl}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition disabled:opacity-50 cursor-pointer"
                >
                  {isRegistering ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-slate-300" />
                      Registrando en la Nube...
                    </>
                  ) : (
                    <>
                      <Cloud className="w-4 h-4 text-sky-400" />
                      Intentar Sincronización Nuevamente
                    </>
                  )}
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                  {getCachedToken() 
                    ? "Sincronización en la nube automática activa. El gafete se enviará directamente."
                    : "💡 Sincronización automática activa en la nube: Inicie sesión en Google de la barra superior para subir automáticamente el gafete QR a Drive y Sheet."}
                </p>
                <button
                  onClick={() => handleRegisterToCloud(true)}
                  disabled={isRegistering || !qrUrl}
                  className="w-full flex items-center justify-center gap-2.5 px-4 py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-xl font-black text-xs tracking-wider shadow-md shadow-emerald-50/50 transition disabled:opacity-50 cursor-pointer"
                >
                  {isRegistering ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      SUBIENDO GAFETE QR...
                    </>
                  ) : (
                    <>
                      <Cloud className="w-4 h-4 text-emerald-100" />
                      REGISTRAR EN DRIVE & SHEET
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
