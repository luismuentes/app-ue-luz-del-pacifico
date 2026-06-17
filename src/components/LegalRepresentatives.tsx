/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Student } from '../types';
import { 
  FolderIcon, 
  Search, 
  Trash2, 
  Edit, 
  User, 
  IdCard, 
  Plus, 
  Phone, 
  Mail, 
  Check, 
  X, 
  FileSpreadsheet, 
  FolderPlus, 
  UserCheck2,
  FolderOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LegalRepresentativesProps {
  students: Student[];
  onUpdateStudents: (updated: Student[]) => void;
  onSetAlert: (msg: { type: 'success' | 'warn' | 'info'; title: string; desc: string } | null) => void;
}

export default function LegalRepresentatives({ students, onUpdateStudents, onSetAlert }: LegalRepresentativesProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [repName, setRepName] = useState('');
  const [repId, setRepId] = useState('');
  const [repPhone, setRepPhone] = useState('');
  const [repEmail, setRepEmail] = useState('');

  // Filter students
  const filteredStudents = students.filter(student => {
    const searchLower = searchTerm.toLowerCase();
    return (
      student.name.toLowerCase().includes(searchLower) ||
      student.id.includes(searchTerm) ||
      (student.representative && student.representative.toLowerCase().includes(searchLower)) ||
      (student.representativeId && student.representativeId.includes(searchTerm))
    );
  });

  const handleStartEdit = (student: Student) => {
    setEditingStudentId(student.id);
    setRepName(student.representative || '');
    setRepId(student.representativeId || '');
    setRepPhone(student.phone || '');
    setRepEmail(student.email || '');
  };

  const handleCancelEdit = () => {
    setEditingStudentId(null);
  };

  const handleSaveEdit = (studentId: string) => {
    const updated = students.map(st => {
      if (st.id === studentId) {
        return {
          ...st,
          representative: repName.trim(),
          representativeId: repId.trim().replace(/[^0-9]/g, ''), // clean id card numbers
          phone: repPhone.trim(),
          email: repEmail.trim()
        };
      }
      return st;
    });

    onUpdateStudents(updated);
    setEditingStudentId(null);

    onSetAlert({
      type: 'success',
      title: 'Representante Vinculado',
      desc: 'Los datos del representante legal se actualizaron de forma permanente.'
    });
    setTimeout(() => onSetAlert(null), 3500);
  };

  const handleRemoveRepresentative = (studentId: string, studentName: string) => {
    if (confirm(`¿Estás seguro de desvincular el representante de ${studentName}?`)) {
      const updated = students.map(st => {
        if (st.id === studentId) {
          return {
            ...st,
            representative: '',
            representativeId: ''
          };
        }
        return st;
      });

      onUpdateStudents(updated);
      onSetAlert({
        type: 'warn',
        title: 'Representante Desvinculado',
        desc: `Se ha retirado el representante de ${studentName}.`
      });
      setTimeout(() => onSetAlert(null), 3500);
    }
  };

  // Export representatives to CSV
  const handleExportCSV = () => {
    if (students.length === 0) return;
    const headers = 'Identificación Alumno,Nombres Alumno,Representante Legal,Identidad Representante,Celular de Contacto,Correo Electrónico\n';
    const rows = students.map(st => {
      return `"${st.id}","${st.name}","${st.representative || ''}","${st.representativeId || ''}","${st.phone || ''}","${st.email || ''}"`;
    }).join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Directorio_Representantes_Legales_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md overflow-hidden p-6">
      
      {/* Header section with specific Folder Aesthetics */}
      <div className="border-b border-slate-100 pb-5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center text-white shadow-md shadow-amber-100">
            <FolderOpen className="w-6 h-6 animate-[pulse_3s_infinite]" />
          </div>
          <div>
            <h2 className="text-base font-black uppercase text-slate-800 tracking-wide font-display">
              Carpeta de Representantes Legales
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Fichas de contacto firmadas y asociadas por cada estudiante
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 border border-amber-200 hover:bg-amber-50 text-amber-800 font-bold text-xs rounded-xl transition-all cursor-pointer shadow-sm active:scale-95"
            title="Exportar directorio de representantes a formato CSV"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-600" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Database Quick Specifications Information Folder */}
      <div className="mb-6 bg-slate-50 border border-slate-200/60 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4 text-xs text-slate-600">
        <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0 text-amber-700">
          <User className="w-4 h-4" />
        </div>
        <div className="leading-relaxed">
          <p className="font-bold text-slate-700 text-[11px] uppercase tracking-wider">Especificaciones del Archivo de Representantes</p>
          <p className="text-slate-500 mt-0.5 text-[11px]">
            Los datos se vinculan con el Directorio Estudiantil usando la <span className="font-black text-slate-700">Identidad (Cédula)</span> del alumno como clave. Puedes rellenar los datos manualmente editando cada entrada abajo.
          </p>
        </div>
      </div>

      {/* Search Bar & Grid count */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between mb-5">
        <div className="relative w-full sm:max-w-xs">
          <input
            type="text"
            placeholder="Buscar por alumno, cédula o representante..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 rounded-xl py-2 pl-9 pr-4 text-xs text-slate-800 font-semibold transition"
          />
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-3.5 h-3.5" />
          </div>
        </div>
        <p className="text-[10px] text-slate-400 font-mono font-bold shrink-0 bg-slate-100 p-1.5 px-3 rounded-lg border border-slate-150">
          Resultados: {filteredStudents.length} / {students.length} Estudiantes
        </p>
      </div>

      {/* Manila Filing Folders Grid / Table Card lists */}
      {filteredStudents.length === 0 ? (
        <div className="p-12 text-center text-slate-400 rounded-3xl border border-dashed border-slate-200 bg-slate-50/30">
          <FolderIcon className="w-12 h-12 mx-auto text-slate-300 animate-pulse mb-3" />
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">No se encontraron carpetas</p>
          <p className="text-[10px] text-slate-400 mt-1">Modifica tu consulta de búsqueda o agrega alumnos desde el directorio.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStudents.map((st) => {
            const isEditing = editingStudentId === st.id;
            const hasRep = !!(st.representative && st.representativeId);

            return (
              <motion.div
                key={st.id}
                layout
                className={`border rounded-2xl relative overflow-hidden transition-all duration-300 flex flex-col justify-between shadow-sm hover:shadow-md ${
                  isEditing 
                    ? 'border-amber-400 ring-2 ring-amber-100 bg-amber-50/10' 
                    : hasRep 
                    ? 'border-slate-200 bg-white hover:border-amber-300' 
                    : 'border-dashed border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                {/* Manila Folder Styling Top Header Tag */}
                <div className={`h-1.5 ${isEditing ? 'bg-amber-500' : hasRep ? 'bg-amber-500/85' : 'bg-slate-300'}`} />
                
                {/* Body Content */}
                <div className="p-4.5 flex-1 flex flex-col justify-between">
                  <div>
                    {/* Student Mini Section */}
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="text-[8.5px] font-bold text-slate-400 uppercase tracking-widest font-mono">Estudiante</span>
                        <h4 className="text-xs font-bold text-slate-900 leading-tight">{st.name}</h4>
                        <p className="text-[9.5px] font-mono font-medium text-slate-500 mt-0.5">
                          C.I: {st.id} · {st.grade}
                        </p>
                      </div>
                      
                      <span className={`text-[8.5px] font-bold px-1.5 py-0.5 rounded ${
                        st.shift === 'Matutina' ? 'bg-cyan-50 text-cyan-700' : 
                        st.shift === 'Vespertina' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {st.shift}
                      </span>
                    </div>

                    <div className="border-t border-slate-100 my-2.5" />

                    {/* Representative Information Display or Editable Area */}
                    {isEditing ? (
                      <div className="space-y-2 text-left animate-fadeIn">
                        <span className="text-[8.5px] font-bold text-amber-700 uppercase tracking-widest font-mono">Vinculación de Tutor</span>
                        
                        <div>
                          <label className="text-[8.5px] uppercase font-bold text-slate-500 block">Nombres del Tutor</label>
                          <input
                            type="text"
                            value={repName || ''}
                            onChange={(e) => setRepName(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 mt-1 py-1 px-2 text-xs rounded-lg focus:outline-none focus:border-amber-500 font-semibold"
                            placeholder="Ej. Juan Pérez"
                          />
                        </div>

                        <div>
                          <label className="text-[8.5px] uppercase font-bold text-slate-500 block">Cédula del Tutor</label>
                          <input
                            type="text"
                            maxLength={10}
                            value={repId || ''}
                            onChange={(e) => setRepId(e.target.value.replace(/[^0-9]/g, ''))}
                            className="w-full bg-slate-50 border border-slate-200 mt-1 py-1 px-2 text-xs font-mono rounded-lg focus:outline-none focus:border-amber-500"
                            placeholder="Ej. 1312345678"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[8.5px] uppercase font-bold text-slate-500 block">Celular</label>
                            <input
                              type="text"
                              value={repPhone || ''}
                              onChange={(e) => setRepPhone(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 mt-1 py-1 px-2 text-xs rounded-lg focus:outline-none focus:border-amber-500"
                              placeholder="Ej. 0987654321"
                            />
                          </div>

                          <div>
                            <label className="text-[8.5px] uppercase font-bold text-slate-500 block">Correo</label>
                            <input
                              type="email"
                              value={repEmail || ''}
                              onChange={(e) => setRepEmail(e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 mt-1 py-1 px-2 text-xs rounded-lg focus:outline-none focus:border-amber-500"
                              placeholder="Ej. tutor@mail.com"
                            />
                          </div>
                        </div>
                      </div>
                    ) : hasRep ? (
                      <div className="space-y-1.5 text-xs text-slate-700 animate-fadeIn">
                        <span className="text-[8.5px] font-bold text-amber-700 uppercase tracking-widest font-mono">Tutor Legal</span>
                        
                        <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px]">
                          <User className="w-3.5 h-3.5 text-slate-450 shrink-0" />
                          <span>{st.representative}</span>
                        </div>

                        <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 font-mono">
                          <IdCard className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>C.I: {st.representativeId}</span>
                        </div>

                        {st.phone && (
                          <div className="flex items-center gap-1.5 text-[10.5px] text-slate-550">
                            <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>Celular: {st.phone}</span>
                          </div>
                        )}

                        {st.email && (
                          <div className="flex items-center gap-1.5 text-[10.5px] text-slate-550 truncate">
                            <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="truncate" title={st.email}>{st.email}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="py-4 text-center rounded-xl bg-slate-50/50 border border-slate-100 flex flex-col items-center justify-center text-slate-450">
                        <UserCheck2 className="w-7 h-7 text-slate-300 animate-pulse mb-1.5" />
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Falta Tutor Legal</span>
                        <p className="text-[9px] text-slate-400 mt-0.5 leading-tight">Presiona editar para vincular su representante.</p>
                      </div>
                    )}
                  </div>

                  {/* Actions Drawer */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-1.5">
                    {isEditing ? (
                      <>
                        <button
                          type="button"
                          onClick={handleCancelEdit}
                          className="px-2.5 py-1 text-[10px] font-bold border border-slate-305 hover:bg-slate-100 text-slate-600 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          <span>Cancelar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(st.id)}
                          className="px-3 py-1 text-[10px] font-black bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                        >
                          <Check className="w-3 h-3" />
                          <span>Girar Datos</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(st)}
                          className="p-1.5 hover:bg-slate-100 text-slate-500 hover:text-slate-800 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-[10px] font-semibold"
                          title="Vincular / Modificar Representante Legal"
                        >
                          <Edit className="w-3.5 h-3.5 text-slate-400" />
                          <span>Editar</span>
                        </button>
                        {hasRep && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRepresentative(st.id, st.name)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition-all cursor-pointer"
                            title="Quitar Representante"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>

                </div>
              </motion.div>
            );
          })}
        </div>
      )}

    </div>
  );
}
