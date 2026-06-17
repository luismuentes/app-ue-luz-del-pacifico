/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Student, AttendanceRecord, AttendanceStatus } from '../types';
import { Calendar, Search, Filter, CheckCircle2, Clock, AlertTriangle, FileText, Download, Printer, Trash2, Edit3, Check, HelpCircle, FileCheck, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface AttendanceLogsProps {
  students: Student[];
  attendance: AttendanceRecord[];
  onUpdateRecord: (id: string, updatedRecord: Partial<AttendanceRecord>) => void;
  onDeleteRecord: (id: string) => void;
}

export default function AttendanceLogs({
  students,
  attendance,
  onUpdateRecord,
  onDeleteRecord
}: AttendanceLogsProps) {
  const [searchTerm, setSearchTerm] = useState('');
  // Default date search: empty or today. Let's make it the latest date in the records by default to be helpful!
  const latestDateDefault = useMemo(() => {
    if (attendance.length === 0) return new Date().toISOString().split('T')[0];
    const sorted = [...attendance].map(r => r.date).sort();
    return sorted[sorted.length - 1];
  }, [attendance]);

  const [filterDate, setFilterDate] = useState(latestDateDefault);
  const [filterStatus, setFilterStatus] = useState<string>('Todos');
  const [filterGrade, setFilterGrade] = useState<string>('Todos');

  // Edit inline states
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('Presente');
  const [editNotes, setEditNotes] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Extract unique courses for filtering
  const uniqueGrades = useMemo(() => {
    return ['Todos', ...Array.from(new Set(students.map(s => s.grade)))];
  }, [students]);

  // Combine attendance log records with student objects for rendering
  const enrichedRecords = useMemo(() => {
    return attendance.map(rec => {
      const student = students.find(s => s.id === rec.studentId);
      return {
        ...rec,
        studentName: student ? student.name : 'Estudiante Desconocido',
        studentGrade: student ? student.grade : 'Sin Curso',
        studentShift: student ? student.shift : 'Matutina',
        studentStatus: student ? student.status : 'Inactivo',
      };
    });
  }, [attendance, students]);

  // Filter logs logic
  const filteredRecords = useMemo(() => {
    return enrichedRecords.filter(rec => {
      const matchesSearch = rec.studentName.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          rec.studentId.includes(searchTerm);
      const matchesDate = !filterDate || rec.date === filterDate;
      const matchesStatus = filterStatus === 'Todos' || rec.status === filterStatus;
      const matchesGrade = filterGrade === 'Todos' || rec.studentGrade === filterGrade;
      
      // Keep only logs of active students to clean view, unless filtered otherwise
      return matchesSearch && matchesDate && matchesStatus && matchesGrade;
    }).sort((a, b) => b.timestamp.localeCompare(a.timestamp)); // Latest registered first
  }, [enrichedRecords, searchTerm, filterDate, filterStatus, filterGrade]);

  // Download logs as CSV (Excel compatible)
  const handleExportCSV = () => {
    if (filteredRecords.length === 0) return;
    
    // Header
    let csvContent = '\uFEFF'; // UTF-8 BOM for Excel Spanish characters accented (ñ, í, etc.)
    csvContent += 'CI/Codigo,Estudiante,Curso,Jornada,Fecha,HoraEntrada,HoraSalida,Estado,Notas\n';
    
    filteredRecords.forEach(rec => {
      const timePart = rec.timestamp ? (rec.timestamp.split('T')[1]?.substring(0, 8) || '') : '';
      const exitTimePart = rec.exitTimestamp ? (rec.exitTimestamp.split('T')[1]?.substring(0, 8) || '') : '';
      const notesClean = rec.notes ? rec.notes.replace(/,/g, ';') : '';
      csvContent += `${rec.studentId},"${rec.studentName}","${rec.studentGrade}","${rec.studentShift}",${rec.date},${timePart},${exitTimePart},${rec.status},"${notesClean}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Reporte_Asistencia_${filterDate || 'Historico'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  const getStatusBadge = (status: AttendanceStatus) => {
    switch (status) {
      case 'Presente':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Presente
          </span>
        );
      case 'Atraso':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700">
            <Clock className="w-3.5 h-3.5 shrink-0" /> Atrasado
          </span>
        );
      case 'Falta':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Falta
          </span>
        );
      case 'Justificado':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-cyan-50 text-cyan-700">
            <FileCheck className="w-3.5 h-3.5 shrink-0" /> Justificado
          </span>
        );
      default:
        return null;
    }
  };

  const startEdit = (rec: AttendanceRecord) => {
    setEditingRecordId(rec.id);
    setEditStatus(rec.status);
    setEditNotes(rec.notes || '');
  };

  const saveEdit = (id: string) => {
    onUpdateRecord(id, {
      status: editStatus,
      notes: editNotes.trim() || undefined
    });
    setEditingRecordId(null);
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Control Filtering Row */}
      <div className="bg-white p-5 rounded-3xl border border-blue-50 shadow-md">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-blue-50 pb-5 mb-4">
          <div>
            <h3 className="text-md font-bold text-slate-900">Historial de Asistencia</h3>
            <p className="text-xs text-slate-505 mt-1">Inspecciona los reportes escolares del plantel, justifica inasistencias y descarga nóminas de control.</p>
          </div>
          <div className="flex gap-2 w-full lg:w-auto">
            <button
              onClick={handleExportCSV}
              disabled={filteredRecords.length === 0}
              className="flex-1 lg:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold text-xs tracking-wider transition disabled:opacity-40"
            >
              <Download className="w-4 h-4 text-slate-600" />
              DESCARGAR CSV
            </button>
            <button
              onClick={handlePrint}
              disabled={filteredRecords.length === 0}
              className="flex-1 lg:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs tracking-wider transition disabled:opacity-40"
            >
              <Printer className="w-4 h-4 text-slate-300" />
              IMPRIMIR LISTA
            </button>
          </div>
        </div>

        {/* Filters and Inputs table */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          {/* Quick Find Field */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 transform -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar estudiante..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-800 transition"
            />
          </div>

          {/* Date Selector */}
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 transform -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl pl-9 pr-4 py-2.5 text-xs transition cursor-pointer"
            />
          </div>

          {/* Course filter select */}
          <div>
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl px-3 py-2.5 text-xs transition cursor-pointer"
            >
              <option disabled>Curso / Nivel</option>
              {uniqueGrades.map(grade => (
                <option key={grade} value={grade}>{grade === 'Todos' ? 'Todos los Cursos' : grade}</option>
              ))}
            </select>
          </div>

          {/* Attendance State Selector */}
          <div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200 outline-none rounded-xl px-3 py-2.5 text-xs transition cursor-pointer"
            >
              <option value="Todos">Todos los Estados</option>
              <option value="Presente">Presente</option>
              <option value="Atraso">Atrasado</option>
              <option value="Falta">Falta</option>
              <option value="Justificado">Justificado</option>
            </select>
          </div>

        </div>

        {/* Clear all filters fast-button */}
        {(filterDate !== latestDateDefault || filterStatus !== 'Todos' || filterGrade !== 'Todos' || searchTerm !== '') && (
          <div className="flex justify-end mt-3.5">
            <button
              onClick={() => {
                setFilterDate(latestDateDefault);
                setFilterStatus('Todos');
                setFilterGrade('Todos');
                setSearchTerm('');
              }}
              className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 py-1 px-2.5 bg-indigo-50 hover:bg-indigo-100/70 rounded-lg transition"
            >
              <RefreshCw className="w-3 h-3" /> Restaurar Filtros de Hoy
            </button>
          </div>
        )}
      </div>

      {/* 2. Logs Data Table */}
      <div className="bg-white rounded-3xl border border-blue-50 shadow-md overflow-hidden">
        {filteredRecords.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-indigo-50/50 border-b border-blue-50 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                  <th className="py-4 px-5">Estudiante</th>
                  <th className="py-4 px-5">Curso</th>
                  <th className="py-4 px-5 font-mono">Día Clases</th>
                  <th className="py-4 px-5">Reg. Entrada</th>
                  <th className="py-4 px-5">Reg. Salida</th>
                  <th className="py-4 px-5">Estado</th>
                  <th className="py-4 px-5">Anotación / Justificación</th>
                  <th className="py-4 px-5 text-right">Modificaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-50 text-xs">
                {filteredRecords.map((rec) => {
                  const isEditing = editingRecordId === rec.id;
                  // extract HH:MM AM/PM from timestamp or write default
                  let displayTime = '-- : --';
                  try {
                    if (rec.timestamp) {
                      const timePart = rec.timestamp.split('T')[1];
                      if (timePart) {
                        const hms = timePart.substring(0, 5);
                        const hourNum = parseInt(hms.split(':')[0]);
                        const min = hms.split(':')[1];
                        const ampm = hourNum >= 12 ? 'PM' : 'AM';
                        const adjHour = hourNum % 12 || 12;
                        displayTime = `${adjHour}:${min} ${ampm}`;
                      }
                    }
                  } catch {}

                  // extract HH:MM AM/PM from exitTimestamp
                  let displayExitTime = '-- : --';
                  try {
                    if (rec.exitTimestamp) {
                      const timePart = rec.exitTimestamp.split('T')[1];
                      if (timePart) {
                        const hms = timePart.substring(0, 5);
                        const hourNum = parseInt(hms.split(':')[0]);
                        const min = hms.split(':')[1];
                        const ampm = hourNum >= 12 ? 'PM' : 'AM';
                        const adjHour = hourNum % 12 || 12;
                        displayExitTime = `${adjHour}:${min} ${ampm}`;
                      }
                    }
                  } catch {}

                  return (
                    <tr key={rec.id} className="hover:bg-slate-55/40 hover:bg-slate-50/75 transition-colors">
                      {/* Name Student */}
                      <td className="py-4 px-5">
                        <div>
                          <p className="font-bold text-slate-800 capitalize">{rec.studentName.toLowerCase()}</p>
                          <p className="text-[10px] font-mono text-slate-400 mt-0.5">C.I. {rec.studentId}</p>
                        </div>
                      </td>

                      {/* Course */}
                      <td className="py-4 px-5 text-slate-600 font-semibold">{rec.studentGrade}</td>

                      {/* Date */}
                      <td className="py-4 px-5 font-mono text-[11px] text-slate-650">{rec.date}</td>

                      {/* Time code scanned (Entrada) */}
                      <td className="py-4 px-5 text-slate-605">
                        <span className={`font-mono text-[11px] px-2.5 py-0.5 rounded-lg border ${
                          rec.timestamp 
                            ? 'bg-sky-50 text-sky-800 border-sky-150/50' 
                            : 'bg-slate-50 text-slate-350 border-slate-100'
                        }`}>
                          {displayTime}
                        </span>
                      </td>

                      {/* Time code scanned (Salida) */}
                      <td className="py-4 px-5 text-slate-605">
                        <span className={`font-mono text-[11px] px-2.5 py-0.5 rounded-lg border ${
                          rec.exitTimestamp 
                            ? 'bg-amber-50 text-amber-805 text-amber-800 border-amber-100/50' 
                            : 'bg-slate-50 text-slate-355 text-slate-350 border-slate-100'
                        }`}>
                          {displayExitTime}
                        </span>
                      </td>

                      {/* State badge / Editor state */}
                      <td className="py-4 px-5">
                        {isEditing ? (
                          <select
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as AttendanceStatus)}
                            className="bg-white border border-slate-200 text-xs rounded-lg px-2 py-1 outline-none focus:border-cyan-500 font-bold text-slate-800 cursor-pointer"
                          >
                            <option value="Presente">Presente</option>
                            <option value="Atraso">Atrasado</option>
                            <option value="Falta">Falta</option>
                            <option value="Justificado">Justificado</option>
                          </select>
                        ) : (
                          getStatusBadge(rec.status)
                        )}
                      </td>

                      {/* Justifications / notes */}
                      <td className="py-4 px-5 max-w-[200px]">
                        {isEditing ? (
                          <input
                            type="text"
                            placeholder="Escribir motivo..."
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs outline-none focus:border-cyan-500"
                            maxLength={100}
                          />
                        ) : (
                          <p className="text-slate-500 italic max-w-sm truncate text-[11px]">
                            {rec.notes || <span className="text-slate-350">—</span>}
                          </p>
                        )}
                      </td>

                      {/* Editing Actions */}
                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => saveEdit(rec.id)}
                                className="p-1 px-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg text-[10px] font-bold transition flex items-center gap-0.5"
                                title="Guardar"
                              >
                                <Check className="w-3.5 h-3.5 text-emerald-650" /> Guardar
                              </button>
                              <button
                                onClick={() => setEditingRecordId(null)}
                                className="p-1 px-2 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-lg text-[10px] transition"
                              >
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <>
                              {/* Edit triggers inline change */}
                              <button
                                onClick={() => startEdit(rec)}
                                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-700 transition"
                                title="Modificar Justificante"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              
                              {/* Delete record */}
                              {deleteConfirmId === rec.id ? (
                                <div className="flex items-center gap-1 bg-rose-50 border border-rose-200 p-0.5 rounded-lg whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteRecord(rec.id);
                                      setDeleteConfirmId(null);
                                    }}
                                    className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[8px] uppercase rounded transition duration-150 cursor-pointer"
                                    title="Sí, borrar"
                                  >
                                    Sí
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteConfirmId(null)}
                                    className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold text-[8px] uppercase rounded transition duration-150 cursor-pointer"
                                    title="No"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeleteConfirmId(rec.id);
                                  }}
                                  className="p-1 px-1.5 hover:bg-rose-50 rounded-lg text-rose-400 hover:text-rose-650 transition"
                                  title="Borrar Registro"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>

                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-16 text-center bg-slate-50/50">
            <HelpCircle className="w-12 h-12 text-slate-350 mx-auto mb-3" />
            <h4 className="text-sm font-bold text-slate-800">No hay registros cargados</h4>
            <p className="text-xs text-slate-505 mt-1 max-w-md mx-auto">
              No existen registros de asistencia cargados que correspondan a los filtros actuales. Registra asistencia en el módulo escáner para comenzar a ver historial.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
