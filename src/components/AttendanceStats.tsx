/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { Student, AttendanceRecord, DayStats } from '../types';
import { Users, CheckCircle, Clock, AlertTriangle, FileText, CalendarRange } from 'lucide-react';
import { motion } from 'motion/react';

interface AttendanceStatsProps {
  students: Student[];
  attendance: AttendanceRecord[];
}

export default function AttendanceStats({ students, attendance }: AttendanceStatsProps) {
  const activeStudents = useMemo(() => students.filter(s => s.status === 'Activo'), [students]);
  const activeStudentsCount = activeStudents.length;

  // Find unique active records or latest state of students for "today" or "latest active date in records"
  const latestDate = useMemo(() => {
    if (attendance.length === 0) return new Date().toISOString().split('T')[0];
    // sort attendance by date descending, grab latest
    const dates = attendance.map(r => r.date).sort();
    return dates[dates.length - 1];
  }, [attendance]);

  const statsToday = useMemo(() => {
    const dayRecords = attendance.filter(r => r.date === latestDate);
    
    let present = 0;
    let late = 0;
    let absent = 0;
    let justified = 0;

    dayRecords.forEach(r => {
      // confirm student is active currently
      const st = students.find(s => s.id === r.studentId);
      if (!st || st.status !== 'Activo') return;

      if (r.status === 'Presente') present++;
      else if (r.status === 'Atraso') late++;
      else if (r.status === 'Falta') absent++;
      else if (r.status === 'Justificado') justified++;
    });

    // Unregistered students default to "Falta" (or absent) if they are active but didn't scan
    const registeredStudentIds = dayRecords.map(r => r.studentId);
    const unregisteredActiveCount = activeStudents.filter(s => !registeredStudentIds.includes(s.id)).length;
    
    // In our attendance register system, unregistered student on a school day acts as absent/unmarked
    const adjustedAbsent = absent + unregisteredActiveCount;
    const totalRepresented = present + late + adjustedAbsent + justified;
    const attendanceRate = totalRepresented > 0 
      ? Math.round(((present + late) / totalRepresented) * 100) 
      : 100;

    return {
      dateText: latestDate,
      present,
      late,
      absent: adjustedAbsent,
      justified,
      attendanceRate,
      unregistered: unregisteredActiveCount
    };
  }, [attendance, latestDate, students, activeStudents]);

  // Aggregate stats over last 5 distinct record dates
  const weeklyTrendData = useMemo(() => {
    const dates = Array.from(new Set(attendance.map(r => r.date))).sort().slice(-5);
    
    return dates.map(date => {
      const dayRecords = attendance.filter(r => r.date === date);
      let p = 0;
      let l = 0;
      let f = 0;
      let j = 0;

      dayRecords.forEach(r => {
        const student = students.find(s => s.id === r.studentId);
        if (!student || student.status !== 'Activo') return;
        
        if (r.status === 'Presente') p++;
        else if (r.status === 'Atraso') l++;
        else if (r.status === 'Falta') f++;
        else if (r.status === 'Justificado') j++;
      });

      // Include unmarked active students as absent
      const markedIds = dayRecords.map(r => r.studentId);
      const unmarkedCount = activeStudents.filter(s => !markedIds.includes(s.id)).length;
      const totalAbsent = f + unmarkedCount;

      const total = p + l + totalAbsent + j;
      const rate = total > 0 ? Math.round(((p + l) / total) * 100) : 0;

      // format date like "Mon 01" or just "01/06"
      const parts = date.split('-');
      const formattedDate = parts.length === 3 ? `${parts[2]}/${parts[1]}` : date;

      return {
        date,
        formattedDate,
        rate,
        present: p,
        late: l,
        absent: totalAbsent,
        justified: j
      };
    });
  }, [attendance, students, activeStudents]);

  // Status Distribution values for Pie Gauge
  const distributionData = useMemo(() => {
    const total = statsToday.present + statsToday.late + statsToday.absent + statsToday.justified;
    if (total === 0) return [];
    
    return [
      { name: 'Presente', val: statsToday.present, color: 'bg-emerald-500', fill: '#10b981', pct: Math.round((statsToday.present / total) * 100) },
      { name: 'Atrasado', val: statsToday.late, color: 'bg-amber-500', fill: '#f59e0b', pct: Math.round((statsToday.late / total) * 100) },
      { name: 'Falta', val: statsToday.absent, color: 'bg-rose-500', fill: '#f43f5e', pct: Math.round((statsToday.absent / total) * 100) },
      { name: 'Justificado', val: statsToday.justified, color: 'bg-cyan-500', fill: '#06b6d4', pct: Math.round((statsToday.justified / total) * 100) }
    ].filter(d => d.val > 0);
  }, [statsToday]);

  // For nice date rendering
  const formatDateSpanish = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length !== 3) return dateStr;
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      return d.toLocaleDateString('es-EC', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Statistics Bento Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {/* Total Registered */}
        <div className="bg-white p-4 rounded-2xl border border-blue-50/80 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-100/60 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 text-blue-650" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Activos</p>
            <h3 className="text-xl font-bold text-slate-800">{activeStudentsCount}</h3>
          </div>
        </div>

        {/* Attendance Rate */}
        <div className="bg-white p-4 rounded-2xl border border-blue-50/80 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-100/65 text-violet-600 flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5 text-violet-650" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Tasa Asistencia</p>
            <h3 className="text-xl font-bold text-slate-800">{statsToday.attendanceRate}%</h3>
          </div>
        </div>

        {/* Present Counts */}
        <div className="bg-white p-4 rounded-2xl border border-blue-50/80 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100/60 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle className="w-5 h-5 text-emerald-650" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Presentes</p>
            <h3 className="text-xl font-bold text-slate-800">{statsToday.present}</h3>
          </div>
        </div>

        {/* Late Counts */}
        <div className="bg-white p-4 rounded-2xl border border-blue-50/80 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100/60 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5 text-amber-650" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Atrasados</p>
            <h3 className="text-xl font-bold text-slate-800">{statsToday.late}</h3>
          </div>
        </div>

        {/* Absent Counts */}
        <div className="bg-white p-4 rounded-2xl border border-blue-50/80 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-100/60 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-650" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Faltas</p>
            <h3 className="text-xl font-bold text-slate-800">{statsToday.absent}</h3>
          </div>
        </div>

        {/* Justified Counts */}
        <div className="bg-white p-4 rounded-2xl border border-blue-50/80 shadow-md flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-100/60 text-cyan-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-cyan-650" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Justificados</p>
            <h3 className="text-xl font-bold text-slate-800">{statsToday.justified}</h3>
          </div>
        </div>
      </div>

      {/* Date Indicator info banner */}
      <div className="bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-900 rounded-2xl p-4 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-3">
        <div>
          <span className="text-[9px] uppercase tracking-wider font-bold bg-white/20 text-cyan-200 px-2.5 py-0.5 rounded-full">Fecha de Reporte</span>
          <h4 className="text-sm font-semibold mt-1 capitalize">{formatDateSpanish(statsToday.dateText)}</h4>
        </div>
        <div className="text-[11px] text-slate-305 bg-black/30 p-2 rounded-xl border border-white/5 max-w-sm text-center sm:text-right">
          ⚠️ Los estudiantes activos que <span className="font-semibold text-rose-300">no registren escaneo</span> se computan automáticamente como <span className="font-semibold text-rose-300">Faltas</span> para el reporte diario.
        </div>
      </div>

      {/* 2. Visual Charts Row (Highly Polished Responsive SVGs) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Chart A: Attendance Rate Trend (Interactive Curve + Line) */}
        <div className="bg-white p-5 rounded-3xl border border-blue-50 shadow-md flex flex-col justify-between">
          <div>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-violet-100 text-violet-750 uppercase">Rendimiento</span>
            <h4 className="text-sm font-bold text-slate-800 mt-2">Tendencia Semanal de Asistencia</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">Tasa general de estudiantes presentes o atrasados en los últimos 5 días escolares.</p>
          </div>

          {/* SVG Line Graph */}
          {weeklyTrendData.length > 0 ? (
            <div className="h-48 w-full mt-6 relative flex items-end">
              <svg className="w-full h-full" viewBox="0 0 400 150" preserveAspectRatio="none">
                {/* Horizontal grid lines */}
                {[0, 1, 2, 3].map((val) => {
                  const y = 20 + val * 35;
                  const label = 100 - val * 25;
                  return (
                    <g key={val}>
                      <line x1="30" y1={y} x2="390" y2={y} stroke="#f1f5f9" strokeWidth="1.5" strokeDasharray="3,3" />
                      <text x="5" y={y + 4} fill="#94a3b8" className="text-[9px] font-mono font-medium">{label}%</text>
                    </g>
                  );
                })}

                {/* Generate Curved Path points */}
                {(() => {
                  const width = 360;
                  const interval = width / (weeklyTrendData.length - 1 || 1);
                  const points = weeklyTrendData.map((d, idx) => {
                    const x = 35 + idx * interval;
                    // Map 0-100 rate to Y axis (125 represents 0%, 20 represents 100%)
                    const y = 125 - (d.rate / 100) * 105;
                    return { x, y };
                  });

                  // build path
                  let dPath = '';
                  let dArea = 'M 35 125';
                  points.forEach((p, idx) => {
                    if (idx === 0) {
                      dPath += `M ${p.x} ${p.y}`;
                      dArea += ` L ${p.x} ${p.y}`;
                    } else {
                      // Smooth curve calculation or just line
                      dPath += ` L ${p.x} ${p.y}`;
                      dArea += ` L ${p.x} ${p.y}`;
                    }
                  });
                  dArea += ` L ${points[points.length - 1].x} 125 Z`;

                  return (
                    <>
                      {/* Gradient Fill under Curve */}
                      <defs>
                        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#c7d2fe" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <path d={dArea} fill="url(#areaGrad)" />
                      
                      {/* Main Stroke */}
                      <path d={dPath} fill="none" stroke="#4f46e5" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

                      {/* Interactive Circles / Values */}
                      {points.map((p, idx) => {
                        const dayData = weeklyTrendData[idx];
                        return (
                          <g key={idx} className="group cursor-pointer">
                            <circle cx={p.x} cy={p.y} r="5" fill="#ffffff" stroke="#4f46e5" strokeWidth="2.5" className="transition-all duration-200 hover:r-7 hover:fill-indigo-600" />
                            {/* Value tooltip label floating on top */}
                            <rect x={p.x - 16} y={p.y - 24} width="32" height="15" rx="4" fill="#1e1b4b" className="opacity-85" />
                            <text x={p.x} y={p.y - 14} fill="#ffffff" className="text-[8px] font-bold font-sans text-center" textAnchor="middle">{dayData.rate}%</text>
                            
                            {/* Date Label under chart */}
                            <text x={p.x} y="142" fill="#64748b" className="text-[9px] font-semibold" textAnchor="middle">{dayData.formattedDate}</text>
                          </g>
                        );
                      })}
                    </>
                  );
                })()}
              </svg>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-slate-400 text-xs">Sin registros históricos suficientes</div>
          )}
        </div>

        {/* Chart B: Distribution Pie/Donut breakdown of current state */}
        <div className="bg-white p-5 rounded-3xl border border-blue-50 shadow-md flex flex-col justify-between">
          <div>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-cyan-100 text-cyan-750 uppercase">Proporciones</span>
            <h4 className="text-sm font-bold text-slate-800 mt-2">Distribución de Registros Diarios</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">Composición porcentual de los estados de asistencia cargados para el último período.</p>
          </div>

          {distributionData.length > 0 ? (
            <div className="flex flex-col sm:flex-row items-center gap-6 mt-4">
              {/* Pie Ring SVG */}
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  {/* Underlay tracks background ring */}
                  <circle cx="50" cy="50" r="38" stroke="#f1f5f9" strokeWidth="12" fill="transparent" />
                  
                  {/* Dynamic pie segments using strokeDasharray */}
                  {(() => {
                    let cumulativePercentage = 0;
                    const r = 38;
                    const circumference = 2 * Math.PI * r; // ~238.76

                    return distributionData.map((seg, idx) => {
                      const dashArray = `${(seg.pct / 100) * circumference} ${circumference}`;
                      const dashOffset = -((cumulativePercentage / 100) * circumference);
                      cumulativePercentage += seg.pct;

                      return (
                        <circle
                          key={idx}
                          cx="50"
                          cy="50"
                          r={r}
                          stroke={seg.fill}
                          strokeWidth="12"
                          strokeDasharray={dashArray}
                          strokeDashoffset={dashOffset}
                          fill="transparent"
                          strokeLinecap={seg.pct === 100 ? 'butt' : 'round'}
                          className="transition-all duration-300 hover:stroke-[14px]"
                          title={`${seg.name}: ${seg.pct}%`}
                        />
                      );
                    });
                  })()}
                </svg>

                {/* Inner label for Core stats summary */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[20px] font-extrabold text-slate-850 leading-none">{statsToday.attendanceRate}%</span>
                  <span className="text-[8px] text-slate-450 uppercase font-bold tracking-wider mt-0.5">Asistió hoy</span>
                </div>
              </div>

              {/* Legends Table Grid */}
              <div className="flex-1 space-y-2.5 w-full">
                {distributionData.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs border-b border-stone-50 pb-1.5 last:border-0 last:pb-0">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                      <span className="font-semibold text-slate-700">{item.name}</span>
                    </div>
                    <div className="font-mono text-slate-500 font-medium">
                      {item.val} est. <span className="font-bold text-slate-800 ml-1">({item.pct}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-40 flex items-center justify-center text-slate-400 text-xs">Sin información cargada para esta fecha.</div>
          )}
        </div>

      </div>

    </div>
  );
}
