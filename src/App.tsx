/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Student, AttendanceRecord, AttendanceStatus } from './types';
import { INITIAL_STUDENTS, generateMockAttendance } from './mockData';
import { db, ensureAuthenticated, handleFirestoreError, OperationType } from './lib/firebase';
import { collection, onSnapshot, setDoc, doc, deleteDoc, getDocs } from 'firebase/firestore';
import QRScanner from './components/QRScanner';
import StudentList from './components/StudentList';
import AttendanceStats from './components/AttendanceStats';
import AttendanceLogs from './components/AttendanceLogs';
import CredentialCard from './components/CredentialCard';
import AndroidInstaller from './components/AndroidInstaller';
import PrintAttendanceModal from './components/PrintAttendanceModal';
import { 
  Compass, 
  MapPin, 
  Clock, 
  Users, 
  ListTodo, 
  TrendingUp, 
  Download, 
  Upload, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  Volume2, 
  FileJson,
  X,
  Sparkles,
  Info,
  LogIn,
  Fingerprint,
  ShieldCheck,
  UserCheck,
  LogOut,
  ChevronDown,
  Edit2,
  QrCode,
  Scan,
  Smartphone,
  Printer,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  initSheetsAuth, 
  signInWithGoogleSheets, 
  logoutGoogleSheets, 
  logTeacherLoginToSheets, 
  logStudentAttendanceToSheets, 
  logStudentExitToSheets,
  batchSyncAttendanceToSheets,
  SPREADSHEET_ID
} from './lib/sheetsService';

const RESPONSIBLE_MAPPING = [
  { name: "Evelyn Yelisalopez Delgado", code: "UE001" },
  { name: "Johnny Javier Delgado Chila", code: "UE002" },
  { name: "Karen Yaritza Meromero", code: "UE003" },
  { name: "Kelly Yulexy Hernandez Mero", code: "UE004" },
  { name: "Rosana Jennifer Medina Franco", code: "UE005" },
  { name: "Miriam Consuelo Garcia Medranda", code: "UE006" },
  { name: "Luis Gustavo Buentes Fano", code: "UE007" },
  { name: "Alexandra Xiomara Huentes", code: "UE008" },
  { name: "Rivera Palma Christopher Adrian", code: "UE009" },
  { name: "Genesis Andreina Sarjentales Marin", code: "UE010" }
];

const RESPONSIBLE_LIST = RESPONSIBLE_MAPPING.map(r => r.name);
const CODES_LIST = RESPONSIBLE_MAPPING.map(r => r.code);

export default function App() {
  // Collapsible configuration for secondary reports and statistics
  const [showSecondaryMetrics, setShowSecondaryMetrics] = useState(false);
  const [isInstallerOpen, setIsInstallerOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  
  // Base State Loaded from Local Storage
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  
  // Real-time Clock State
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  
  // UI helpers
  const [selectedCredentialStudent, setSelectedCredentialStudent] = useState<Student | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [alertMessage, setAlertMessage] = useState<{ type: 'success' | 'warn' | 'info'; title: string; desc: string } | null>(null);
  const [isBackupPanelOpen, setIsBackupPanelOpen] = useState(false);

  // Operator Session State (with persisted session)
  const [session, setSession] = useState<{ name: string; idCard: string } | null>(() => {
    const saved = localStorage.getItem('ue_luz_session');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });
  
  const [loginName, setLoginName] = useState('');
  const [customLoginName, setCustomLoginName] = useState('');
  const [loginIdCard, setLoginIdCard] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isEditingNameModalOpen, setIsEditingNameModalOpen] = useState(false);
  const [editSessionName, setEditSessionName] = useState('');
  const [deletingRecordId, setDeletingRecordId] = useState<string | null>(null);

  // Google Sheets state variables
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // Scanning modal and simulation feedback modals
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [showScanSuccessModal, setShowScanSuccessModal] = useState<{ nombre: string; curso: string; id: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = loginName === 'otro' ? customLoginName : loginName;
    const cleanName = finalName.trim();
    const cleanId = loginIdCard.trim().toUpperCase();

    if (cleanName.length < 3) {
      setLoginError('Por favor seleccione o ingrese su nombre y apellido completo (mínimo 3 caracteres).');
      return;
    }

    if (!cleanId) {
      setLoginError('Por favor seleccione su código de acceso.');
      return;
    }

    // Automatización: Vincular automáticamente a Google Sheets en segundo plano o mediante popup directo
    let currentToken = googleToken;
    if (!currentToken) {
      setIsGoogleLoading(true);
      try {
        const res = await signInWithGoogleSheets();
        if (res) {
          setGoogleUser(res.user);
          setGoogleToken(res.accessToken);
          currentToken = res.accessToken;
        }
      } catch (err: any) {
        console.error("Autenticación de Google omitida o fallida:", err);
      } finally {
        setIsGoogleLoading(false);
      }
    }

    const newSession = { name: cleanName, idCard: cleanId };
    setSession(newSession);
    localStorage.setItem('ue_luz_session', JSON.stringify(newSession));
    setLoginError('');

    if (currentToken) {
      const ok = await logTeacherLoginToSheets(cleanName, cleanId);
      if (ok) {
        setAlertMessage({
          type: 'success',
          title: 'Ingreso Registrado con Éxito',
          desc: `¡Bienvenido(a) ${cleanName.split(' ')[0]}! Su ingreso ha sido firmado en su carpeta de Google Drive / Sheets.`
        });
      } else {
        setAlertMessage({
          type: 'success',
          title: 'Acceso Local Concedido',
          desc: `¡Bienvenido(a) ${cleanName.split(' ')[0]}! Sesión local iniciada exitosamente.`
        });
      }
    } else {
      setAlertMessage({
        type: 'success',
        title: 'Acceso Local Concedido',
        desc: `¡Bienvenido(a) ${cleanName.split(' ')[0]}! Sesión iniciada localmente.`
      });
    }

    setTimeout(() => setAlertMessage(null), 5500);
  };

  const handleLogout = () => {
    localStorage.removeItem('ue_luz_session');
    setSession(null);
    setLoginName('');
    setLoginIdCard('');
    setLoginError('');
    
    // Completely sign out/clear Google Sheets credentials
    logoutGoogleSheets().then(() => {
      setGoogleUser(null);
      setGoogleToken(null);
    }).catch(err => {
      console.error("Error signing out of Google Sheets on logout:", err);
      setGoogleUser(null);
      setGoogleToken(null);
    });

    setAlertMessage({
      type: 'info',
      title: 'Sesión Finalizada',
      desc: 'Ha cerrado sesión correctamente. Sus credenciales han sido retiradas de este turno.'
    });
    setTimeout(() => setAlertMessage(null), 3500);
  };

  const handleUpdateSessionName = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = editSessionName.trim();
    if (cleanName.length < 3) {
      alert('Por favor ingrese su nombre y apellido completo (mínimo 3 caracteres).');
      return;
    }
    
    if (session) {
      const updatedSession = { ...session, name: cleanName };
      setSession(updatedSession);
      localStorage.setItem('ue_luz_session', JSON.stringify(updatedSession));
      setIsEditingNameModalOpen(false);
      
      let sheetsSuccessMsg = '';
      if (googleToken) {
        setIsGoogleLoading(true);
        const ok = await logTeacherLoginToSheets(cleanName, session.idCard);
        setIsGoogleLoading(false);
        if (ok) {
          sheetsSuccessMsg = ' Y se ha sincronizado la corrección con Google Sheets.';
        }
      }
      
      setAlertMessage({
        type: 'success',
        title: 'Nombre Corregido y Registrado',
        desc: `¡Nombre actualizado a "${cleanName}" con éxito!${sheetsSuccessMsg}`
      });
      setTimeout(() => setAlertMessage(null), 5500);
    }
  };

  // Load, seed and synchronize database with Firestore in real-time
  useEffect(() => {
    let unsubStudents: (() => void) | null = null;
    let unsubAttendance: (() => void) | null = null;

    const setupSync = async () => {
      await ensureAuthenticated();

      // Read local storage first as local cache backup
      const storedStudents = localStorage.getItem('ue_luz_students');
      const storedAttendance = localStorage.getItem('ue_luz_attendance');

      let localSt: Student[] = [];
      let localAt: AttendanceRecord[] = [];
      try {
        if (storedStudents) localSt = JSON.parse(storedStudents);
      } catch {}
      try {
        if (storedAttendance) localAt = JSON.parse(storedAttendance);
      } catch {}

      if (localSt.length === 0) {
        localSt = INITIAL_STUDENTS;
        localStorage.setItem('ue_luz_students', JSON.stringify(INITIAL_STUDENTS));
      }
      if (localAt.length === 0) {
        localAt = generateMockAttendance(localSt);
        localStorage.setItem('ue_luz_attendance', JSON.stringify(localAt));
      }

      // Check if Firestore has students or is empty
      const studentsColl = collection(db, 'students');
      try {
        const studentDocs = await getDocs(studentsColl);
        if (studentDocs.empty) {
          console.log("Firestore empty. Migrating/seeding local data to Firestore...");
          // Seed students
          for (const s of localSt) {
            await setDoc(doc(db, 'students', s.id), s);
          }
          // Seed attendance
          for (const a of localAt) {
            await setDoc(doc(db, 'attendance', a.id), a);
          }
          console.log("Firestore seeding successfully completed!");
        }
      } catch (err) {
        console.error("Error checking/seeding Firestore:", err);
      }

      // Initialize local states with our best backup data so it renders immediately
      setStudents(localSt);
      setAttendance(localAt);

      // Subscribe to real-time additions/modifications/deletions of Students
      try {
        unsubStudents = onSnapshot(collection(db, 'students'), (snapshot) => {
          const list: Student[] = [];
          snapshot.forEach((doc) => {
            list.push(doc.data() as Student);
          });
          if (list.length > 0) {
            setStudents(list);
            localStorage.setItem('ue_luz_students', JSON.stringify(list));
          } else {
            // If the server collection is literally empty (user did wipe), let's align
            setStudents([]);
            localStorage.setItem('ue_luz_students', JSON.stringify([]));
          }
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, 'students');
        });
      } catch (e) {
        console.error("Students listener setup failed:", e);
      }

      // Subscribe to real-time additions/modifications/deletions of Attendance logs
      try {
        unsubAttendance = onSnapshot(collection(db, 'attendance'), (snapshot) => {
          const list: AttendanceRecord[] = [];
          snapshot.forEach((doc) => {
            list.push(doc.data() as AttendanceRecord);
          });
          setAttendance(list);
          localStorage.setItem('ue_luz_attendance', JSON.stringify(list));
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, 'attendance');
        });
      } catch (e) {
        console.error("Attendance listener setup failed:", e);
      }
    };

    setupSync();

    return () => {
      if (unsubStudents) unsubStudents();
      if (unsubAttendance) unsubAttendance();
    };
  }, []);

  // Update clock every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync Google Sheets Auth State
  useEffect(() => {
    const unsub = initSheetsAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => unsub();
  }, []);

  const handleConnectGoogleSheets = async () => {
    setIsGoogleLoading(true);
    try {
      const res = await signInWithGoogleSheets();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        setAlertMessage({
          type: 'success',
          title: 'Google Sheets Conectado',
          desc: 'Se ha establecido el enlace con la hoja de cálculo de asistencia.'
        });
        
        // Log access immediately if there is an active session
        const savedSession = localStorage.getItem('ue_luz_session');
        if (savedSession) {
          try {
            const parsed = JSON.parse(savedSession);
            await logTeacherLoginToSheets(parsed.name, parsed.idCard);
          } catch (e) {
            console.error(e);
          }
        } else if (session) {
          await logTeacherLoginToSheets(session.name, session.idCard);
        }
        
        setTimeout(() => setAlertMessage(null), 5000);
      }
    } catch (err: any) {
      setAlertMessage({
        type: 'warn',
        title: 'Error de Conexión',
        desc: err.message || 'No se pudo conectar con Google Sheets.'
      });
      setTimeout(() => setAlertMessage(null), 4000);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleDisconnectGoogleSheets = async () => {
    setIsGoogleLoading(true);
    try {
      await logoutGoogleSheets();
      setGoogleUser(null);
      setGoogleToken(null);
      setAlertMessage({
        type: 'info',
        title: 'Google Sheets Desconectado',
        desc: 'Se ha cerrado la sesión de Google Sheets de forma segura.'
      });
      setTimeout(() => setAlertMessage(null), 3500);
    } catch (e) {
      console.error(e);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // Sync state helpers to localStorage and Firestore
  const saveStudentsToStorage = async (updatedStudents: Student[]) => {
    const currentIds = students.map(s => s.id);
    const updatedIds = updatedStudents.map(s => s.id);
    const deletedIds = currentIds.filter(id => !updatedIds.includes(id));

    // Optimize: only write new or modified student documents to Firestore to preserve daily write quota
    const changedOrNew = updatedStudents.filter(s => {
      const existing = students.find(curr => curr.id === s.id);
      if (!existing) return true; // Newly added student
      return JSON.stringify(existing) !== JSON.stringify(s); // Modified student fields
    });

    setStudents(updatedStudents);
    localStorage.setItem('ue_luz_students', JSON.stringify(updatedStudents));

    try {
      for (const id of deletedIds) {
        await deleteDoc(doc(db, 'students', id));
      }
      for (const s of changedOrNew) {
        await setDoc(doc(db, 'students', s.id), s);
      }
    } catch (error) {
      console.error("Error syncing student mutation to Firestore:", error);
    }
  };

  const saveAttendanceToStorage = async (updatedAttendance: AttendanceRecord[]) => {
    const currentIds = attendance.map(r => r.id);
    const updatedIds = updatedAttendance.map(r => r.id);
    const deletedIds = currentIds.filter(id => !updatedIds.includes(id));

    // Optimize: only write the single updated/new record instead of overwriting all records
    const changedOrNew = updatedAttendance.filter(r => {
      const existing = attendance.find(curr => curr.id === r.id);
      if (!existing) return true; // New log
      return JSON.stringify(existing) !== JSON.stringify(r); // Updated log (e.g. registration of exits, or manual correction)
    });

    setAttendance(updatedAttendance);
    localStorage.setItem('ue_luz_attendance', JSON.stringify(updatedAttendance));

    try {
      for (const id of deletedIds) {
        await deleteDoc(doc(db, 'attendance', id));
      }
      for (const r of changedOrNew) {
        await setDoc(doc(db, 'attendance', r.id), r);
      }
    } catch (error) {
      console.error("Error syncing attendance mutation to Firestore:", error);
    }
  };

  // Student list mutations
  const handleAddStudent = (newStudent: Omit<Student, 'createdAt'>) => {
    const created: Student = {
      ...newStudent,
      createdAt: new Date().toISOString()
    };
    const updated = [...students, created];
    saveStudentsToStorage(updated);
    
    setAlertMessage({
      type: 'success',
      title: 'Estudiante Registrado',
      desc: `Se agregó correctamente a "${newStudent.name}" en el directorio.`
    });
    setTimeout(() => setAlertMessage(null), 4000);
  };

  const handleUpdateStudent = (updatedStudent: Student) => {
    const updated = students.map(s => s.id === updatedStudent.id ? updatedStudent : s);
    saveStudentsToStorage(updated);

    // If student status is inativated, we don't alter their historical logs
    setAlertMessage({
      type: 'success',
      title: 'Datos Actualizados',
      desc: `Ficha de "${updatedStudent.name}" guardada con éxito.`
    });
    setTimeout(() => setAlertMessage(null), 3000);
  };

  const handleDeleteStudent = (id: string) => {
    const updatedSt = students.filter(s => s.id !== id);
    const updatedAt = attendance.filter(r => r.studentId !== id);
    saveStudentsToStorage(updatedSt);
    saveAttendanceToStorage(updatedAt);

    setAlertMessage({
      type: 'warn',
      title: 'Estudiante Removido',
      desc: 'El alumno y todos sus registros de asistencia acumulados fueron borrados.'
    });
    setTimeout(() => setAlertMessage(null), 3500);
  };

  const handleWipeAllStudents = () => {
    if (confirm('⚠️ ¿Estás COMPLETAMENTE seguro de limpiar todos los datos del estudiante? Esto borrará permanentemente todo el directorio de alumnos y sus historiales de asistencia.')) {
      saveStudentsToStorage([]);
      saveAttendanceToStorage([]);
      setAlertMessage({
        type: 'warn',
        title: 'Datos del Estudiante Limpiados',
        desc: 'Se han eliminado por completo todos los datos de la base de los estudiantes del plantel.'
      });
      setTimeout(() => setAlertMessage(null), 4000);
    }
  };

  // Attendance record mutations
  const handleUpdateRecord = (id: string, updatedRecord: Partial<AttendanceRecord>) => {
    const updated = attendance.map(rec => {
      if (rec.id === id) {
        return { ...rec, ...updatedRecord };
      }
      return rec;
    });
    saveAttendanceToStorage(updated);
  };

  const handleDeleteRecord = (id: string) => {
    const updated = attendance.filter(rec => rec.id !== id);
    saveAttendanceToStorage(updated);
  };

  // Ecuador Timezone logic for stats calculation (YYYY-MM-DD)
  const ecuadorDateStr = useMemo(() => {
    const now = new Date();
    return now.toISOString().split('T')[0];
  }, [currentTime]);

  const statsToday = useMemo(() => {
    const dayRecords = attendance.filter(r => r.date === ecuadorDateStr);
    const activeStudents = students.filter(s => s.status === 'Activo');
    
    let present = 0;
    let late = 0;
    let absent = 0;
    let justified = 0;

    dayRecords.forEach(r => {
      const st = students.find(s => s.id === r.studentId);
      if (!st || st.status !== 'Activo') return;

      if (r.status === 'Presente') present++;
      else if (r.status === 'Atraso') late++;
      else if (r.status === 'Falta') absent++;
      else if (r.status === 'Justificado') justified++;
    });

    // Active students who have not scanned are considered "Falta" (absent)
    const scannedStudentIds = dayRecords.map(r => r.studentId);
    const unregisteredActiveCount = activeStudents.filter(s => !scannedStudentIds.includes(s.id)).length;
    
    const adjustedAbsent = absent + unregisteredActiveCount;

    return {
      total: activeStudents.length,
      present,
      late,
      absent: adjustedAbsent,
      justified,
    };
  }, [attendance, students, ecuadorDateStr]);

  const recentAttendanceFeed = useMemo(() => {
    // Sort attendance chronologically descending, take top 8
    const sorted = [...attendance].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return sorted.slice(0, 8).map(record => {
      const student = students.find(s => s.id === record.studentId);
      return {
        id: record.id,
        nombre: student ? student.name : 'Estudiante de Prueba',
        curso: student ? student.grade : 'Décimo EGB',
        estado: record.status === 'Atraso' ? 'Atrasado' : record.status === 'Falta' ? 'Ausente' : record.status,
        timestamp: record.timestamp
      };
    });
  }, [attendance, students]);

  // SCANNED CODE TRIGGER ACTION
  const handleScanQRCode = (codeText: string, mode: 'Entrada' | 'Salida' = 'Entrada') => {
    // 1. Locate student
    const student = students.find(s => s.id === codeText.trim() || s.id.toLowerCase() === codeText.trim().toLowerCase());

    if (!student) {
      setAlertMessage({
        type: 'warn',
        title: 'Código No Reconocido',
        desc: `La identificación "${codeText}" no corresponde a ningún alumno en la base de datos.`
      });
      return;
    }

    // 2. Check if locked / inactive
    if (student.status === 'Inactivo') {
      setAlertMessage({
        type: 'warn',
        title: 'Estudiante Inactivo',
        desc: `"${student.name}" se encuentra matriculado como INACTIVO. Consulta con secretaría del plantel.`
      });
      return;
    }

    const ecuadorDateStr = currentTime.toISOString().split('T')[0];
    const alreadyRegistered = attendance.find(r => r.studentId === student.id && r.date === ecuadorDateStr);

    // Use the explicitly selected scanner mode (Entrada vs Salida) as requested by the user
    const targetAction: 'Entrada' | 'Salida' = mode;

    if (targetAction === 'Entrada') {
      // --- REGISTRO DE ENTRADA ---
      const isReScan = !!(alreadyRegistered && alreadyRegistered.timestamp);

      const currentHour = currentTime.getHours();
      const currentMinute = currentTime.getMinutes();
      const timeInMinutes = currentHour * 60 + currentMinute;

      let autoStatus: AttendanceStatus = 'Presente';
      let labelNotes = '';

      if (student.shift === 'Matutina') {
        if (timeInMinutes > 7 * 60 + 45) {
          autoStatus = 'Atraso';
          labelNotes = 'Ingreso tardío registrado en portería.';
        }
      } else if (student.shift === 'Vespertina') {
        if (timeInMinutes > 13 * 60 + 5) {
          autoStatus = 'Atraso';
          labelNotes = 'Ingreso tardío vespertino.';
        }
      } else if (student.shift === 'Nocturna') {
        if (timeInMinutes > 18 * 60 + 35) {
          autoStatus = 'Atraso';
          labelNotes = 'Ingreso nocturno retrasado.';
        }
      }

      if (isReScan) {
        labelNotes = labelNotes ? `${labelNotes} (Re-escaneo)` : 'Entrada registrada nuevamente.';
      }

      if (alreadyRegistered) {
        // Exists, update entry time
        const updated = attendance.map(rec => {
          if (rec.id === alreadyRegistered.id) {
            return {
              ...rec,
              timestamp: currentTime.toISOString(),
              status: autoStatus,
              notes: labelNotes || undefined
            };
          }
          return rec;
        });
        saveAttendanceToStorage(updated);
      } else {
        const newRecord: AttendanceRecord = {
          id: `${student.id}-${ecuadorDateStr}-${Date.now()}`,
          studentId: student.id,
          timestamp: currentTime.toISOString(),
          date: ecuadorDateStr,
          status: autoStatus,
          notes: labelNotes || undefined
        };
        saveAttendanceToStorage([...attendance, newRecord]);
      }

      const statusFriendly = autoStatus === 'Atraso' ? 'Atrasado' : autoStatus;
      const titleMsg = isReScan ? 'Entrada Actualizada' : (autoStatus === 'Presente' ? 'Entrada Registrada' : 'Ingreso Atrasado');
      const descMsg = isReScan 
        ? `¡Hola ${student.name.split(' ')[0]}! Has vuelto a registrar tu entrada a las ${currentTime.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}. (Marcado como ${statusFriendly}).`
        : `¡Hola ${student.name.split(' ')[0]}! Has sido marcado como 【${statusFriendly}】 para la jornada ${student.shift}.`;

      if (googleToken) {
        logStudentAttendanceToSheets(
          student.id,
          student.name,
          student.grade,
          student.shift,
          autoStatus,
          labelNotes || 'Ingreso registrado vía scanner QR'
        ).then(ok => {
          if (ok) {
            setAlertMessage({
              type: 'success',
              title: titleMsg,
              desc: `${descMsg} Sincronizado con Google Sheets.`
            });
          } else {
            setAlertMessage({
              type: 'success',
              title: titleMsg,
              desc: `${descMsg} (Guardado localmente; sync Sheets pendiente).`
            });
          }
        }).catch(err => {
          console.error("Sheets log student check-in error:", err);
          setAlertMessage({
            type: 'success',
            title: titleMsg,
            desc: `${descMsg} (Guardado localmente; sync Sheets pendiente).`
          });
        });
      } else {
        setAlertMessage({
          type: 'success',
          title: titleMsg,
          desc: descMsg
        });
      }
    } else {
      // --- REGISTRO DE SALIDA ---
      const isReScanSalida = !!(alreadyRegistered && alreadyRegistered.exitTimestamp);
      let labelNotes = isReScanSalida ? 'Salida registrada nuevamente.' : 'Salida directa sin registro de entrada';

      if (alreadyRegistered) {
        const updated = attendance.map(rec => {
          if (rec.id === alreadyRegistered.id) {
            return {
              ...rec,
              exitTimestamp: currentTime.toISOString(),
              notes: isReScanSalida ? labelNotes : rec.notes
            };
          }
          return rec;
        });
        saveAttendanceToStorage(updated);
      } else {
        const newRecord: AttendanceRecord = {
          id: `${student.id}-${ecuadorDateStr}-${Date.now()}`,
          studentId: student.id,
          timestamp: '', // Blank entry time
          date: ecuadorDateStr,
          status: 'Presente',
          exitTimestamp: currentTime.toISOString(),
          notes: labelNotes
        };
        saveAttendanceToStorage([...attendance, newRecord]);
      }

      const titleMsg = isReScanSalida ? 'Salida Actualizada' : 'Salida Registrada';
      const descMsg = isReScanSalida
        ? `¡Hasta pronto ${student.name.split(' ')[0]}! Tu salida ha sido registrada nuevamente a las ${currentTime.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}.`
        : `¡Hasta mañana ${student.name.split(' ')[0]}! Salida marcada correctamente a las ${currentTime.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })}.`;

      if (googleToken) {
        logStudentExitToSheets(
          student.id,
          student.name,
          student.grade,
          student.shift,
          isReScanSalida ? 'Salida registrada nuevamente vía scanner' : 'Salida registrada vía scanner'
        ).then(ok => {
          if (ok) {
            setAlertMessage({
              type: 'success',
              title: titleMsg,
              desc: `${descMsg} Sincronizado con Google Sheets.`
            });
          } else {
            setAlertMessage({
              type: 'success',
              title: titleMsg,
              desc: `${descMsg} (Guardado localmente; sync Sheets pendiente).`
            });
          }
        }).catch(err => {
          console.error("Sheets log student exit error:", err);
          setAlertMessage({
            type: 'success',
            title: titleMsg,
            desc: `${descMsg} (Guardado localmente; sync Sheets pendiente).`
          });
        });
      } else {
        setAlertMessage({
          type: 'success',
          title: titleMsg,
          desc: descMsg
        });
      }
    }

    // Auto dismiss congrats alert after 5.5 seconds
    setTimeout(() => {
      setAlertMessage(current => {
        if (current && current.title.includes(student.name.split(' ')[0])) {
          return null;
        }
        return current;
      });
    }, 5500);
  };

  // BULK LOAD FROM EXCEL/SHEETS IMPORT
  const handleBulkLoad = (importedStudents: Student[], markAttendanceMode?: 'Entrada' | 'Salida') => {
    let updatedStudents = [...students];
    let addedCount = 0;

    importedStudents.forEach(newSt => {
      const existingIdx = updatedStudents.findIndex(s => s.id === newSt.id || s.id.toLowerCase() === newSt.id.toLowerCase());
      if (existingIdx === -1) {
        updatedStudents.push(newSt);
        addedCount++;
      } else {
        updatedStudents[existingIdx] = {
          ...updatedStudents[existingIdx],
          name: newSt.name || updatedStudents[existingIdx].name,
          grade: newSt.grade !== '10mo EGB' ? newSt.grade : updatedStudents[existingIdx].grade,
          shift: newSt.shift || updatedStudents[existingIdx].shift,
        };
      }
    });

    saveStudentsToStorage(updatedStudents);

    let attendanceCount = 0;
    if (markAttendanceMode) {
      const ecuadorDateStr = currentTime.toISOString().split('T')[0];
      let updatedAttendance = [...attendance];

      importedStudents.forEach(student => {
        const alreadyRegistered = updatedAttendance.find(r => r.studentId === student.id && r.date === ecuadorDateStr);

        if (markAttendanceMode === 'Entrada') {
          if (!alreadyRegistered || !alreadyRegistered.timestamp) {
            if (alreadyRegistered) {
              alreadyRegistered.timestamp = currentTime.toISOString();
              alreadyRegistered.status = 'Presente';
            } else {
              updatedAttendance.push({
                id: `${student.id}-${ecuadorDateStr}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                studentId: student.id,
                timestamp: currentTime.toISOString(),
                date: ecuadorDateStr,
                status: 'Presente',
                notes: 'Importado vía plantilla Google Sheets'
              });
            }
            attendanceCount++;

            if (googleToken) {
              logStudentAttendanceToSheets(
                student.id,
                student.name,
                student.grade,
                student.shift,
                'Presente',
                'Importación en lote de ingreso'
              ).catch(e => console.error(e));
            }
          }
        } else {
          if (!alreadyRegistered || !alreadyRegistered.exitTimestamp) {
            if (alreadyRegistered) {
              alreadyRegistered.exitTimestamp = currentTime.toISOString();
            } else {
              updatedAttendance.push({
                id: `${student.id}-${ecuadorDateStr}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
                studentId: student.id,
                timestamp: '',
                date: ecuadorDateStr,
                status: 'Presente',
                exitTimestamp: currentTime.toISOString(),
                notes: 'Importado de salida vía planilla'
              });
            }
            attendanceCount++;

            if (googleToken) {
              logStudentExitToSheets(
                student.id,
                student.name,
                student.grade,
                student.shift,
                'Importación en lote de salida'
              ).catch(e => console.error(e));
            }
          }
        }
      });

      saveAttendanceToStorage(updatedAttendance);
    }

    setAlertMessage({
      type: 'success',
      title: 'Planilla Importada',
      desc: `Procesamiento completado con éxito. Se agregaron/actualizaron ${importedStudents.length} perfiles de estudiantes. Se firmó asistencia (${markAttendanceMode || 'Ninguna'}) para ${attendanceCount} alumnos.`
    });
    setTimeout(() => setAlertMessage(null), 6500);
  };

  // Backup Import/Export & Factory Wipe tools
  const handleExportDatabase = () => {
    const backupData = {
      students,
      attendance,
      backupVersion: '1.0',
      exportedAt: new Date().toISOString()
    };

    const str = JSON.stringify(backupData, null, 2);
    const blob = new Blob([str], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Copia_Seguridad_Tel_Pacifico_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportDatabase = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed.students) && Array.isArray(parsed.attendance)) {
          saveStudentsToStorage(parsed.students);
          saveAttendanceToStorage(parsed.attendance);
          
          setAlertMessage({
            type: 'success',
            title: 'Respaldo Cargado con Éxito',
            desc: `Se importaron ${parsed.students.length} estudiantes y ${parsed.attendance.length} registros.`
          });
          setIsBackupPanelOpen(false);
        } else {
          alert('El archivo JSON especificado no tiene el formato de copia de seguridad compatible.');
        }
      } catch (err) {
        alert('Error parsing JSON backup file. Check file integrity.');
      }
    };
    reader.readAsText(file);
  };

  const handleFactoryReset = () => {
    if (confirm('¿Estás seguro de REESTABLECER la base de datos? Esto removerá todo el historial hecho y cargará los estudiantes de prueba originales.')) {
      localStorage.removeItem('ue_luz_students');
      localStorage.removeItem('ue_luz_attendance');
      
      const seedAttendance = generateMockAttendance(INITIAL_STUDENTS);
      saveStudentsToStorage(INITIAL_STUDENTS);
      saveAttendanceToStorage(seedAttendance);

      setAlertMessage({
        type: 'info',
        title: 'Configuración Limpiada',
        desc: 'Los datos originales de la Unidad Educativa fueron restaurados con éxito.'
      });
      setIsBackupPanelOpen(false);
    }
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 font-sans flex flex-col justify-between selection:bg-amber-500 selection:text-slate-950">
        
        {/* Simple Top Banner inside login */}
        <header className="border-b border-indigo-950/40 bg-slate-950/80 text-white sticky top-0 z-40 backdrop-blur">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-emerald-400 to-cyan-400 p-0.5 shadow-lg flex items-center justify-center">
                <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-amber-400">
                  <Compass className="w-5 h-5 animate-spin-slow text-amber-300" />
                </div>
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-black uppercase tracking-wider font-display">
                  Unidad Educativa "Luz del Pacífico"
                </h1>
                <p className="text-[10px] text-indigo-300 font-semibold flex items-center gap-1 mt-0.5">
                  <MapPin className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  Jaramijó · Manabí · Ecuador
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-2 px-3 flex items-center gap-2 font-mono text-cyan-300 text-xs shadow-inner">
                <Clock className="w-4 h-4 text-emerald-400 shrink-0 animate-pulse" />
                <span className="text-[11px] font-bold">
                  {currentTime.toLocaleTimeString('es-EC', { hour12: true })}
                </span>
              </div>

              {/* Installer Support trigger */}
              <button
                type="button"
                onClick={() => setIsInstallerOpen(true)}
                className="bg-white/5 border border-white/10 hover:bg-white/10 rounded-2xl p-2.5 flex items-center gap-1.5 text-xs font-bold text-cyan-300 hover:text-white transition cursor-pointer shadow-sm"
                title="Soporte de Instalación"
              >
                <Smartphone className="w-4 h-4 text-emerald-400 animate-pulse" />
                <span className="hidden sm:inline">Instalar App</span>
              </button>
            </div>
          </div>
        </header>

        {/* Floating alerts display in login screen as well */}
        <div className="fixed top-20 left-0 right-0 max-w-lg mx-auto z-50 px-4">
          <AnimatePresence>
            {alertMessage && (
              <motion.div
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                className={`p-4 rounded-2xl shadow-xl border flex items-start gap-3.5 backdrop-blur-sm bg-blue-50 border-blue-250 text-blue-900 shadow-blue-500/10`}
              >
                <div className="shrink-0 mt-0.5">
                  <Sparkles className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider opacity-75">{alertMessage.title}</h4>
                  <p className="text-xs sm:text-sm font-semibold mt-0.5 leading-snug">{alertMessage.desc}</p>
                </div>
                <button onClick={() => setAlertMessage(null)} className="text-slate-400 hover:text-slate-800 transition">
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Elegant Form Main Container */}
        <main className="flex-1 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="w-full max-w-md bg-slate-900 border border-slate-800/80 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden"
          >
            {/* Visual background lights */}
            <div className="absolute -top-12 -left-12 w-40 h-40 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-12 -right-12 w-40 h-40 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="text-center mb-6 relative">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-800 border border-slate-750 text-amber-300 mb-3.5 shadow-inner">
                <ShieldCheck className="w-6 h-6 shrink-0" />
              </div>
              <h2 className="text-xl font-extrabold text-white tracking-tight">Acceso Responsable Autorizado</h2>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed max-w-xs mx-auto">
                Ingrese sus credenciales operativas oficiales para firmar la bitácora de asistencia estudiantil.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4.5 relative">
              
              {/* Login Name input via select dropdown */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Nombre Completo del Responsable / Docente
                </label>
                <div className="relative">
                  <select
                    required
                    value={loginName}
                    onChange={(e) => {
                      const selectedVal = e.target.value;
                      setLoginName(selectedVal);
                      if (selectedVal !== 'otro') {
                        setCustomLoginName('');
                        // Automatización: Sincronizar automáticamente el código correspondiente
                        const matched = RESPONSIBLE_MAPPING.find(r => r.name === selectedVal);
                        if (matched) {
                          setLoginIdCard(matched.code);
                        }
                      } else {
                        setLoginIdCard('');
                      }
                      if (loginError) setLoginError('');
                    }}
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded-xl py-3 pl-10 pr-10 text-sm text-white font-semibold transition appearance-none cursor-pointer"
                  >
                    <option value="" disabled className="text-slate-500 bg-slate-950">-- Seleccione su Nombre --</option>
                    {RESPONSIBLE_LIST.map((name, idx) => (
                      <option key={idx} value={name} className="text-white bg-slate-950">
                        {name}
                      </option>
                    ))}
                    <option value="otro" className="text-cyan-400 font-bold bg-slate-950">Otro (Ingresar manualmente)</option>
                  </select>
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <UserCheck className="w-4 h-4" />
                  </div>
                  <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-500">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Conditional manual name entry if 'otro' is selected */}
              {loginName === 'otro' && (
                <div className="animate-fadeIn">
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Escriba su Nombre Completo (Nombre y Apellido)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={customLoginName}
                      onChange={(e) => {
                        setCustomLoginName(e.target.value);
                        if (loginError) setLoginError('');
                      }}
                      placeholder="Ej. Ing. Alejandro Anchundia"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded-xl py-3 pl-10 pr-4 text-sm text-white font-semibold transition placeholder:text-slate-600"
                    />
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <UserCheck className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              )}

              {/* Login Código input */}
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Código de Identificación del Responsable (Automático o Personalizado)
                </label>
                <div className="relative">
                  {loginName === 'otro' ? (
                    <input
                      type="text"
                      required
                      value={loginIdCard}
                      onChange={(e) => {
                        setLoginIdCard(e.target.value.toUpperCase());
                        if (loginError) setLoginError('');
                      }}
                      placeholder="Ej. UE011 o personalizado"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded-xl py-3 pl-10 pr-4 text-sm text-white font-semibold transition uppercase font-mono placeholder:text-slate-605"
                    />
                  ) : (
                    <select
                      required
                      value={loginIdCard}
                      onChange={(e) => {
                        const selectedCode = e.target.value;
                        setLoginIdCard(selectedCode);
                        const matched = RESPONSIBLE_MAPPING.find(r => r.code === selectedCode);
                        if (matched) {
                          setLoginName(matched.name);
                          setCustomLoginName('');
                        }
                        if (loginError) setLoginError('');
                      }}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded-xl py-3 pl-10 pr-10 text-sm text-white font-semibold transition appearance-none cursor-pointer font-mono"
                    >
                      <option value="" disabled className="text-slate-500 bg-slate-950">-- Seleccione su Código --</option>
                      {CODES_LIST.map((code) => (
                        <option key={code} value={code} className="text-white bg-slate-950 font-mono">
                          {code}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <Fingerprint className="w-4 h-4" />
                  </div>
                  {loginName !== 'otro' && (
                    <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-500">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  )}
                </div>
              </div>

              {/* Error Alert Display */}
              {loginError && (
                <div className="bg-rose-500/10 border border-rose-500/25 text-rose-400 rounded-xl p-3 text-xs font-semibold leading-normal flex items-start gap-2 animate-pulse">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <p>{loginError}</p>
                </div>
              )}

              {/* Auto connection status badge */}
              <div className="text-[10px] text-slate-400 bg-slate-950/20 px-3 py-2 rounded-xl border border-slate-800/60 flex items-center justify-between">
                <span className="font-semibold text-slate-500">Integración Drive/Sheets Auto:</span>
                <span className={`font-mono text-[9px] font-bold uppercase tracking-wider py-0.5 px-1.5 rounded-md ${
                  googleToken 
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20' 
                    : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                }`}>
                  {googleToken ? 'Enlazado Directo' : 'Autenticación al Ingresar'}
                </span>
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={isGoogleLoading}
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:from-amber-500 hover:to-emerald-500 active:scale-[0.98] text-slate-950 font-black tracking-wide text-xs rounded-xl transition shadow-xl uppercase flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isGoogleLoading ? (
                  <>
                    <Compass className="w-4 h-4 animate-spin" />
                    Conectando Google Drive...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 shrink-0 shadow-sm" />
                    Ingresar al Sistema y Sincronizar
                  </>
                )}
              </button>

            </form>
          </motion.div>
        </main>

        <footer className="py-5 px-4 text-center border-t border-slate-900 bg-slate-950 text-slate-500 text-[10.5px] select-none leading-relaxed">
          <p className="font-extrabold uppercase text-slate-400 tracking-widest text-[9px]">Unidad Educativa Luz del Pacífico</p>
          <p className="mt-0.5 text-slate-650">Sistema Integrado de Control Escolar · Ministerio de Educación del Ecuador · Distrito 13D02 Jaramijó</p>
          <p className="mt-2 text-slate-700 font-mono text-[9px]">© {currentTime.getFullYear()} · Seguridad Local Autogestionada Permanente</p>
        </footer>

      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex flex-col justify-between selection:bg-cyan-500 selection:text-white">
      
      {/* 1. Header Navigation Banner */}
      <header className="bg-gradient-to-r from-blue-950 via-indigo-950 to-slate-900 border-b border-indigo-900/60 text-white sticky top-0 z-40 shadow-md">
        <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-emerald-400 to-cyan-400 p-0.5 shadow-lg flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-amber-400">
                <Compass className="w-5 h-5 animate-spin-slow text-amber-300" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black uppercase tracking-wider font-display">
                  Asistencia de la Unidad Educativa Luz del Pacífico
                </h1>
                <span className="text-[8.5px] font-bold bg-white/10 px-2 py-0.5 rounded text-cyan-200 uppercase tracking-widest hidden sm:inline-block">
                  Jaramijó
                </span>
              </div>
              <p className="text-[10px] text-indigo-200 font-semibold flex items-center gap-1 mt-0.5">
                <MapPin className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                Sistema de Control y Registro Escolar · Manabí · Ecuador
              </p>
            </div>
          </div>

          {/* Time and Settings panel */}
          <div className="flex flex-wrap items-center gap-3.5 text-xs">
            {/* Operator Session Info */}
            {session && (
              <div className="bg-white/5 border border-cyan-500/20 rounded-2xl p-2.5 flex items-center gap-2.5 text-xs text-slate-100 shadow-sm animate-fadeIn">
                <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[10.5px] font-black tracking-tight leading-none text-cyan-200 truncate max-w-[130px] sm:max-w-none">
                      {session.name}
                    </p>
                    <button
                      onClick={() => {
                        setEditSessionName(session.name);
                        setIsEditingNameModalOpen(true);
                      }}
                      className="p-1 hover:bg-white/10 rounded text-cyan-300 hover:text-white transition cursor-pointer"
                      title="Editar o corregir el nombre si estuviese mal escrito"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-[8.5px] font-bold text-slate-400 font-mono leading-none mt-1.5">
                    CÓDIGO: {session.idCard}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-2.5 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 hover:border-rose-500/50 text-rose-300 hover:text-white rounded-xl transition-all duration-200 active:scale-95 flex items-center gap-1.5 text-[10.5px] font-extrabold tracking-wider uppercase cursor-pointer"
                  title="Salir del Sistema / Cerrar Sesión"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>Salir</span>
                </button>
              </div>
            )}

            {/* Google Sheets Sync Widget */}
            <div className={`border rounded-2xl p-2.5 flex items-center gap-2.5 text-xs shadow-sm transition-all duration-300 ${
              googleToken 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-250' 
                : 'bg-white/5 border-white/10 text-slate-350'
            }`}>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                googleToken ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
              }`}>
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 14H7v-2h5v2zm0-4H7v-2h5v2zm0-4H7V7h5v2zm5 8h-3v-2h3v2zm0-4h-3v-2h3v2zm0-4h-3V7h3v2z" />
                </svg>
              </div>
              <div className="text-left hidden lg:block">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 leading-none">
                  Google Sheets
                </p>
                <p className="text-[10.5px] font-extrabold leading-none mt-1">
                  {googleToken ? 'Sincronizado' : 'Offline'}
                </p>
              </div>
              {googleToken ? (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={async () => {
                      setIsGoogleLoading(true);
                      const res = await batchSyncAttendanceToSheets(attendance, students);
                      setIsGoogleLoading(false);
                      if (res.success) {
                        setAlertMessage({
                          type: 'success',
                          title: 'Base de datos sincronizada',
                          desc: `Se han exportado ${res.count} registros de asistencia exitosamente a Google Sheets.`
                        });
                        setTimeout(() => setAlertMessage(null), 5000);
                      }
                    }}
                    disabled={isGoogleLoading || attendance.length === 0}
                    className="px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 hover:text-white border border-emerald-500/30 rounded-xl font-bold text-[9px] uppercase transition active:scale-95 disabled:opacity-40 cursor-pointer"
                    title="Sincronizar historial actual de asistencia"
                  >
                    {isGoogleLoading ? 'Enviando...' : 'Subir Historial'}
                  </button>
                  <button
                    onClick={handleDisconnectGoogleSheets}
                    className="p-1.5 bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 hover:text-rose-100 rounded-lg transition active:scale-95 cursor-pointer"
                    title="Desconectar Google Sheets"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleConnectGoogleSheets}
                  disabled={isGoogleLoading}
                  className="px-2.5 py-1.5 bg-white/10 hover:bg-white/15 hover:text-white text-slate-200 border border-white/15 rounded-xl font-bold text-[10px] uppercase transition active:scale-95 cursor-pointer"
                >
                  {isGoogleLoading ? 'Vincular...' : 'Vincular Sheets'}
                </button>
              )}
            </div>

            {/* Real-time Clock display with Ecuador timezone standard reference */}
            <div className="bg-black/35 backdrop-blur border border-white/10 rounded-2xl p-2.5 flex items-center gap-2 font-mono shadow-inner text-cyan-300">
              <Clock className="w-4 h-4 text-emerald-400 shrink-0 animate-pulse" />
              <div>
                <span className="text-[12px] font-black tracking-wide">
                  {currentTime.toLocaleTimeString('es-EC', { hour12: true })}
                </span>
                <span className="text-[8px] block text-slate-350 leading-none mt-0.5 font-bold uppercase tracking-wider">
                  Hora Local Ecuador
                </span>
              </div>
            </div>

            {/* Installer support trigger */}
            <button
              type="button"
              onClick={() => setIsInstallerOpen(true)}
              className="p-2.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl transition text-slate-200 hover:text-white flex items-center gap-1.5 text-xs font-bold"
              title="Soporte de Instalación"
            >
              <Smartphone className="w-4 h-4 text-cyan-400" />
              <span className="hidden md:inline">Instalar App</span>
            </button>

            {/* Quick Print Report trigger */}
            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              className="p-2.5 bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 border border-emerald-500/30 hover:from-emerald-500/25 hover:to-cyan-500/25 hover:border-cyan-400/60 rounded-xl transition text-cyan-300 hover:text-white flex items-center gap-1.5 text-xs font-bold cursor-pointer shadow-sm shadow-cyan-500/5"
              title="Generar Reporte y Actas de Impresión"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span className="hidden md:inline">Imprimir Registro</span>
            </button>

            {/* Backups trigger */}
            <button
              onClick={() => setIsBackupPanelOpen(!isBackupPanelOpen)}
              className="p-2.5 bg-white/5 border border-white/10 hover:bg-white/10 rounded-xl transition text-slate-200 hover:text-white"
              title="Copias de Seguridad"
            >
              <FileJson className="w-4 h-4 text-slate-300" />
            </button>
          </div>

        </div>

      </header>

      {/* 3. Primary Dashboard Main Body Panel */}
      <main className="max-w-full mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 py-8 flex-1 w-full space-y-8">
        
        {/* Floating popups alerts notification panel (Framer-motion) */}
        <AnimatePresence>
          {alertMessage && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className={`p-4 rounded-2xl shadow-xl border flex items-start gap-3.5 max-w-2xl mx-auto z-40 relative backdrop-blur-sm ${
                alertMessage.type === 'success' ? 'bg-emerald-50 border-emerald-250 text-emerald-900' :
                alertMessage.type === 'warn' ? 'bg-rose-50 border-rose-250 text-rose-900' :
                'bg-blue-50 border-blue-250 text-blue-900'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {alertMessage.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : alertMessage.type === 'warn' ? (
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                ) : (
                  <Sparkles className="w-5 h-5 text-blue-600" />
                )}
              </div>
              <div className="flex-1">
                <h4 className="text-xs font-bold uppercase tracking-wider opacity-75">{alertMessage.title}</h4>
                <p className="text-xs sm:text-sm font-semibold mt-0.5 leading-snug">{alertMessage.desc}</p>
              </div>
              <button
                onClick={() => setAlertMessage(null)}
                className="text-slate-400 hover:text-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsible Slide Backups JSON and factory utilities panel */}
        <AnimatePresence>
          {isBackupPanelOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-white border border-blue-100 rounded-3xl p-5 shadow-lg max-w-4xl mx-auto overflow-hidden text-xs text-slate-600"
            >
              <div className="flex justify-between items-center border-b border-blue-50 pb-3 mb-4">
                <span className="font-extrabold uppercase text-slate-800 tracking-wider">Mantenimiento de Datos</span>
                <button onClick={() => setIsBackupPanelOpen(false)} className="text-slate-400 hover:text-slate-700">✕</button>
              </div>
              <p className="text-slate-500 mb-4 leading-normal">
                Esta applet almacena toda la información de manera segura y privada y persistente en el navegador web local.
                Puedes realizar copias de seguridad de los alumnos registrados y las lecturas para transferir a otro equipo o restaurar los datos iniciales.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Export backup JSON */}
                <button
                  type="button"
                  onClick={handleExportDatabase}
                  className="flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition font-bold text-slate-700 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-slate-500" />
                  Descargar Copia (.json)
                </button>

                {/* Import backup JSON */}
                <div className="relative group flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition font-bold text-slate-700 text-center cursor-pointer">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportDatabase}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  <Upload className="w-4 h-4 text-slate-500" />
                  <span>Subir Copia Back (.json)</span>
                </div>

                {/* Reset entire app factory state */}
                <button
                  type="button"
                  onClick={handleFactoryReset}
                  className="flex items-center justify-center gap-2 p-3 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-100 text-rose-700 transition font-bold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 text-rose-500" />
                  Limpiar y Resetear Base
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>



        {/* Visual Metrics Tarjetas (Flutter-inspired Grid Layout) - Optimized to be more compact */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Tarjeta 1: Total Estudiantes */}
          <div className="bg-gradient-to-br from-[#1565C0] to-[#1E88E5]/90 rounded-2xl p-3.5 text-white flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden transition hover:scale-[1.02] duration-300">
            <div className="absolute -top-3 -left-3 w-14 h-14 bg-white/5 rounded-full pointer-events-none" />
            <svg className="w-6 h-6 text-white/90 mb-1.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-xl sm:text-2xl font-black font-display leading-tight">{statsToday.total}</span>
            <span className="text-[10px] sm:text-[11px] text-blue-100 font-extrabold uppercase tracking-wider mt-0.5">Estudiantes</span>
          </div>

          {/* Tarjeta 2: Presentes */}
          <div className="bg-gradient-to-br from-[#2E7D32] to-[#4CAF50]/90 rounded-2xl p-3.5 text-white flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden transition hover:scale-[1.02] duration-300">
            <div className="absolute -top-3 -left-3 w-14 h-14 bg-white/5 rounded-full pointer-events-none" />
            <svg className="w-6 h-6 text-white/90 mb-1.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-xl sm:text-2xl font-black font-display leading-tight">{statsToday.present}</span>
            <span className="text-[10px] sm:text-[11px] text-emerald-100 font-extrabold uppercase tracking-wider mt-0.5">Presentes</span>
          </div>

          {/* Tarjeta 3: Ausentes */}
          <div className="bg-gradient-to-br from-[#C62828] to-[#EF5350]/90 rounded-2xl p-3.5 text-white flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden transition hover:scale-[1.02] duration-300">
            <div className="absolute -top-3 -left-3 w-14 h-14 bg-white/5 rounded-full pointer-events-none" />
            <svg className="w-6 h-6 text-white/90 mb-1.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-xl sm:text-2xl font-black font-display leading-tight">{statsToday.absent}</span>
            <span className="text-[10px] sm:text-[11px] text-rose-100 font-extrabold uppercase tracking-wider mt-0.5">Ausentes</span>
          </div>

          {/* Tarjeta 4: Atrasados */}
          <div className="bg-gradient-to-br from-[#EF6C00] to-[#FF9800]/90 rounded-2xl p-3.5 text-white flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden transition hover:scale-[1.02] duration-300">
            <div className="absolute -top-3 -left-3 w-14 h-14 bg-white/5 rounded-full pointer-events-none" />
            <svg className="w-6 h-6 text-white/90 mb-1.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-xl sm:text-2xl font-black font-display leading-tight">{statsToday.late}</span>
            <span className="text-[10px] sm:text-[11px] text-amber-100 font-extrabold uppercase tracking-wider mt-0.5">Atrasados</span>
          </div>
        </div>

        {/* 4. Unified Principal Operations Panel */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
          {/* A. LECTOR QR (Takes col-span-5 on desktop for a tall comfortable view) */}
          <div className="xl:col-span-5 space-y-6">
            <div className="bg-white border border-slate-200/85 rounded-3xl p-1 shadow-md hover:shadow-lg transition-all duration-300">
              <div className="p-4 bg-slate-50/50 rounded-2xl border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-indigo-500 animate-[pulse_2.5s_infinite]" />
                  <div>
                    <h4 className="text-xs font-black uppercase text-slate-800 tracking-wider">Lector de Código QR</h4>
                    <p className="text-[10px] text-slate-400 font-mono">Registros de asistencia instantáneos</p>
                  </div>
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold font-mono bg-emerald-100 text-emerald-800 animate-pulse">
                  SISTEMA ACTIVO
                </span>
              </div>
              <div className="p-3">
                <QRScanner
                  onScan={handleScanQRCode}
                  isLoading={false}
                  students={students}
                  onBulkLoad={handleBulkLoad}
                />
              </div>
            </div>

            {/* Registro de Asistencia (Flutter-style recent list) */}
            <div className="bg-white border border-slate-200/85 rounded-3xl p-5 shadow-md hover:shadow-lg transition-all duration-300">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <span className="text-lg shrink-0">📝</span>
                  <h3 className="text-lg font-bold text-slate-800">Registro de Asistencia</h3>
                </div>
                <span className="text-[10px] uppercase font-bold text-[#1565C0] bg-blue-50 px-2 py-0.5 rounded-full font-mono">
                  Hoy
                </span>
              </div>

              {recentAttendanceFeed.length === 0 ? (
                /* Fallback default Flutter list if empty */
                <div className="space-y-3">
                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center gap-3 shadow-inner">
                    <div className="w-10 h-10 rounded-full bg-blue-100/80 text-[#1565C0] font-black flex items-center justify-center uppercase shadow-sm">
                      J
                    </div>
                    <div className="flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-tight">Juan Pérez</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Séptimo EGB</p>
                    </div>
                    <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800 whitespace-nowrap">
                      Presente
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center gap-3 shadow-inner">
                    <div className="w-10 h-10 rounded-full bg-blue-100/80 text-[#1565C0] font-black flex items-center justify-center uppercase shadow-sm">
                      M
                    </div>
                    <div className="flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-tight">María Gómez</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Sexto EGB</p>
                    </div>
                    <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 whitespace-nowrap">
                      Atrasado
                    </span>
                  </div>

                  <div className="bg-slate-50 border border-slate-105 rounded-2xl p-4 flex items-center gap-3 shadow-inner">
                    <div className="w-10 h-10 rounded-full bg-blue-100/80 text-[#1565C0] font-black flex items-center justify-center uppercase shadow-sm">
                      C
                    </div>
                    <div className="flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-tight">Carlos Vera</h4>
                      <p className="text-[10px] text-slate-400 font-medium mt-0.5">Quinto EGB</p>
                    </div>
                    <span className="px-2.5 py-1 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800 whitespace-nowrap">
                      Presente
                    </span>
                  </div>
                </div>
              ) : (
                /* Interactive dynamic live feed */
                <div className="space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
                  {recentAttendanceFeed.map((record) => (
                    <div key={record.id} className="bg-slate-50 border border-slate-150 rounded-2xl p-3.5 flex items-center gap-3 shadow-sm hover:shadow-md hover:border-blue-100 transition duration-200">
                      <div className="w-10 h-10 rounded-full bg-blue-100/70 text-[#1565C0] font-black flex items-center justify-center uppercase shadow-inner text-sm shrink-0">
                        {record.nombre ? record.nombre[0] : 'S'}
                      </div>
                      <div className="flex-1 overflow-hidden">
                        <h4 className="text-xs sm:text-sm font-bold text-slate-850 leading-tight truncate">{record.nombre}</h4>
                        <div className="flex items-center gap-1.5 mt-1">
                          <p className="text-[10px] text-slate-400 font-semibold truncate leading-none">{record.curso}</p>
                          <span className="w-1.5 h-1.5 bg-slate-300 rounded-full" />
                          <p className="text-[9.5px] text-slate-450 font-mono tracking-tighter leading-none">
                            {new Date(record.timestamp).toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2.5 py-1 text-[10px] font-bold rounded-full whitespace-nowrap shadow-sm border ${
                          record.estado === 'Presente' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                          record.estado === 'Atrasado' ? 'bg-amber-50 border-amber-200 text-amber-800' :
                          record.estado === 'Ausente' ? 'bg-rose-50 border-rose-200 text-rose-800' :
                          'bg-cyan-50 border-cyan-200 text-cyan-800'
                        }`}>
                          {record.estado}
                        </span>
                        {deletingRecordId === record.id ? (
                          <div className="flex items-center gap-1 bg-rose-50/80 border border-rose-200 p-0.5 rounded-lg">
                            <button
                              type="button"
                              onClick={() => {
                                handleDeleteRecord(record.id);
                                setDeletingRecordId(null);
                                setAlertMessage({
                                  type: 'success',
                                  title: 'Registro Eliminado',
                                  desc: `Se ha borrado el registro de asistencia de ${record.nombre}.`
                                });
                                setTimeout(() => setAlertMessage(null), 3000);
                              }}
                              className="px-1.5 py-0.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-[8px] uppercase rounded transition duration-150 active:scale-95 cursor-pointer shrink-0"
                              title="Sí, eliminar"
                            >
                              Sí
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingRecordId(null)}
                              className="px-1.5 py-0.5 bg-white border border-slate-200 text-slate-500 hover:bg-slate-50 font-bold text-[8px] uppercase rounded transition duration-150 active:scale-95 cursor-pointer shrink-0"
                              title="Cancelar"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDeletingRecordId(record.id);
                            }}
                            className="p-1 px-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition duration-150 active:scale-90 cursor-pointer"
                            title="Eliminar ingreso"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* B. DIRECTORIO ESTUDIANTIL (Takes col-span-7 for spacious list and filtering) */}
          <div className="xl:col-span-7 bg-white rounded-3xl overflow-hidden shadow-md border border-slate-200/85">
            <StudentList
              students={students}
              onAddStudent={handleAddStudent}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
              onWipeAllStudents={handleWipeAllStudents}
              onShowCredential={(st) => setSelectedCredentialStudent(st)}
            />
          </div>
        </div>

        {/* 5. Collapsible Secondary Folder (Estadísticas del Periodo & Historial Laboral) */}
        <div id="seccion-secundaria-metricas" className="bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
          <button 
            type="button"
            onClick={() => setShowSecondaryMetrics(!showSecondaryMetrics)}
            className="w-full flex items-center justify-between p-5 bg-slate-50/50 hover:bg-slate-50 transition-all cursor-pointer select-none border-b border-slate-100"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shadow-inner">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="text-left">
                <h4 className="text-sm font-extrabold text-slate-800">Métricas del Periodo e Historial de Registros</h4>
                <p className="text-[11px] text-slate-400 leading-normal">Estadísticas de asistencia diaria y bitácora de portería consolidada</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[9px] font-black p-1.5 px-2 bg-slate-100 text-slate-500 uppercase tracking-widest rounded-lg font-mono leading-none">
                {showSecondaryMetrics ? 'Ocultar sección' : 'Expandir sección'}
              </span>
              <div className={`w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 transition-all duration-300 ${showSecondaryMetrics ? 'rotate-180 bg-slate-100 text-slate-800' : 'bg-white'}`}>
                <ChevronDown className="w-4 h-4" />
              </div>
            </div>
          </button>
          
          <AnimatePresence>
            {showSecondaryMetrics && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.35, ease: 'easeInOut' }}
                className="bg-slate-50/20 overflow-hidden"
              >
                <div className="p-6 space-y-6">
                  {/* Outer Grid for Stats + Logs */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* A. Stats section (Generated smaller & out of the way) */}
                    <div className="lg:col-span-5 bg-white border border-slate-200/60 rounded-2xl p-4 shadow-sm">
                      <div className="border-b border-slate-100 pb-2 mb-4 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-amber-500" />
                        <h5 className="text-xs font-black text-slate-700 uppercase tracking-wider">Estadísticas del Periodo</h5>
                      </div>
                      <div className="scale-95 origin-top">
                        <AttendanceStats students={students} attendance={attendance} />
                      </div>
                    </div>

                    {/* B. Logs section (Generated smaller & out of the way) */}
                    <div className="lg:col-span-7 bg-white border border-slate-200/60 rounded-2xl p-4 shadow-sm">
                      <div className="border-b border-slate-100 pb-2 mb-4 flex items-center gap-2">
                        <ListTodo className="w-4 h-4 text-cyan-500" />
                        <h5 className="text-xs font-black text-slate-700 uppercase tracking-wider">Historial de Asistencia General</h5>
                      </div>
                      <div className="scale-95 origin-top">
                        <AttendanceLogs
                          students={students}
                          attendance={attendance}
                          onUpdateRecord={handleUpdateRecord}
                          onDeleteRecord={handleDeleteRecord}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </main>

      {/* 5. Printable / Downloadable Credential Card Overlay */}
      <AnimatePresence>
        {selectedCredentialStudent && (
          <CredentialCard
            student={selectedCredentialStudent}
            onClose={() => setSelectedCredentialStudent(null)}
          />
        )}
      </AnimatePresence>

      {/* 5b. Modal for editing teacher's name if misspelled */}
      <AnimatePresence>
        {isEditingNameModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 w-full max-w-sm shadow-2xl relative text-white"
            >
              <div className="flex justify-between items-center border-b border-slate-800 pb-3.5 mb-4">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-cyan-400" />
                  <span className="font-extrabold uppercase tracking-wider text-xs">Corregir Nombre Docente</span>
                </div>
                <button 
                  type="button"
                  onClick={() => setIsEditingNameModalOpen(false)} 
                  className="text-slate-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
                Si su nombre tiene un error ortográfico o desea corregirlo, actualícelo a continuación. Esto cambiará su sesión y registrará el re-ingreso actualizado en Google Sheets.
              </p>

              <form onSubmit={handleUpdateSessionName} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Nombre Completo del Responsable (Corregido)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={editSessionName}
                      onChange={(e) => setEditSessionName(e.target.value)}
                      placeholder="Ej. Evelyn Yelisalopez Delgado"
                      className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 rounded-xl py-2.5 pl-10 pr-4 text-sm text-white font-semibold transition"
                    />
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <UserCheck className="w-4 h-4 text-cyan-500" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Código de Acceso (Estructural)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      disabled
                      value={session?.idCard || ''}
                      className="w-full bg-slate-950/40 border border-slate-850 rounded-xl py-2.5 pl-10 pr-4 text-xs text-slate-500 font-semibold font-mono cursor-not-allowed"
                    />
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-600">
                      <Fingerprint className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setIsEditingNameModalOpen(false)}
                    className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-750 text-slate-300 font-bold text-xs rounded-xl transition uppercase cursor-pointer"
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-xs rounded-xl transition uppercase cursor-pointer flex items-center justify-center gap-1"
                  >
                    Guardar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Floating Action Button (FAB) matching the requested "Registrar / Escanear" on the sidebar/bottom right */}
      <div className="fixed bottom-6 right-6 z-40">
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsScanModalOpen(true)}
          className="flex items-center gap-2.5 px-6 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-heavy uppercase tracking-wider text-xs sm:text-sm rounded-full shadow-2xl transition-all border border-emerald-500 cursor-pointer text-center font-bold"
          style={{ boxShadow: '0 10px 25px -5px rgba(16, 185, 129, 0.4)' }}
        >
          <QrCode className="w-5 h-5 animate-pulse text-white" />
          <span>Escanear QR / Registrar</span>
        </motion.button>
      </div>

      {/* 5d. Scanning Modal Drawer overlay */}
      <AnimatePresence>
        {isScanModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              transition={{ type: "spring", damping: 25, stiffness: 350 }}
              className="bg-white rounded-[32px] border border-slate-250 shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="bg-[#1565C0] text-white p-5 px-6 flex items-center justify-between shadow-md">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h.01M16 20h2M12 16h2" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base uppercase tracking-wider">Escáner de Asistencia QR</h3>
                    <p className="text-[10.5px] text-blue-105 font-medium">Lectura instantánea de credenciales "Luz del Pacífico"</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* SIMULATE RANDOM SCAN BUTTON inside the heading for instant school testing */}
                  <button
                    type="button"
                    onClick={() => {
                      const activeStudentsList = students.filter(s => s.status === 'Activo');
                      if (activeStudentsList.length === 0) {
                        alert('Por favor, registre o cargue estudiantes antes de simular.');
                        return;
                      }
                      const randomStudent = activeStudentsList[Math.floor(Math.random() * activeStudentsList.length)];
                      
                      // Trigger normal logic
                      handleScanQRCode(randomStudent.id, 'Entrada');
                      
                      // Open successful prompt
                      setShowScanSuccessModal({
                        nombre: randomStudent.name,
                        curso: randomStudent.grade,
                        id: randomStudent.id
                      });
                    }}
                    className="flex items-center gap-1.5 p-2 px-3.5 bg-[#4CAF50] hover:bg-emerald-500 text-white font-extrabold text-[10px] uppercase rounded-full tracking-wider shadow active:scale-95 transition cursor-pointer"
                    title="Simular el escaneo de un alumno al azar para pruebas rápidas"
                  >
                    <span>⚡ Simular Demo</span>
                  </button>

                  <button
                    onClick={() => setIsScanModalOpen(false)}
                    className="p-2 hover:bg-white/10 rounded-full text-slate-200 hover:text-white transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Main modal contents containing the powerful QRScanner component */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-[#F4F8FF]">
                <QRScanner
                  onScan={(code, mode) => {
                    handleScanQRCode(code, mode);
                    const matched = students.find(s => s.id === code.trim() || s.id.toLowerCase() === code.trim().toLowerCase());
                    if (matched && matched.status === 'Activo') {
                      setShowScanSuccessModal({
                        nombre: matched.name,
                        curso: matched.grade,
                        id: matched.id
                      });
                    }
                  }}
                  isLoading={false}
                  students={students}
                  onBulkLoad={handleBulkLoad}
                />
              </div>

              <div className="p-4 bg-slate-50 border-t border-slate-150 flex justify-end gap-3 px-6">
                <button
                  type="button"
                  onClick={() => setIsScanModalOpen(false)}
                  className="px-6 py-2.5 bg-slate-800 hover:bg-slate-750 text-slate-200 hover:text-white font-bold text-xs uppercase rounded-xl tracking-wider transition cursor-pointer"
                >
                  Regresar al Panel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Flutter-style showDialog AlertDialog popups */}
      <AnimatePresence>
        {showScanSuccessModal && (
          <div className="fixed inset-0 z-55 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white border rounded-[24px] max-w-sm w-full p-6 shadow-2xl relative text-center"
            >
              {/* Green check sphere */}
              <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto mb-4 animate-[pulse_2s_infinite]">
                <svg className="w-8 h-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <h3 className="text-lg font-black text-slate-850 leading-tight uppercase mb-1.5 font-sans">
                QR Escaneado con Éxito
              </h3>
              
              <div className="bg-slate-50 rounded-2xl p-4 mb-4 border border-slate-150 text-left">
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Estudiante:</p>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">{showScanSuccessModal.nombre}</p>
                
                <p className="text-[10px] uppercase font-bold text-[#1565C0] tracking-wider mt-2">Curso / Grado:</p>
                <p className="text-[11.5px] font-bold text-slate-650 mt-0.5">{showScanSuccessModal.curso}</p>
                
                <p className="text-[10px] uppercase font-bold text-slate-440 tracking-wider mt-2 font-mono">Código:</p>
                <p className="text-[11px] font-extrabold font-mono text-cyan-700 mt-0.5">{showScanSuccessModal.id}</p>
              </div>

              <p className="text-[12.5px] text-slate-500 leading-normal mb-5 px-1 font-sans">
                Asistencia registrada correctamente.
              </p>

              <button
                type="button"
                onClick={() => setShowScanSuccessModal(null)}
                className="w-full py-3 bg-[#1565C0] hover:bg-[#1E88E5] text-white font-black uppercase text-xs tracking-wider rounded-xl transition cursor-pointer shadow-md hover:shadow-lg active:scale-95"
              >
                Aceptar
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Installation Support Modal Dialog Overlay */}
      <AnimatePresence>
        {isInstallerOpen && (
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="max-w-4xl w-full"
            >
              <AndroidInstaller
                forceOpen={true}
                onClose={() => setIsInstallerOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Quick Print Attendance Report Modal Dialog Overlay */}
      <AnimatePresence>
        {isPrintModalOpen && (
          <PrintAttendanceModal
            isOpen={isPrintModalOpen}
            onClose={() => setIsPrintModalOpen(false)}
            students={students}
            attendance={attendance}
            sessionName={session ? session.name : undefined}
          />
        )}
      </AnimatePresence>

      {/* 6. Professional Footer Credits */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 text-[11px] py-6 select-none">
        <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-12 xl:px-16 flex flex-col md:flex-row items-center justify-between gap-4">
          <div>
            <p className="font-bold text-slate-300 uppercase tracking-widest text-[9.5px]">Unidad Educativa Luz del Pacífico</p>
            <p className="mt-0.5 text-slate-500">Jaramijó · Manabí · Ecuador. Canal de Registro Autogestionado Estudiantil de Códigos.</p>
          </div>
          <p className="text-slate-500 font-mono text-[10px]">
            © {currentTime.getFullYear()} · Versión Offline Auto-Persistente v1.4.0
          </p>
        </div>
      </footer>

    </div>
  );
}
