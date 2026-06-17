/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Student, AttendanceRecord, AttendanceStatus } from '../types';
import { 
  X, 
  Printer, 
  Calendar, 
  Filter, 
  Clock, 
  ArrowLeft, 
  CheckCircle2, 
  AlertTriangle, 
  Search,
  BookOpen,
  User,
  GraduationCap
} from 'lucide-react';
import { motion } from 'motion/react';
import { jsPDF } from 'jspdf';

interface PrintAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  attendance: AttendanceRecord[];
  sessionName?: string;
}

export default function PrintAttendanceModal({
  isOpen,
  onClose,
  students,
  attendance,
  sessionName = "Administrador del Sistema"
}: PrintAttendanceModalProps) {
  const [selectedDate, setSelectedDate] = useState(() => {
    if (attendance.length === 0) return new Date().toISOString().split('T')[0];
    const sorted = [...attendance].map(r => r.date).sort();
    return sorted[sorted.length - 1] || new Date().toISOString().split('T')[0];
  });

  const [selectedGrade, setSelectedGrade] = useState<string>('Todos');
  const [selectedShift, setSelectedShift] = useState<string>('Todos');
  const [selectedStatus, setSelectedStatus] = useState<string>('Todos');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Extract master filter list
  const grades = useMemo(() => {
    return ['Todos', ...Array.from(new Set(students.map(s => s.grade))).sort()];
  }, [students]);

  const shifts = ['Todos', 'Matutina', 'Vespertina', 'Nocturna'];
  const statuses = ['Todos', 'Presente', 'Atraso', 'Falta', 'Justificado'];

  // Helper: Format ISO timestamp to Ecuadorian readable 12-hour format
  const formatTime = (isoString?: string) => {
    if (!isoString) return '--:--';
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return '--:--';
      return date.toLocaleTimeString('es-EC', { 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: true 
      });
    } catch {
      return '--:--';
    }
  };

  // Helper: Calculate delay minutes based on shift and timestamp
  const calculateDelayInfo = (isoString: string, shift: 'Matutina' | 'Vespertina' | 'Nocturna') => {
    if (!isoString) return { isLate: false, text: '' };
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return { isLate: false, text: '' };
      
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const totalMinutes = hours * 60 + minutes;

      let limitInMinutes = 0;
      let shiftLabel = '';

      if (shift === 'Matutina') {
        limitInMinutes = 7 * 60 + 45; // 07:45 AM
        shiftLabel = '07:45 AM';
      } else if (shift === 'Vespertina') {
        limitInMinutes = 13 * 60 + 5; // 01:05 PM
        shiftLabel = '01:05 PM';
      } else if (shift === 'Nocturna') {
        limitInMinutes = 18 * 60 + 35; // 06:35 PM
        shiftLabel = '06:35 PM';
      } else {
        return { isLate: false, text: '' };
      }

      if (totalMinutes > limitInMinutes) {
        const diff = totalMinutes - limitInMinutes;
        return {
          isLate: true,
          minutes: diff,
          text: `Atraso de +${diff} min (Límite: ${shiftLabel})`
        };
      }
      return { isLate: false, text: 'A tiempo' };
    } catch {
      return { isLate: false, text: '' };
    }
  };

  // Build filtered logs
  const printableList = useMemo(() => {
    // 1. Get all students that match Grade and Shift filters (or all if Todos)
    let filteredStudents = students.filter(student => {
      const matchesGrade = selectedGrade === 'Todos' || student.grade === selectedGrade;
      const matchesShift = selectedShift === 'Todos' || student.shift === selectedShift;
      const matchesSearch = student.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            student.id.includes(searchTerm);
      return matchesGrade && matchesShift && matchesSearch && student.status === 'Activo';
    });

    // 2. Pair them with attendance records for the selected date
    return filteredStudents.map((student, index) => {
      const record = attendance.find(
        r => r.studentId === student.id && r.date === selectedDate
      );

      const status = record ? record.status : 'Falta'; // If no record for today and it's active, default to Falta
      
      let delayText = '';
      if (status === 'Atraso' && record?.timestamp) {
        delayText = calculateDelayInfo(record.timestamp, student.shift).text || 'Ingreso retrasado';
      } else if (status === 'Presente') {
        delayText = 'Ninguno';
      } else if (status === 'Falta') {
        delayText = 'Inasistencia';
      } else if (status === 'Justificado') {
        delayText = 'Justificado';
      }

      return {
        index: index + 1,
        studentId: student.id,
        name: student.name,
        grade: student.grade,
        shift: student.shift,
        status,
        checkIn: record ? formatTime(record.timestamp) : '--:--',
        checkOut: record ? formatTime(record.exitTimestamp) : '--:--',
        delayText: delayText || '--',
        recordNotes: record?.notes || ''
      };
    }).filter(item => {
      // 3. Filter by attendance status if needed
      return selectedStatus === 'Todos' || item.status === selectedStatus;
    });
  }, [students, attendance, selectedDate, selectedGrade, selectedShift, selectedStatus, searchTerm]);

  // Statistics for the filtered view
  const stats = useMemo(() => {
    let present = 0;
    let late = 0;
    let absent = 0;
    let justified = 0;

    printableList.forEach(item => {
      if (item.status === 'Presente') present++;
      else if (item.status === 'Atraso') late++;
      else if (item.status === 'Falta') absent++;
      else if (item.status === 'Justificado') justified++;
    });

    return {
      total: printableList.length,
      present,
      late,
      absent,
      justified
    };
  }, [printableList]);

  const handlePrint = () => {
    // Instantiate a new jsPDF instance (A4 size, portrait direction, mm measurements)
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    let y = 20;

    // Helper to draw headers on each page
    const drawPageHeader = (pageNum: number) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(15, 23, 42); // slate-900 color
      doc.text('UNIDAD EDUCATIVA FISCAL "LUZ DEL PACÍFICO"', 14, y);
      y += 6;
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105); // slate-600 color
      doc.text(`REPORTE DE ASISTENCIA DIARIA (PDF OFICIAL)`, 14, y);
      y += 5;
      
      doc.text(`Fecha: ${selectedDate}  |  Curso: ${selectedGrade}  |  Jornada: ${selectedShift}`, 14, y);
      y += 5;
      doc.text(`Operador de Guardia: ${sessionName}`, 14, y);
      y += 8;

      // Draw horizontal line separator
      doc.setDrawColor(203, 213, 225); // slate-300
      doc.setLineWidth(0.5);
      doc.line(14, y, pageWidth - 14, y);
      y += 8;

      // Table Headers Background Fill
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setFillColor(241, 245, 249); // slate-100 row fill
      doc.rect(14, y - 5, pageWidth - 28, 7, 'F');
      
      doc.setTextColor(30, 41, 59); // slate-800 text color
      doc.text("NRO CÉDULA", 16, y);
      doc.text("NOMBRES Y APELLIDOS DEL ESTUDIANTE", 60, y);
      doc.text("REGISTRO (ENTRADA / SALIDA)", 135, y);
      y += 4;

      // Divider below header columns
      doc.setDrawColor(148, 163, 184); // slate-400 border
      doc.setLineWidth(0.3);
      doc.line(14, y, pageWidth - 14, y);
      y += 6;
    };

    let currentPage = 1;
    drawPageHeader(currentPage);

    // Loop through filtered student checklist matching requested metadata only
    printableList.forEach((item, index) => {
      // Check if page height exceeds page bounds, if so, trigger pagination
      if (y > pageHeight - 30) {
        // Draw page index indicator
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(`Página ${currentPage}`, pageWidth - 25, pageHeight - 12);
        
        doc.addPage();
        currentPage++;
        y = 20;
        drawPageHeader(currentPage);
      }

      // 1. Número de cédula
      const cedula = item.studentId;
      
      // 2. Nombre y apellido del estudiante
      const fullname = item.name.toUpperCase();
      
      // 3. Que sea entrada o salida
      const entryPart = item.checkIn !== '--:--' ? `Entrada: ${item.checkIn}` : '';
      const exitPart = item.checkOut !== '--:--' ? `Salida: ${item.checkOut}` : '';
      
      let statusStr = 'SIN REGISTRO (FALTA)';
      if (entryPart && exitPart) {
        statusStr = `${entryPart} | ${exitPart}`;
      } else if (entryPart) {
        statusStr = entryPart;
      } else if (exitPart) {
        statusStr = exitPart;
      }

      // Draw Row line
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42); // slate-900 color
      
      doc.text(cedula, 16, y);
      doc.text(fullname, 60, y);
      doc.text(statusStr, 135, y);
      
      y += 5;

      // Subtle row border line
      doc.setDrawColor(241, 245, 249); // slate-100 color line
      doc.setLineWidth(0.1);
      doc.line(14, y - 1, pageWidth - 14, y - 1);
      y += 3;
    });

    // Check if we have space left for authentic signatures
    if (y > pageHeight - 50) {
      doc.addPage();
      currentPage++;
      y = 30;
    } else {
      y += 10;
    }

    // Official Verification Block Signatures
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.5);
    
    // Left verification line
    doc.line(25, y, 85, y);
    // Right Verification Line
    doc.line(pageWidth - 85, y, pageWidth - 25, y);
    
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(sessionName.toUpperCase(), 25, y);
    doc.text("RECTORADO INSTITUCIONAL", pageWidth - 85, y);
    
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text("Docente / Operador de Guardia", 25, y);
    doc.text("U.E. \"Luz del Pacífico\"", pageWidth - 85, y);

    // Save final page numbers
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Página ${currentPage}`, pageWidth - 25, pageHeight - 12);

    // Automatically trigger PDF direct file download
    const cleanGrade = selectedGrade.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Acta_Asistencia_${selectedDate}_${cleanGrade}.pdf`);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-0 sm:p-4 overflow-y-auto">
      
      {/* Custom Stylesheet to handle elegant printing */}
      <style>{`
        @media print {
          /* Hide absolutely everything else */
          body * {
            visibility: hidden;
            background: transparent !important;
            color: #000 !important;
            box-shadow: none !important;
          }
          
          /* Only make the printable sheet container visible */
          #reporte-impresion, #reporte-impresion * {
            visibility: visible;
          }
          
          #reporte-impresion {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            height: auto;
            background: white !important;
            color: black !important;
            padding: 1.5cm !important;
            font-size: 11px !important;
            line-height: 1.3 !important;
          }

          /* Ensure table borders and layouts render neatly */
          table {
            border-collapse: collapse !important;
            width: 100% !important;
          }

          th {
            background-color: #f1f5f9 !important;
            color: #000 !important;
            border: 1px solid #cbd5e1 !important;
            font-weight: bold !important;
            text-transform: uppercase !important;
            font-size: 9px !important;
            padding: 6px 8px !important;
          }

          td {
            border: 1px solid #cbd5e1 !important;
            padding: 6px 8px !important;
          }

          /* General utility hiding in print rules */
          .no-print {
            display: none !important;
            height: 0 !important;
            width: 0 !important;
            opacity: 0 !important;
          }

          .print-header-style {
            border-bottom: 2px solid #000 !important;
            padding-bottom: 12px !important;
            margin-bottom: 15px !important;
          }
        }
      `}</style>

      {/* Main Interactive Preview Dialog Card - Hidden in print */}
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="no-print bg-slate-900 border border-slate-800 rounded-none sm:rounded-3xl w-full max-w-5xl h-screen sm:h-auto sm:max-h-[88vh] flex flex-col overflow-hidden shadow-2xl relative"
      >
        {/* Modal Header */}
        <div className="bg-slate-950/60 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <Printer className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Generador de Reportes e Impresión de Asistencia
              </h2>
              <p className="text-[11px] text-slate-400">
                Filtra el registro escolar y obtén un acta oficial lista para imprimir con firmas de control.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 hover:text-white text-slate-350 transition cursor-pointer"
            title="Cerrar ventana"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters Panel inside modal */}
        <div className="bg-slate-950/30 border-b border-slate-800/80 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          
          {/* 1. Date Selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              Fecha de Registro
            </label>
            <input 
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-500 transition"
            />
          </div>

          {/* 2. Course Grade */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-cyan-400" />
              Curso / Grado
            </label>
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-500 transition"
            >
              {grades.map(grade => (
                <option key={grade} value={grade}>{grade}</option>
              ))}
            </select>
          </div>

          {/* 3. Shift */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-cyan-400" />
              Jornada
            </label>
            <select
              value={selectedShift}
              onChange={(e) => setSelectedShift(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-500 transition"
            >
              {shifts.map(shift => (
                <option key={shift} value={shift}>{shift}</option>
              ))}
            </select>
          </div>

          {/* 4. Status */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-cyan-400" />
              Estado de Diario
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-500 transition"
            >
              {statuses.map(status => (
                <option key={status} value={status}>{status === 'Atraso' ? 'Atrasado' : status}</option>
              ))}
            </select>
          </div>

          {/* 5. Search student inside preview */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              Búsqueda Rápida
            </label>
            <input 
              type="text"
              placeholder="Buscar por nombre..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-cyan-500 transition placeholder:text-slate-600"
            />
          </div>

        </div>

        {/* Live Preview Box */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-950/25 flex flex-col gap-4">
          
          {/* Metric Badges bar inside modal */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-col justify-center">
              <p className="text-[10px] uppercase font-bold text-slate-400">Total Filtrados</p>
              <p className="text-xl font-extrabold text-white mt-1">{stats.total}</p>
            </div>
            <div className="bg-emerald-950/15 border border-emerald-900/30 rounded-2xl p-3 flex flex-col justify-center">
              <p className="text-[10px] uppercase font-bold text-emerald-400">Presentes</p>
              <p className="text-xl font-extrabold text-emerald-300 mt-1">{stats.present}</p>
            </div>
            <div className="bg-amber-950/15 border border-amber-900/30 rounded-2xl p-3 flex flex-col justify-center">
              <p className="text-[10px] uppercase font-bold text-amber-400">Atrasos (Retrasos)</p>
              <p className="text-xl font-extrabold text-amber-300 mt-1">{stats.late}</p>
            </div>
            <div className="bg-rose-950/15 border border-rose-900/30 rounded-2xl p-3 flex flex-col justify-center">
              <p className="text-[10px] uppercase font-bold text-rose-400">Faltas</p>
              <p className="text-xl font-extrabold text-rose-300 mt-1">{stats.absent}</p>
            </div>
            <div className="bg-indigo-950/15 border border-indigo-900/30 rounded-2xl p-3 flex flex-col justify-center col-span-2 md:col-span-1">
              <p className="text-[10px] uppercase font-bold text-indigo-400">Justificados</p>
              <p className="text-xl font-extrabold text-indigo-300 mt-1">{stats.justified}</p>
            </div>
          </div>

          {/* Interactive table preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-inner">
            <div className="p-4 bg-slate-950/40 border-b border-slate-800 flex justify-between items-center">
              <span className="text-[11px] font-bold text-slate-300 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                VISTA PREVIA DEL REPORTE A GENERAR (SISTEMA)
              </span>
              <span className="text-[10px] text-slate-450 uppercase font-bold">
                {printableList.length} registro(s) listo(s)
              </span>
            </div>

            {printableList.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs">
                No se encontraron registros que cumplan con los filtros seleccionados.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-300 uppercase text-[10px] tracking-wider border-b border-slate-800">
                    <tr>
                      <th className="py-3 px-4 font-bold">NRO</th>
                      <th className="py-3 px-4 font-bold">NRO CÉDULA</th>
                      <th className="py-3 px-4 font-bold">ESTUDIANTE (NOMBRES Y APELLIDOS)</th>
                      <th className="py-3 px-4 font-bold text-right">REGISTRO (ENTRADA / SALIDA)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {printableList.map((item) => {
                      const entryTimestampText = item.checkIn !== '--:--' ? `Entrada: ${item.checkIn}` : null;
                      const exitTimestampText = item.checkOut !== '--:--' ? `Salida: ${item.checkOut}` : null;
                      const displayArray = [];
                      if (entryTimestampText) displayArray.push(entryTimestampText);
                      if (exitTimestampText) displayArray.push(exitTimestampText);
                      const displayStr = displayArray.length > 0 ? displayArray.join(' | ') : 'Sin Registro (Falta)';

                      return (
                        <tr key={item.studentId} className="hover:bg-slate-850/40 transition">
                          <td className="py-2.5 px-4 text-slate-500 font-mono text-[11px]">{item.index}</td>
                          <td className="py-2.5 px-4 text-slate-350 font-mono text-xs">{item.studentId}</td>
                          <td className="py-2.5 px-4 font-semibold text-slate-200">
                            {item.name}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span className={`inline-block font-mono text-[10px] px-2.5 py-0.5 rounded-lg border ${
                              item.checkIn !== '--:--' || item.checkOut !== '--:--'
                                ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20'
                                : 'bg-rose-550/10 text-rose-450 border-rose-500/10'
                            }`}>
                              {displayStr}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Action Panel */}
        <div className="bg-slate-950/80 border-t border-slate-800 px-6 py-4 flex flex-col sm:flex-row shadow-inner items-center justify-between gap-4">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl font-bold text-xs uppercase tracking-wider transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            REGRESAR AL SISTEMA
          </button>
          
          <button
            onClick={handlePrint}
            disabled={printableList.length === 0}
            className="w-full sm:w-auto px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 hover:scale-[1.02] rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4 text-slate-950" />
            IMPRIMIR DOCUMENTO OFICIAL
          </button>
        </div>
      </motion.div>

      {/* ----------------- HIDDEN PRINT PAGE OUTLINE ----------------- */}
      {/* This section will only be visible when the regular device print dialog triggers (@media print stylesheet rules above) */}
      <div id="reporte-impresion" className="hidden print:block bg-white text-black font-sans leading-normal">
        
        {/* Header Title Grid */}
        <div className="text-center border-b-2 border-black pb-4 mb-6">
          <p className="text-xs uppercase font-extrabold tracking-widest mt-1">REPÚBLICA DEL ECUADOR</p>
          <p className="text-xs uppercase font-extrabold text-slate-800">MINISTERIO DE EDUCACIÓN</p>
          <h1 className="text-base font-black uppercase mt-1.5 tracking-wider">
            UNIDAD EDUCATIVA FISCAL "LUZ DEL PACÍFICO"
          </h1>
          <p className="text-[10px] font-bold text-slate-600 mt-1">
            DISTRITO 13D02 JARAMIJÓ - MANABÍ - ECUADOR · AMIE: 13H00244
          </p>
          <div className="h-1 lg:h-1.5 bg-black mt-3" />
          <h2 className="text-xs font-black uppercase mt-4 tracking-widest text-center underline">
            ACTA OFICIAL DE CONTROL DE ASISTENCIA DIARIA Y REGISTRO DE TRASOS
          </h2>
        </div>

        {/* Report Information Frame */}
        <div className="grid grid-cols-2 gap-4 bg-slate-100 border border-slate-300 p-4 rounded-xl mb-6 text-xs text-black">
          <div>
            <p className="font-semibold"><span className="font-bold uppercase">FECHA DEL REPORTE:</span> {selectedDate}</p>
            <p className="font-semibold mt-1.5"><span className="font-bold uppercase">CURSO / GRADO:</span> {selectedGrade === 'Todos' ? 'TODOS LOS GRADOS / CURSOS DE LA INSTITUCIÓN' : selectedGrade.toUpperCase()}</p>
            <p className="font-semibold mt-1.5"><span className="font-bold uppercase">OPERADOR DE GUARDIA:</span> {sessionName.toUpperCase()}</p>
          </div>
          <div>
            <p className="font-semibold"><span className="font-bold uppercase">JORNADA / SECCIÓN:</span> {selectedShift === 'Todos' ? 'TODAS LAS JORNADAS (MATUTINA, VESPERTINA, NOCTURNA)' : selectedShift.toUpperCase()}</p>
            <p className="font-semibold mt-1.5"><span className="font-bold uppercase">ESTADO FILTRADO:</span> {selectedStatus === 'Todos' ? 'TODOS LOS ESTADOS GENERALES' : selectedStatus.toUpperCase()}</p>
            <p className="font-semibold mt-1.5"><span className="font-bold uppercase">TOTAL ESTUDIANTES NOMINADOS:</span> {stats.total} alumnos</p>
          </div>
        </div>

        {/* Summary Mini Box */}
        <div className="grid grid-cols-4 gap-2 text-center text-[10px] font-bold uppercase mb-6">
          <div className="border border-slate-300 p-2 bg-slate-50">
            <p className="text-slate-600">Presentes</p>
            <p className="text-sm font-black mt-1 text-black">{stats.present}</p>
          </div>
          <div className="border border-slate-300 p-2 bg-slate-50">
            <p className="text-slate-600">Atrasos (Retrasos)</p>
            <p className="text-sm font-black mt-1 text-amber-800">{stats.late}</p>
          </div>
          <div className="border border-slate-300 p-2 bg-slate-50">
            <p className="text-slate-600">Inasistencias (Falta)</p>
            <p className="text-sm font-black mt-1 text-red-850">{stats.absent}</p>
          </div>
          <div className="border border-slate-300 p-2 bg-slate-50">
            <p className="text-slate-600">Justificados</p>
            <p className="text-sm font-black mt-1 text-black">{stats.justified}</p>
          </div>
        </div>

        {/* Table list */}
        <table className="w-full border-collapse border border-slate-350 text-[10.5px]">
          <thead>
            <tr className="bg-slate-200 text-black uppercase font-bold text-[9px] tracking-wide">
              <th className="border border-slate-350 p-2 text-center w-[45px]">Nro</th>
              <th className="border border-slate-350 p-2 text-left w-[130px]">Cédula del Estudiante</th>
              <th className="border border-slate-350 p-2 text-left">Nombres y Apellidos</th>
              <th className="border border-slate-350 p-2 text-left w-[240px]">Registro (Entrada / Salida)</th>
            </tr>
          </thead>
          <tbody>
            {printableList.map((item, id) => {
              const entryTimestampText = item.checkIn !== '--:--' ? `Entrada: ${item.checkIn}` : null;
              const exitTimestampText = item.checkOut !== '--:--' ? `Salida: ${item.checkOut}` : null;
              const displayArray = [];
              if (entryTimestampText) displayArray.push(entryTimestampText);
              if (exitTimestampText) displayArray.push(exitTimestampText);
              const displayStr = displayArray.length > 0 ? displayArray.join(' | ') : 'SIN REGISTRO (FALTA)';

              return (
                <tr key={item.studentId} className="border-b border-slate-300 text-xs">
                  <td className="border border-slate-300 p-2 text-center font-mono">{id + 1}</td>
                  <td className="border border-slate-300 p-2 font-mono">{item.studentId}</td>
                  <td className="border border-slate-300 p-2 font-black uppercase">{item.name}</td>
                  <td className="border border-slate-300 p-2 font-mono font-extrabold text-slate-800 uppercase">
                    {displayStr}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Signature Box */}
        <div className="mt-16 grid grid-cols-2 gap-12 text-center text-xs">
          <div className="flex flex-col items-center justify-end">
            <div className="w-[220px] border-b-2 border-black mb-2" />
            <p className="font-extrabold uppercase">{sessionName}</p>
            <p className="text-[10px] text-slate-650 font-bold uppercase">Docente / Administrador de Guardia</p>
            <p className="text-[9px] text-slate-500 mt-1 font-semibold">Firma de Registro Digitalizado</p>
          </div>
          <div className="flex flex-col items-center justify-end">
            <div className="w-[220px] border-b-2 border-black mb-2" />
            <p className="font-extrabold uppercase">Rectorado de la Institución</p>
            <p className="text-[10px] text-slate-650 font-bold uppercase">U.E. "Luz del Pacífico"</p>
            <p className="text-[9px] text-slate-500 mt-1 font-semibold">Sello de Validacion de Dirección</p>
          </div>
        </div>

        {/* Footer Notes */}
        <div className="mt-16 pt-3 border-t border-slate-300 text-center text-[8.5px] text-slate-500 font-mono">
          <p>Este reporte ha sido generado electrónicamente desde las bases locales permanentes de la Unidad Educativa "Luz del Pacífico".</p>
          <p className="mt-1">© {new Date().getFullYear()} · Distrito 13D02 Jaramijó · Manabí · República del Ecuador</p>
        </div>

      </div>

    </div>
  );
}
