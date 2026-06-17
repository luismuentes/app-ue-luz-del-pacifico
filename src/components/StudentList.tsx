/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Student } from '../types';
import { Plus, Search, Filter, ShieldAlert, BadgeInfo, Pencil, Trash2, Eye, UserPlus, PhoneCall, Layers, CheckCircle2, RefreshCw, FileSpreadsheet, UploadCloud, AlertCircle, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';

interface StudentListProps {
  students: Student[];
  onAddStudent: (student: Omit<Student, 'createdAt'>) => void;
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (id: string) => void;
  onWipeAllStudents: () => void;
  onShowCredential: (student: Student) => void;
}

export default function StudentList({
  students,
  onAddStudent,
  onUpdateStudent,
  onDeleteStudent,
  onWipeAllStudents,
  onShowCredential
}: StudentListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('Todos');
  const [selectedShift, setSelectedShift] = useState('Todos');
  const [selectedStatus, setSelectedStatus] = useState('Todos');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);

  // Function to print 8 badges per page on A4 sheets for selected students (supports both front, back, or side-by-side both)
  const handlePrintSelectedBadges = async (side: 'front' | 'back' | 'both' = 'front') => {
    if (selectedStudentIds.length === 0) return;

    const selectedStudents = students.filter(s => selectedStudentIds.includes(s.id));
    
    // Generate all QRs asynchronously
    const studentsWithQr: { student: Student; qrUrl: string }[] = [];
    
    for (const student of selectedStudents) {
      try {
        const qrUrl = await QRCode.toDataURL(student.id, {
          margin: 1.5,
          width: 250,
          color: {
            dark: '#01011a',
            light: '#ffffff'
          }
        });
        studentsWithQr.push({ student, qrUrl });
      } catch (err) {
        console.error("Error generando QR para", student.name, err);
      }
    }

    // Now, open print window!
    const win = window.open('', '_blank');
    if (!win) {
      alert('Por favor, active las ventanas emergentes (popups) para poder imprimir la planilla de gafetes.');
      return;
    }

    // Div templates for reusing layouts:
    const getFrontCardHtml = (student: Student, qrUrl: string) => `
      <div class="card-container">
        <div class="card-scaled">
          <!-- Badges layout matching CredentialCard exactly -->
          <div class="w-[325px] h-[510px] bg-white rounded-3xl border border-slate-200 relative overflow-hidden flex flex-col justify-between select-none">
            <!-- Header -->
            <div class="relative bg-gradient-to-b from-[#bce0f5] via-[#e6f4fc] to-white h-[185px] overflow-hidden flex flex-col items-center justify-center pt-3 pb-1 border-b border-slate-100 shrink-0">
              <div class="absolute left-6 top-5 text-[#0c2540]/6 select-none pointer-events-none transform -rotate-12">
                <svg class="w-10 h-10" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" /></svg>
              </div>
              <div class="absolute right-6 top-5 text-[#0c2540]/6 select-none pointer-events-none transform rotate-12">
                <svg class="w-10 h-10" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" /></svg>
              </div>
              <div class="absolute left-28 top-3 text-[#0c2540]/5 select-none pointer-events-none">
                <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-.554-8-1.548m16 0c0 .966-.554 1.833-1.452 2.385M3.548 9c0 .966.554 1.833 1.452 2.385" /></svg>
              </div>

              <!-- Left side school illustration SVG -->
              <svg class="absolute left-1.5 bottom-0 z-10 w-24 h-16 pointer-events-none select-none" viewBox="0 0 100 66" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect class="filled-rect-green" x="5" y="44" width="52" height="12" rx="1.5" fill="#15803d" />
                <rect x="50" y="45" width="6" height="10" fill="#f8fafc" />
                <rect class="filled-rect-orange" x="7" y="34" width="48" height="11" rx="1.5" fill="#ea580c" />
                <rect x="48" y="35" width="6" height="9" fill="#f8fafc" />
                <rect class="filled-rect-blue" x="4" y="24" width="52" height="11" rx="1.5" fill="#1d4ed8" />
                <rect x="49" y="25" width="6" height="9" fill="#f8fafc" />
                <rect class="filled-rect-sky" x="64" y="26" width="24" height="30" rx="3" fill="#0284c7" />
                <line x1="70" y1="30" x2="70" y2="52" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
                <line x1="76" y1="30" x2="76" y2="52" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
                <line x1="82" y1="30" x2="82" y2="52" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
                <g transform="translate(68, 6) rotate(-15)">
                  <rect x="0" y="4" width="4.5" height="18" fill="#facc15" />
                  <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                  <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                </g>
                <g transform="translate(74, 5) rotate(2)">
                  <rect x="0" y="4" width="4.5" height="18" fill="#f97316" />
                  <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                  <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                </g>
                <g transform="translate(80, 8) rotate(15)">
                  <rect x="0" y="4" width="4.5" height="18" fill="#0d9488" />
                  <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                  <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                </g>
              </svg>

              <!-- Right side book SVG -->
              <svg class="absolute right-2.5 bottom-0 z-10 w-24 h-16 pointer-events-none select-none" viewBox="0 0 100 66" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10 50 C30 46, 50 49, 50 49 C50 49, 70 46, 90 50 L90 22 C70 18, 50 21, 50 21 C50 21, 30 18, 10 22 Z" fill="#b45309" />
                <path d="M12 48 C30 44, 49 47, 49 47 M49 47 C49 47, 69 44, 88 48 L88 20 C69 16, 49 19, 49 19 M49 19 C49 19, 30 16, 12 20 Z" fill="#e2e8f0" />
                <path d="M14 46 C30 42, 48 45, 48 45 L48 17 C30 14, 14 18, 14 18 Z" fill="#ffffff" />
                <path d="M86 46 C70 42, 52 45, 52 45 L52 17 C70 14, 86 18, 86 18 Z" fill="#ffffff" />
                <line x1="50" y1="18" x2="50" y2="48" stroke="#78350f" stroke-width="1.5" />
                <path d="M18 24 H38 M18 28 H34 M18 32 H38 M18 36 H30" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" />
                <path d="M58 24 H78 M58 28 H74 M58 32 H78 M58 36 H70" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" />
              </svg>

              <!-- Shield Logo -->
              <svg class="w-24 h-24 drop-shadow-md relative z-20" viewBox="0 0 200 240" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20 20 C20 20, 100 0, 100 0 C100 0, 180 20, 180 20 C180 120, 160 180, 100 220 C40 180, 20 120, 20 20 Z" fill="#0A2540" stroke="#FFBF00" stroke-width="6" stroke-linejoin="round"/>
                <g stroke="#FFC72C" stroke-width="2.5" stroke-linecap="round">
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
                <path d="M60 135 A40 40 0 0 1 140 135 Z" fill="#FFC72C"/>
                <path d="M24 150 Q60 132, 100 150 T176 150 L176 195 Q140 185, 100 216 Q60 185, 24 195 Z" fill="#0A2540" />
                <path d="M23 150 Q60 130, 100 150 T177 150" stroke="#38BDF8" stroke-width="4.5" fill="none" stroke-linecap="round"/>
                <path d="M23 162 Q60 142, 100 162 T177 162" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round"/>
                <path d="M23 174 Q60 154, 100 174 T177 174" stroke="#0284C7" stroke-width="3" fill="none" stroke-linecap="round"/>
                <path d="M22 45 C60 38, 140 38, 178 45 L178 70 C140 63, 60 63, 22 70 Z" fill="#FFC72C" stroke="#000000" stroke-width="1.5" stroke-linejoin="round"/>
                <text x="100" y="61" font-family="'Inter', sans-serif" font-weight="900" font-size="10.5" fill="#00" text-anchor="middle" letter-spacing="0.2">
                  LUZ DEL PACIFICO
                </text>
              </svg>
            </div>

            <!-- Name and QR info -->
            <div class="flex-grow flex flex-col items-center justify-center text-center px-4 py-2 relative">
              <div class="flex items-center justify-center gap-2 w-full px-12 mb-4">
                <div class="h-[1.5px] bg-[#e5b20d] flex-grow"></div>
                <div class="w-1.5 h-1.5 rounded-full bg-[#e5b20d]"></div>
                <div class="h-[1.5px] bg-[#e5b20d] flex-grow"></div>
              </div>
              <div class="w-full px-2 mb-6">
                <div class="mx-auto max-w-[290px] px-4 py-3 bg-[#0c2540]/5 border border-slate-200 rounded-2xl shadow-sm flex items-center justify-center">
                  <span class="text-[13.5px] font-extrabold text-[#0c2540] uppercase tracking-widest text-center leading-normal break-words w-full">
                    ${student.name}
                  </span>
                </div>
              </div>
              <div class="bg-white p-3 rounded-2xl border border-slate-200 shadow-md inline-block z-10">
                <img src="${qrUrl}" alt="Cédula QR" class="w-[125px] h-[125px] object-contain" />
              </div>
            </div>

            <!-- Footer wave decoration -->
            <div class="relative h-[64px] shrink-0 overflow-hidden select-none">
              <svg class="absolute inset-x-0 bottom-0 w-full h-[64px] pointer-events-none select-none z-10" viewBox="0 0 325 64" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
                <path d="M0 34 C85 20, 220 54, 325 18 L325 64 L0 64 Z" fill="#e5b20d" />
                <path d="M0 40 C85 27, 220 58, 325 24 L325 64 L0 64 Z" fill="#0c2540" />
              </svg>
              <div class="absolute inset-x-0 bottom-1 z-20 text-center flex flex-col justify-end px-4 h-full pointer-events-none pb-1">
                <p class="text-[7.2px] font-black leading-[1.3] tracking-widest text-slate-100 uppercase m-0 max-w-[290px] mx-auto text-shadow">
                  ESTA CREDENCIAL ES PROPIEDAD DE LA UNIDAD EDUCATIVA<br />
                  EN CASO DE PERDIDA COMUNICAR DE INMEDIATO<br />
                  A LAS AUTORIDADES DE LA INSTITUCION
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const getBackCardHtml = (student: Student) => {
      const stateDotColorClass = student.status === 'Activo' ? 'bg-emerald-500' : 'bg-rose-500';
      const stateTextColorClass = student.status === 'Activo' ? 'text-emerald-600' : 'text-rose-600';
      
      return `
        <div class="card-container">
          <div class="card-scaled">
            <!-- Badges layout matching CredentialCard Back exactly -->
            <div class="w-[325px] h-[510px] bg-white rounded-3xl border border-slate-200 relative overflow-hidden flex flex-col justify-between select-none">
              <!-- Header -->
              <div class="relative bg-gradient-to-b from-[#bce0f5] via-[#e6f4fc] to-white h-[185px] overflow-hidden flex flex-col items-center justify-center pt-3 pb-1 border-b border-slate-100 shrink-0">
                <div class="absolute left-6 top-5 text-[#0c2540]/6 select-none pointer-events-none transform -rotate-12">
                  <svg class="w-10 h-10" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" /></svg>
                </div>
                <div class="absolute right-6 top-5 text-[#0c2540]/6 select-none pointer-events-none transform rotate-12">
                  <svg class="w-10 h-10" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z" /></svg>
                </div>
                <div class="absolute left-28 top-3 text-[#0c2540]/5 select-none pointer-events-none">
                  <svg class="w-8 h-8" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-.554-8-1.548m16 0c0 .966-.554 1.833-1.452 2.385M3.548 9c0 .966.554 1.833 1.452 2.385" /></svg>
                </div>

                <!-- Left side school illustration SVG -->
                <svg class="absolute left-1.5 bottom-0 z-10 w-24 h-16 pointer-events-none select-none" viewBox="0 0 100 66" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <rect class="filled-rect-green" x="5" y="44" width="52" height="12" rx="1.5" fill="#15803d" />
                  <rect x="50" y="45" width="6" height="10" fill="#f8fafc" />
                  <rect class="filled-rect-orange" x="7" y="34" width="48" height="11" rx="1.5" fill="#ea580c" />
                  <rect x="48" y="35" width="6" height="9" fill="#f8fafc" />
                  <rect class="filled-rect-blue" x="4" y="24" width="52" height="11" rx="1.5" fill="#1d4ed8" />
                  <rect x="49" y="25" width="6" height="9" fill="#f8fafc" />
                  <rect class="filled-rect-sky" x="64" y="26" width="24" height="30" rx="3" fill="#0284c7" />
                  <line x1="70" y1="30" x2="70" y2="52" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
                  <line x1="76" y1="30" x2="76" y2="52" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
                  <line x1="82" y1="30" x2="82" y2="52" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round" />
                  <g transform="translate(68, 6) rotate(-15)">
                    <rect x="0" y="4" width="4.5" height="18" fill="#facc15" />
                    <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                    <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                  </g>
                  <g transform="translate(74, 5) rotate(2)">
                    <rect x="0" y="4" width="4.5" height="18" fill="#f97316" />
                    <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                    <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                  </g>
                  <g transform="translate(80, 8) rotate(15)">
                    <rect x="0" y="4" width="4.5" height="18" fill="#0d9488" />
                    <polygon points="0,4 2.25,0 4.5,4" fill="#fed7aa" />
                    <polygon points="1.25,1.8 2.25,0 3.25,1.8" fill="#1e293b" />
                  </g>
                </svg>

                <!-- Right side book SVG -->
                <svg class="absolute right-2.5 bottom-0 z-10 w-24 h-16 pointer-events-none select-none" viewBox="0 0 100 66" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M10 50 C30 46, 50 49, 50 49 C50 49, 70 46, 90 50 L90 22 C70 18, 50 21, 50 21 C50 21, 30 18, 10 22 Z" fill="#b45309" />
                  <path d="M12 48 C30 44, 49 47, 49 47 M49 47 C49 47, 69 44, 88 48 L88 20 C69 16, 49 19, 49 19 M49 19 C49 19, 30 16, 12 20 Z" fill="#e2e8f0" />
                  <path d="M14 46 C30 42, 48 45, 48 45 L48 17 C30 14, 14 18, 14 18 Z" fill="#ffffff" />
                  <path d="M86 46 C70 42, 52 45, 52 45 L52 17 C70 14, 86 18, 86 18 Z" fill="#ffffff" />
                  <line x1="50" y1="18" x2="50" y2="48" stroke="#78350f" stroke-width="1.5" />
                  <path d="M18 24 H38 M18 28 H34 M18 32 H38 M18 36 H30" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" />
                  <path d="M58 24 H78 M58 28 H74 M58 32 H78 M58 36 H70" stroke="#94a3b8" stroke-width="1.5" stroke-linecap="round" />
                </svg>

                <!-- Shield Logo -->
                <svg class="w-24 h-24 drop-shadow-md relative z-20" viewBox="0 0 200 240" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M20 20 C20 20, 100 0, 100 0 C100 0, 180 20, 180 20 C180 120, 160 180, 100 220 C40 180, 20 120, 20 20 Z" fill="#0A2540" stroke="#FFBF00" stroke-width="6" stroke-linejoin="round"/>
                  <g stroke="#FFC72C" stroke-width="2.5" stroke-linecap="round">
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
                  <path d="M60 135 A40 40 0 0 1 140 135 Z" fill="#FFC72C"/>
                  <path d="M24 150 Q60 132, 100 150 T176 150 L176 195 Q140 185, 100 216 Q60 185, 24 195 Z" fill="#0A2540" />
                  <path d="M23 150 Q60 130, 100 150 T177 150" stroke="#38BDF8" stroke-width="4.5" fill="none" stroke-linecap="round"/>
                  <path d="M23 162 Q60 142, 100 162 T177 162" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round"/>
                  <path d="M23 174 Q60 154, 100 174 T177 174" stroke="#0284C7" stroke-width="3" fill="none" stroke-linecap="round"/>
                  <path d="M22 45 C60 38, 140 38, 178 45 L178 70 C140 63, 60 63, 22 70 Z" fill="#FFC72C" stroke="#000000" stroke-width="1.5" stroke-linejoin="round"/>
                  <text x="100" y="61" font-family="'Inter', sans-serif" font-weight="900" font-size="10.5" fill="#00" text-anchor="middle" letter-spacing="0.2">
                    LUZ DEL PACIFICO
                  </text>
                </svg>
              </div>

              <!-- Details Area formatted like mockup -->
              <div class="flex-grow flex flex-col items-center justify-center text-center px-4 py-2 relative">
                <!-- Custom Golden Separator line -->
                <div class="flex items-center justify-center gap-2 w-full px-12 mb-2">
                  <div class="h-[1.5px] bg-[#e5b20d] flex-grow"></div>
                  <div class="w-1.5 h-1.5 rounded-full bg-[#e5b20d]"></div>
                  <div class="h-[1.5px] bg-[#e5b20d] flex-grow"></div>
                </div>

                <!-- Name -->
                <div class="mb-2 text-[#0c2540] font-black text-[13.5px] uppercase tracking-wider">
                  ${student.name}
                </div>

                <!-- Info Box capsule matching mockup perfectly -->
                <div class="w-full px-2 max-w-[290px]">
                  <div class="bg-[#0c2540]/3 border-2 border-[#0c2540]/10 rounded-2xl p-4 text-left flex flex-col gap-3">
                    <div>
                      <span class="text-[9px] font-black text-slate-400 tracking-wider block uppercase mb-0.5">CURSO:</span>
                      <span class="text-[12px] font-extrabold text-[#0c2540] block leading-tight">${student.grade}</span>
                    </div>
                    <div>
                      <span class="text-[9px] font-black text-slate-400 tracking-wider block uppercase mb-0.5">JORNADA ESCOLAR:</span>
                      <span class="text-[12px] font-extrabold text-[#0c2540] block leading-tight">${student.shift}</span>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                      <div>
                        <span class="text-[9px] font-black text-slate-400 tracking-wider block uppercase mb-0.5">CÉDULA IDENTIDAD:</span>
                        <span class="text-[11.5px] font-mono font-extrabold text-[#0c2540] block leading-tight">${student.id}</span>
                      </div>
                      <div>
                        <span class="text-[9px] font-black text-slate-400 tracking-wider block uppercase mb-0.5">ESTADO ACTUAL:</span>
                        <span class="text-[11.5px] font-extrabold inline-flex items-center leading-tight ${stateTextColorClass}">
                          <span class="w-2 h-2 rounded-full inline-block mr-1.5 ${stateDotColorClass}"></span>
                          ${student.status}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Footer wave decoration -->
              <div class="relative h-[64px] shrink-0 overflow-hidden select-none">
                <svg class="absolute inset-x-0 bottom-0 w-full h-[64px] pointer-events-none select-none z-10" viewBox="0 0 325 64" fill="none" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
                  <path d="M0 34 C85 20, 220 54, 325 18 L325 64 L0 64 Z" fill="#e5b20d" />
                  <path d="M0 40 C85 27, 220 58, 325 24 L325 64 L0 64 Z" fill="#0c2540" />
                </svg>
                <div class="absolute inset-x-0 bottom-1 z-20 text-center flex flex-col justify-end px-4 h-full pointer-events-none pb-1">
                  <p class="text-[7.2px] font-black leading-[1.3] tracking-widest text-slate-100 uppercase m-0 max-w-[290px] mx-auto text-shadow">
                    ESTA CREDENCIAL ES PROPIEDAD DE LA UNIDAD EDUCATIVA<br />
                    EN CASO DE PERDIDA COMUNICAR DE INMEDIATO<br />
                    A LAS AUTORIDADES DE LA INSTITUCION
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    };

    // Divide selected student list into A4 pages
    const isBoth = side === 'both';
    const cardsPerPage = isBoth ? 4 : 8;
    const pages: typeof studentsWithQr[] = [];
    for (let i = 0; i < studentsWithQr.length; i += cardsPerPage) {
      pages.push(studentsWithQr.slice(i, i + cardsPerPage));
    }

    // Build html for pages
    let pagesHtml = '';
    for (let pIdx = 0; pIdx < pages.length; pIdx++) {
      const pageCards = pages[pIdx];
      
      let cardSlotsHtml = '';
      for (let sIdx = 0; sIdx < 8; sIdx++) {
        if (isBoth) {
          const studentSubIdx = Math.floor(sIdx / 2);
          const isBack = sIdx % 2 !== 0;

          if (studentSubIdx < pageCards.length) {
            const { student, qrUrl } = pageCards[studentSubIdx];
            if (!isBack) {
              cardSlotsHtml += getFrontCardHtml(student, qrUrl);
            } else {
              cardSlotsHtml += getBackCardHtml(student);
            }
          } else {
            cardSlotsHtml += `<div class="card-container border-dashed border-slate-100"></div>`;
          }
        } else {
          // If we are printing the back side, we flip columns horizontally (left <-> right)
          // to maintain double-sided print registration!
          const targetIdx = side === 'back' 
            ? (sIdx % 2 === 0 ? sIdx + 1 : sIdx - 1)
            : sIdx;

          if (targetIdx < pageCards.length) {
            const { student, qrUrl } = pageCards[targetIdx];
            if (side === 'front') {
              cardSlotsHtml += getFrontCardHtml(student, qrUrl);
            } else {
              cardSlotsHtml += getBackCardHtml(student);
            }
          } else {
            cardSlotsHtml += `<div class="card-container border-dashed border-slate-100"></div>`;
          }
        }
      }

      pagesHtml += `
        <div class="a4-page">
          ${cardSlotsHtml}
        </div>
      `;
    }

    win.document.write(`
      <html>
        <head>
          <title>Lote_Gafetes_${side === 'front' ? 'Frente' : side === 'back' ? 'Reverso' : 'Frente_y_Reverso'}_A4</title>
          <script src="https://cdn.tailwindcss.com"></script>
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
              page-break-after: always;
              background: #ffffff;
              overflow: hidden;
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
          ${pagesHtml}
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                setTimeout(function() { window.close(); }, 500);
              }, 1200);
            }
          </script>
        </body>
      </html>
    `);
    win.document.close();
  };

  // Modal logic for creating / editing
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  // Form states
  const [formId, setFormId] = useState('');
  const [formName, setFormName] = useState('');
  const [formGrade, setFormGrade] = useState('Inicial Uno');
  const [formShift, setFormShift] = useState<'Matutina' | 'Vespertina' | 'Nocturna'>('Matutina');
  const [formPhone, setFormPhone] = useState('');
  const [formStatus, setFormStatus] = useState<'Activo' | 'Inactivo'>('Activo');
  const [formError, setFormError] = useState('');

  // Estados y refs para la importación masiva de Excel
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [excelStudents, setExcelStudents] = useState<any[]>([]);
  const [parsedCount, setParsedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [excelError, setExcelError] = useState('');
  const [importing, setImporting] = useState(false);

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        setExcelError('');
        const data = evt.target?.result;
        if (!data) throw new Error("No se pudieron leer los datos del archivo");

        const binaryString = String(data);
        const workbook = XLSX.read(binaryString, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json<any>(sheet, { header: 1 });

        if (jsonData.length <= 1) {
          setExcelError('El archivo de Excel parece estar vacío o no tiene suficientes datos.');
          setExcelStudents([]);
          setIsExcelModalOpen(true);
          return;
        }

        const headers = (jsonData[0] as string[]).map(h => String(h || '').trim().toLowerCase());
        
        // Find column indices with synonyms
        const idIndex = headers.findIndex(h => 
          h.includes('cedula') || h.includes('cédula') || h.includes('codigo') || h.includes('código') || h.includes('id') || h.includes('identificacion') || h.includes('identificación') || h.includes('ci')
        );
        const nameIndex = headers.findIndex(h => 
          h.includes('nombre') || h.includes('estudiante') || h.includes('student') || h.includes('name') || h.includes('alumno')
        );
        const gradeIndex = headers.findIndex(h => 
          (h.includes('curso') || h.includes('grado') || h.includes('año') || h.includes('nivel') || h.includes('grade')) && !h.includes('paralelo')
        );
        const parallelIndex = headers.findIndex(h =>
          h.includes('paralelo') || h.includes('parallel') || h.includes('letra')
        );
        const shiftIndex = headers.findIndex(h => 
          h.includes('jornada') || h.includes('turno') || h.includes('shift') || h.includes('horario')
        );
        const phoneIndex = headers.findIndex(h => 
          h.includes('telefono') || h.includes('teléfono') || h.includes('celular') || h.includes('contacto') || h.includes('phone')
        );
        const representativeIndex = headers.findIndex(h =>
          h.includes('representante') || h.includes('tutor') || h.includes('padre') || h.includes('madre') || h.includes('representative') || h.includes('acudiente')
        );

        if (nameIndex === -1) {
          setExcelError('No pudimos localizar la columna de "Nombre del Estudiante" en su archivo excel. Por favor asegúrese de tener una cabecera con palabras como "Nombre".');
          setExcelStudents([]);
          setIsExcelModalOpen(true);
          return;
        }

        const parsedRows: any[] = [];
        let duplicateIdCount = 0;

        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i] as any[];
          if (!row || row.length === 0 || !row[nameIndex]) continue;

          let id = idIndex !== -1 && row[idIndex] ? String(row[idIndex]).trim().replace(/[^0-9a-zA-Z-]/g, '') : '';
          
          // Generate temporary unique code if ID is missing
          if (!id) {
            id = 'UE' + Math.floor(100000 + Math.random() * 900000);
          }

          const name = String(row[nameIndex]).trim();
          if (name.length < 3) continue; // skip invalid short names

          let grade = gradeIndex !== -1 && row[gradeIndex] ? String(row[gradeIndex]).trim() : 'Inicial Uno';
          const parallel = parallelIndex !== -1 && row[parallelIndex] ? String(row[parallelIndex]).trim().toUpperCase() : 'A';
          const representative = representativeIndex !== -1 && row[representativeIndex] ? String(row[representativeIndex]).trim() : 'No registrado';
          
          let rawShift = shiftIndex !== -1 && row[shiftIndex] ? String(row[shiftIndex]).trim().toLowerCase() : '';
          let shift: 'Matutina' | 'Vespertina' | 'Nocturna' = 'Matutina';
          if (rawShift.includes('vesp') || rawShift.includes('tarde')) {
            shift = 'Vespertina';
          } else if (rawShift.includes('noc') || rawShift.includes('noche')) {
            shift = 'Nocturna';
          }

          const phone = phoneIndex !== -1 && row[phoneIndex] ? String(row[phoneIndex]).trim().replace(/[^0-9]/g, '') : 'No registrado';

          const idExistsInCurrentDB = students.some(s => s.id === id);
          const idExistsInImport = parsedRows.some(r => r.id === id);

          const isDuplicate = idExistsInCurrentDB || idExistsInImport;
          if (isDuplicate) {
            duplicateIdCount++;
          }

          parsedRows.push({
            id,
            name,
            grade,
            parallel,
            shift,
            phone: phone || 'No registrado',
            representative,
            status: 'Activo' as const,
            isDuplicate
          });
        }

        if (parsedRows.length === 0) {
          setExcelError('No encontramos registros válidos. Por favor, asegúrese de redactar el Excel con los datos completos del estudiante (ej. nombre y cédula).');
          setExcelStudents([]);
          setIsExcelModalOpen(true);
          return;
        }

        setExcelStudents(parsedRows);
        setParsedCount(parsedRows.length);
        setDuplicateCount(duplicateIdCount);
        setIsExcelModalOpen(true);

      } catch (err: any) {
        setExcelError(`Error al procesar el archivo: ${err.message || 'Formato no soportado o corrupto'}`);
        setExcelStudents([]);
        setIsExcelModalOpen(true);
      }
    };

    reader.readAsBinaryString(file);
    // Refresh input component
    if (e.target) {
      e.target.value = '';
    }
  };

  const confirmBulkImport = () => {
    setImporting(true);
    let successCount = 0;
    excelStudents.forEach(item => {
      if (!item.isDuplicate) {
        onAddStudent({
          id: item.id,
          name: item.name,
          grade: item.grade,
          shift: item.shift,
          phone: item.phone,
          status: item.status
        });
        successCount++;
      }
    });

    setImporting(false);
    setIsExcelModalOpen(false);
    setExcelStudents([]);
    alert(`Se registraron exitosamente ${successCount} estudiantes nuevos desde el archivo Excel.`);
  };

  // Extract unique grades for filters
  const gradesList = [
    'Todos',
    'Inicial Uno',
    'Inicial Dos',
    'Primero de Básica',
    'Segundo de Básica',
    'Tercero de Básica',
    'Cuarto de Básica',
    'Quinto de Básica',
    'Sexto de Básica',
    'Séptimo'
  ];

  // Filters calculation
  const filteredStudents = students.filter(student => {
    const matchesSearch = student.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          student.id.includes(searchTerm);
    const matchesGrade = selectedGrade === 'Todos' || student.grade === selectedGrade;
    const matchesShift = selectedShift === 'Todos' || student.shift === selectedShift;
    const matchesStatus = selectedStatus === 'Todos' || student.status === selectedStatus;
    
    return matchesSearch && matchesGrade && matchesShift && matchesStatus;
  });

  const openAddModal = () => {
    setEditingStudent(null);
    setFormId('');
    setFormName('');
    setFormGrade('Inicial Uno');
    setFormShift('Matutina');
    setFormPhone('');
    setFormStatus('Activo');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setFormId(student.id);
    setFormName(student.name);
    setFormGrade(student.grade);
    setFormShift(student.shift);
    setFormPhone(student.phone);
    setFormStatus(student.status);
    setFormError('');
    setIsModalOpen(true);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    // Validations
    if (!formId.trim()) return setFormError('El número de cédula o código es requerido.');
    if (!formName.trim()) return setFormError('El nombre completo es requerido.');
    if (formName.trim().length < 5) return setFormError('El nombre debe tener al menos 5 caracteres.');

    // Cédula duplicate validation (only on creation)
    if (!editingStudent) {
      const exists = students.some(s => s.id === formId.trim());
      if (exists) {
        return setFormError('Ya existe un estudiante registrado con esta cédula de identidad.');
      }
    }

    const payload = {
      id: formId.trim(),
      name: formName.trim(),
      grade: formGrade,
      shift: formShift,
      phone: formPhone.trim() || 'No registrado',
      status: formStatus,
    };

    if (editingStudent) {
      onUpdateStudent({
        ...editingStudent,
        ...payload
      });
    } else {
      onAddStudent(payload);
    }

    setIsModalOpen(false);
  };

  const handleToggleStatus = (student: Student) => {
    onUpdateStudent({
      ...student,
      status: student.status === 'Activo' ? 'Inactivo' : 'Activo'
    });
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Header & Filters block */}
      <div className="bg-white p-5 rounded-3xl border border-blue-50 shadow-md">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-blue-50 pb-5">
          <div>
            <h3 className="text-md font-bold text-slate-900">Directorio Estudiantil</h3>
            <p className="text-xs text-slate-500 mt-1">Busca, filtra, administra expedientest, y genera carnets oficiales con código QR.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {selectedStudentIds.length > 0 && (
              <>
                <button
                  onClick={() => handlePrintSelectedBadges('front')}
                  className="flex items-center gap-2 px-4.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl tracking-wider shadow-lg shadow-indigo-900/15 transition transform active:scale-95 cursor-pointer"
                  title="Imprimir frentes de los gafetes seleccionados (8 por planilla A4)"
                >
                  <Printer className="w-4 h-4 text-white" />
                  IMP. FRENTES ({selectedStudentIds.length})
                </button>
                <button
                  onClick={() => handlePrintSelectedBadges('back')}
                  className="flex items-center gap-2 px-4.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs rounded-xl tracking-wider shadow-md transition transform active:scale-95 cursor-pointer"
                  title="Imprimir reverso / respaldos de los gafetes seleccionados (8 por planilla A4, alineados para impresión a doble cara)"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  IMP. REVERSOS ({selectedStudentIds.length})
                </button>
                <button
                  onClick={() => handlePrintSelectedBadges('both')}
                  className="flex items-center gap-2 px-4.5 py-2.5 bg-[#FFBF00] hover:bg-[#E5B200] text-[#0A2540] font-black text-xs rounded-xl tracking-wider shadow-lg shadow-yellow-900/15 transition transform active:scale-95 cursor-pointer"
                  title="Imprimir frentes y reversos juntos (en una sola hoja A4 por cada estudiante, agrupados de a 4 estudiantes por hoja)"
                >
                  <Printer className="w-4 h-4 text-[#0A2540]" />
                  IMP. COMPLETO (FRENTE + REVERSO) ({selectedStudentIds.length})
                </button>
              </>
            )}

            {/* Excel bulk uploader button */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2.5 px-4.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl tracking-wider shadow-lg shadow-emerald-900/10 hover:shadow-emerald-900/20 transition transform active:scale-95 cursor-pointer group"
              title="Subir archivo de Excel (.xlsx, .xls, .csv) para añadir estudiantes masivamente"
            >
              <motion.div 
                className="relative flex items-center justify-center"
                whileHover={{ scale: 1.18, rotate: 6 }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
              >
                {/* Baliza (Pulsing glowing beacon radar effect) */}
                <span className="absolute inline-flex h-5 w-5 rounded-full bg-emerald-350 bg-emerald-300 opacity-75 animate-ping" />
                <span className="absolute inline-flex h-3 w-3 rounded-full bg-emerald-400 opacity-50 blur-[2px]" />
                <FileSpreadsheet className="relative w-4.5 h-4.5 text-white z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.15)]" />
              </motion.div>
              SUBIR EXCEL
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleExcelUpload}
              accept=".xlsx,.xls,.csv"
              className="hidden"
            />

            <button
              onClick={openAddModal}
              className="flex items-center gap-2 px-4.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl tracking-wider shadow-lg shadow-slate-950/20 hover:shadow-slate-950/35 transition transform active:scale-95 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-white" />
              REGISTRAR NUEVO ESTUDIANTE
            </button>

            {/* Wipe / Clean table completely */}
            <button
              onClick={onWipeAllStudents}
              className="flex items-center gap-2 px-4.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl border border-rose-150 shadow-sm transition transform active:scale-95 cursor-pointer whitespace-nowrap"
              title="Borrar todos los estudiantes del directorio de alumnos"
            >
              <Trash2 className="w-4 h-4 text-rose-600" />
              LIMPIAR DATOS DE BASE DEL ESTUDIANTE
            </button>
          </div>
        </div>

        {/* Filters and Searches row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mt-4">
          
          {/* Visual Search Box */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre o cédula..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-800 transition"
            />
          </div>

          {/* Grade Selector */}
          <div>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl px-3 py-2.5 text-xs transition cursor-pointer"
            >
              <option disabled>Seleccionar Curso</option>
              {gradesList.map((grade) => (
                <option key={grade} value={grade === 'Todos' ? 'Todos' : grade}>
                  {grade === 'Todos' ? 'Todos los Cursos' : grade}
                </option>
              ))}
            </select>
          </div>

          {/* Shift Selector */}
          <div>
            <select
              value={selectedShift}
              onChange={(e) => setSelectedShift(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl px-3 py-2.5 text-xs transition cursor-pointer"
            >
              <option value="Todos">Todas las Jornadas</option>
              <option value="Matutina">Matutina (Mañana)</option>
              <option value="Vespertina">Vespertina (Tarde)</option>
              <option value="Nocturna">Nocturna (Noche)</option>
            </select>
          </div>

          {/* Status Selector */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl px-3 py-2.5 text-xs transition cursor-pointer"
            >
              <option value="Todos">Todos los Estados</option>
              <option value="Activo">Estudiantes Activos</option>
              <option value="Inactivo">Estudiantes Inactivos</option>
            </select>
          </div>

        </div>
      </div>

      {/* 2. Students Directory Table / Grid Layout */}
      <div className="bg-white rounded-3xl border border-blue-50 shadow-md overflow-hidden">
        {filteredStudents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-55 bg-indigo-50/50 border-b border-blue-50 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  <th className="py-4.5 px-5 text-center w-12">
                    <input
                      type="checkbox"
                      checked={filteredStudents.length > 0 && filteredStudents.every(s => selectedStudentIds.includes(s.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedStudentIds(prev => {
                            const filteredIds = filteredStudents.map(fs => fs.id);
                            return Array.from(new Set([...prev, ...filteredIds]));
                          });
                        } else {
                          setSelectedStudentIds(prev => {
                            const filteredIds = filteredStudents.map(fs => fs.id);
                            return prev.filter(id => !filteredIds.includes(id));
                          });
                        }
                      }}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                    />
                  </th>
                  <th className="py-4.5 px-5">Estudiante / Cédula</th>
                  <th className="py-4.5 px-5">Curso</th>
                  <th className="py-4.5 px-5">Jornada</th>
                  <th className="py-4.5 px-5">Contacto Representante</th>
                  <th className="py-4.5 px-5 text-center">Estado</th>
                  <th className="py-4.5 px-5 text-right">Gafete / Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 text-xs">
                {filteredStudents.map((student, idx) => (
                  <tr 
                    key={student.id} 
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-4 px-5 text-center w-12">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(student.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStudentIds(prev => [...prev, student.id]);
                          } else {
                            setSelectedStudentIds(prev => prev.filter(id => id !== student.id));
                          }
                        }}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                      />
                    </td>
                    {/* Primary Info Name */}
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold font-sans">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 capitalize">{student.name.toLowerCase()}</p>
                          <p className="text-[10px] font-mono text-slate-400 mt-0.5 tracking-wider">C.I. {student.id}</p>
                        </div>
                      </div>
                    </td>

                    {/* Course */}
                    <td className="py-4 px-5 font-semibold text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-indigo-400" />
                        <span>{student.grade}</span>
                      </div>
                    </td>

                    {/* Shift */}
                    <td className="py-4 px-5">
                      <span className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        student.shift === 'Matutina' ? 'bg-amber-50 text-amber-700' :
                        student.shift === 'Vespertina' ? 'bg-cyan-50 text-cyan-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {student.shift}
                      </span>
                    </td>

                    {/* Contact Phone */}
                    <td className="py-4 px-5 text-slate-600">
                      <div className="flex items-center gap-1.5 font-mono text-[11px]">
                        <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                        <span>{student.phone}</span>
                      </div>
                    </td>

                    {/* State Toggle checkbox */}
                    <td className="py-4 px-5 text-center">
                      <button
                        onClick={() => handleToggleStatus(student)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition transform active:scale-95 ${
                          student.status === 'Activo'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-110'
                            : 'bg-rose-50 text-rose-700 border border-rose-100'
                        }`}
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${student.status === 'Activo' ? 'text-emerald-500' : 'text-rose-400'}`} />
                        <span>{student.status}</span>
                      </button>
                    </td>

                    {/* Action buttons */}
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        
                        {/* Show Badge Credential */}
                        <button
                          onClick={() => onShowCredential(student)}
                          className="p-1 px-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 hover:text-amber-800 rounded-lg text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Mostrar Carnet QR"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Gafete QR
                        </button>

                        {/* Edit Student */}
                        <button
                          onClick={() => openEditModal(student)}
                          className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 hover:text-slate-800 transition cursor-pointer"
                          title="Editar Datos"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>

                        {/* Delete Student */}
                        <button
                          onClick={() => setStudentToDelete(student)}
                          className="p-1.5 hover:bg-rose-50 hover:text-rose-600 rounded-lg text-rose-450 transition cursor-pointer"
                          title="Eliminar Estudiante"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center bg-slate-50/50">
            <ShieldAlert className="w-12 h-12 text-slate-350 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-800">No se encontraron estudiantes</h4>
            <p className="text-xs text-slate-505 mt-1 max-w-sm mx-auto">Prueba ajustando los filtros de búsqueda o registra un nuevo estudiante del plantel en el botón superior.</p>
          </div>
        )}
      </div>

      {/* --- INLINE EDIT / REGISTER MODAL DIALOG --- */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 shadow-2xl border border-blue-50 max-w-md w-full"
            >
              <div className="flex justify-between items-center border-b border-blue-105 pb-3">
                <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                  {editingStudent ? 'Editar Estudiante' : 'Registrar Nuevo Estudiante'}
                </h4>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-7 h-7 rounded-full hover:bg-slate-105 flex items-center justify-center text-slate-400 font-bold"
                >
                  ✕
                </button>
              </div>

              {formError && (
                <div className="mt-3.5 bg-rose-50 border border-rose-100 text-rose-700 text-xs p-3 rounded-xl flex items-start gap-2">
                  <ShieldAlert className="w-4.5 h-4.5 shrink-0 mt-0.5 text-rose-500" />
                  <p className="font-semibold">{formError}</p>
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="space-y-4 mt-4">
                
                {/* 1. Identification / Cédula */}
                <div>
                  <label htmlFor="formId" className="text-[10px] font-bold text-slate-650 uppercase block mb-1">Cédula de Identidad o Código</label>
                  <input
                    id="formId"
                    type="text"
                    placeholder="Ej. 1312345678"
                    value={formId}
                    onChange={(e) => setFormId(e.target.value.replace(/[^0-9a-zA-Z-]/g, ''))}
                    disabled={!!editingStudent}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 outline-none rounded-xl px-3 py-2 text-sm text-slate-800 disabled:opacity-50 disabled:bg-slate-100 disabled:text-slate-500 font-mono"
                    maxLength={15}
                  />
                  {!editingStudent && <span className="text-[9px] text-slate-450 mt-1 block">Este campo actuará como la clave única del código QR que se generará.</span>}
                </div>

                {/* 2. Full Name */}
                <div>
                  <label htmlFor="formName" className="text-[10px] font-bold text-slate-650 uppercase block mb-1">Nombres y Apellidos Completos</label>
                  <input
                    id="formName"
                    type="text"
                    placeholder="Ej. Eduardo Javier Delgado Mero"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 outline-none rounded-xl px-3 py-2 text-sm text-slate-800"
                  />
                </div>

                {/* 3. Course selection field */}
                <div>
                  <label htmlFor="formGrade" className="text-[10px] font-bold text-slate-650 uppercase block mb-1">Curso / Paralelo</label>
                  <select
                    id="formGrade"
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-750 focus:border-cyan-500 outline-none rounded-xl px-3 py-2 text-sm cursor-pointer whitespace-nowrap"
                  >
                    <option>Inicial Uno</option>
                    <option>Inicial Dos</option>
                    <option>Primero de Básica</option>
                    <option>Segundo de Básica</option>
                    <option>Tercero de Básica</option>
                    <option>Cuarto de Básica</option>
                    <option>Quinto de Básica</option>
                    <option>Sexto de Básica</option>
                    <option>Séptimo</option>
                  </select>
                </div>

                {/* 4. Shift & Status row */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="formShift" className="text-[10px] font-bold text-slate-650 uppercase block mb-1">Jornada</label>
                    <select
                      id="formShift"
                      value={formShift}
                      onChange={(e) => setFormShift(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-750 focus:border-cyan-500 outline-none rounded-xl px-3 py-2 text-xs md:text-sm cursor-pointer"
                    >
                      <option value="Matutina">Matutina (Mañana)</option>
                      <option value="Vespertina">Vespertina (Tarde)</option>
                      <option value="Nocturna">Nocturna (Noche)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="formStatus" className="text-[10px] font-bold text-slate-650 uppercase block mb-1">Estado</label>
                    <select
                      id="formStatus"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-750 focus:border-cyan-500 outline-none rounded-xl px-3 py-2 text-xs md:text-sm cursor-pointer"
                    >
                      <option value="Activo">Activo</option>
                      <option value="Inactivo">Inactivo</option>
                    </select>
                  </div>
                </div>

                {/* 5. Contact phone field */}
                <div>
                  <label htmlFor="formPhone" className="text-[10px] font-bold text-slate-650 uppercase block mb-1">Teléfono Representante</label>
                  <input
                    id="formPhone"
                    type="tel"
                    placeholder="Ej. 0987654321"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 outline-none rounded-xl px-3 py-2 text-sm text-slate-800 font-mono"
                    maxLength={10}
                  />
                </div>

                {/* Actions bottom */}
                <div className="flex justify-end gap-2.5 pt-4 border-t border-blue-50">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-slate-900 border hover:bg-slate-800 text-white font-bold text-xs rounded-xl tracking-wider transition"
                  >
                    Guardar Cambios
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- EXCEL BULK IMPORT MODAL DIALOG --- */}
      <AnimatePresence>
        {isExcelModalOpen && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 shadow-2xl border border-blue-50 max-w-2xl w-full flex flex-col max-h-[90vh]"
            >
              <div className="flex justify-between items-center border-b border-blue-105 pb-3.5 shrink-0">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                    Importación Masiva desde Excel
                  </h4>
                </div>
                <button
                  onClick={() => setIsExcelModalOpen(false)}
                  className="w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 font-bold transition cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {excelError ? (
                <div className="my-6 text-center space-y-4">
                  <div className="w-12 h-12 bg-rose-50 border border-rose-100 text-rose-505 rounded-full flex items-center justify-center mx-auto shadow-sm">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h5 className="font-bold text-slate-900 text-sm">Error de Lectura</h5>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">{excelError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsExcelModalOpen(false)}
                    className="mt-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-205 text-slate-700 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    Entendido
                  </button>
                </div>
              ) : (
                <>
                  {/* Summary Header */}
                  <div className="grid grid-cols-3 gap-3 my-4 p-3 bg-slate-50 rounded-2xl border border-slate-100 shrink-0 text-center">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400">Leídos</p>
                      <p className="text-lg font-black text-slate-800">{parsedCount}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-emerald-600">Para Registrar</p>
                      <p className="text-lg font-black text-emerald-600">{parsedCount - duplicateCount}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold text-amber-600">Ya Registrados</p>
                      <p className="text-lg font-black text-amber-600">{duplicateCount}</p>
                    </div>
                  </div>

                  <p className="text-[10.5px] text-slate-500 leading-normal mb-3 shrink-0">
                    A continuación se presenta un resumen de los estudiantes detectados en su documento. Los registros marcados con <span className="font-blue text-amber-600">Ya Registrado</span> serán omitidos para evitar duplicar fichas existentes.
                  </p>

                  {/* Scrollable list of parsed rows */}
                  <div className="flex-1 overflow-y-auto min-h-[200px] border border-blue-50/60 rounded-2xl divide-y divide-slate-100 pr-1">
                    {excelStudents.map((stu, i) => (
                      <div key={stu.id + '-' + i} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs hover:bg-slate-50/50 transition duration-150">
                        <div className="flex items-center gap-2.5">
                          <span className="text-[10px] font-bold text-slate-400 font-mono w-5">#{i + 1}</span>
                          <div className="text-left">
                            <p className="font-bold text-slate-800 capitalize leading-tight">{stu.name.toLowerCase()}</p>
                            <p className="text-[9.5px] text-slate-400 font-mono mt-0.5">Cédula: {stu.id} • Tel: {stu.phone}</p>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 shrink-0">
                          {/* Course/Shift details */}
                          <div className="text-right hidden md:block">
                            <p className="text-[10px] font-bold text-slate-700 leading-none">{stu.grade}</p>
                            <p className="text-[8.5px] text-slate-400 mt-1 font-semibold leading-none">{stu.shift}</p>
                          </div>

                          {stu.isDuplicate ? (
                            <span className="px-2 py-1 rounded bg-amber-50 text-amber-700 border border-amber-100 text-[9px] font-bold leading-none tracking-tight">
                              Ya Registrado
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-100 text-[9px] font-bold leading-none tracking-tight">
                              Listo para Importar
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Operational manual tip */}
                  <div className="mt-3.5 p-3 bg-blue-50/40 rounded-xl border border-blue-50 shrink-0 text-[10.5px] text-slate-500 leading-normal text-left">
                    💡 <strong>Tip de formato:</strong> Asegúrese de que su archivo excel tenga una fila con cabeceras o títulos de columna como: <strong>Cédula, Nombre, Curso, Jornada, Teléfono</strong>.
                  </div>

                  {/* Action row */}
                  <div className="flex justify-end gap-2.5 pt-4 mt-4 border-t border-blue-50 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsExcelModalOpen(false)}
                      className="px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-800 uppercase tracking-wider transition cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={confirmBulkImport}
                      disabled={importing || (parsedCount - duplicateCount === 0)}
                      className="flex items-center gap-2.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:hover:bg-emerald-600 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl tracking-wider transition shadow-lg shadow-emerald-900/10 cursor-pointer"
                    >
                      {importing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>REGISTRANDO...</span>
                        </>
                      ) : (
                        <>
                          <motion.div 
                            className="relative flex items-center justify-center p-0.5"
                            whileHover={{ scale: 1.15 }}
                            transition={{ type: "spring", stiffness: 400, damping: 15 }}
                          >
                            {/* Baliza (Pulsing glowing beacon radar effect) */}
                            <span className="absolute inline-flex h-4.5 w-4.5 rounded-full bg-emerald-300 opacity-75 animate-ping" />
                            <span className="absolute inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 opacity-40 blur-[1px]" />
                            <CheckCircle2 className="relative w-4 h-4 text-white z-10 drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.15)]" />
                          </motion.div>
                          <span>REGISTRAR ({parsedCount - duplicateCount}) ESTUDIANTES</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- ELIMINAR ESTUDIANTE INDIVIDUAL - CUSTOM CONFIRM MODAL --- */}
      <AnimatePresence>
        {studentToDelete && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 shadow-2xl border border-red-100 max-w-md w-full"
            >
              <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5">
                <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-600">
                  <Trash2 className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 uppercase tracking-wide">
                    Confirmar Eliminación
                  </h4>
                  <p className="text-[10px] text-slate-500 font-medium">Esta acción es irreversible</p>
                </div>
              </div>

              <div className="my-4 space-y-3.5">
                <p className="text-xs text-slate-650 leading-relaxed">
                  ¿Estás seguro de que deseas eliminar permanentemente al siguiente estudiante del plantel? 
                  Esto también eliminará de forma definitiva todo su historial de asistencias acumuladas.
                </p>

                {/* Patient Summary Card */}
                <div className="bg-slate-50 border border-slate-150 rounded-2xl p-3.5 space-y-1.5 text-xs text-slate-700">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <span className="text-slate-400 font-normal">Estudiante:</span>
                    <span className="capitalize">{studentToDelete.name.toLowerCase()}</span>
                  </p>
                  <p className="font-mono text-[11px] text-slate-650 flex items-center gap-1.5">
                    <span className="text-slate-400 font-sans font-normal">Cédula:</span>
                    <span>{studentToDelete.id}</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1.5 text-[10.5px] border-t border-slate-200/50">
                    <p className="font-medium text-slate-700">
                      <span className="text-slate-400 font-normal block mb-0.5">Curso</span>
                      {studentToDelete.grade}
                    </p>
                    <p className="font-medium text-slate-700">
                      <span className="text-slate-400 font-normal block mb-0.5">Jornada</span>
                      {studentToDelete.shift}
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions bottom */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStudentToDelete(null)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-500 hover:text-slate-805 transition uppercase tracking-wider cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteStudent(studentToDelete.id);
                    setStudentToDelete(null);
                  }}
                  className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl tracking-wider transition shadow-lg shadow-rose-900/10 cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  SÍ, ELIMINAR ESTUDIANTE
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
