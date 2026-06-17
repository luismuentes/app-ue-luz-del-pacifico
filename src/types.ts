/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Student {
  id: string; // ID Card (Cédula) or internal code
  name: string;
  grade: string;
  shift: 'Matutina' | 'Vespertina' | 'Nocturna';
  phone: string;
  status: 'Activo' | 'Inactivo';
  createdAt: string;
  representative?: string;
  representativeId?: string;
  parallel?: string;
  email?: string;
  gender?: string;
  parametros?: string;
  urlDoGet?: string;
  urlQR?: string;
}

export type AttendanceStatus = 'Presente' | 'Atraso' | 'Falta' | 'Justificado';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  timestamp: string; // ISO date-time
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  notes?: string;
  exitTimestamp?: string; // ISO date-time of student check-out / exit
}

export interface DayStats {
  date: string;
  Presente: number;
  Atraso: number;
  Falta: number;
  Justificado: number;
}
