import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase App once safely
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

// default spreadsheet from user request
export const SPREADSHEET_ID = '1G8B8B0pqENgnBgHiVXXz1mzjzh89GfcGQ7Stl8KoveQ';
export const DRIVE_FOLDER_ID = '1MrRKHgM_lB5mNiy2G13iWwhExh7n6f8t';

const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/drive.file');

// Check if there is an existing access token in LocalStorage
let cachedAccessToken: string | null = null;
try {
  cachedAccessToken = localStorage.getItem('google_access_token');
} catch (e) {
  console.error('LocalStorage not available for Google token caching', e);
}

let isSigningIn = false;

export const initSheetsAuth = (
  onSuccess: (user: User, token: string) => void,
  onFailure: () => void
) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      if (!cachedAccessToken) {
        cachedAccessToken = localStorage.getItem('google_access_token');
      }
      if (cachedAccessToken) {
        onSuccess(user, cachedAccessToken);
      } else {
        onFailure();
      }
    } else {
      cachedAccessToken = null;
      try {
        localStorage.removeItem('google_access_token');
      } catch (e) {}
      onFailure();
    }
  });
};

export const signInWithGoogleSheets = async () => {
  if (isSigningIn) return null;
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('No se pudo obtener el token de acceso de Google Sheets.');
    }
    cachedAccessToken = credential.accessToken;
    try {
      localStorage.setItem('google_access_token', cachedAccessToken);
    } catch (e) {}
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error) {
    console.error('Error de autenticación con Google:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const logoutGoogleSheets = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  try {
    localStorage.removeItem('google_access_token');
  } catch (e) {}
};

export const getCachedToken = () => cachedAccessToken;

let cachedSheetTitleForGid: string | null = null;

/**
 * Dynamically resolves the title of the sheet/tab with gid 1298928482.
 */
export const resolveSheetGid = async (token: string, gid: number = 1298928482): Promise<string> => {
  if (cachedSheetTitleForGid) return cachedSheetTitleForGid;
  
  try {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}?fields=sheets.properties(sheetId,title)`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      const match = (data.sheets || []).find((s: any) => s.properties?.sheetId === gid);
      if (match && match.properties?.title) {
        cachedSheetTitleForGid = match.properties.title;
        return cachedSheetTitleForGid;
      }
    }
  } catch (e) {
    console.error('Error resolving sheet title for GID:', e);
  }
  
  return 'Asistencia Estudiantes';
};

/**
 * Ensures the required sheets/tabs exist in the spreadsheet and have proper headers
 */
export const ensureSheetsExistAndSetup = async (token: string) => {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}?fields=sheets.properties(sheetId,title)`;
  
  try {
    const getRes = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
      },
    });
    
    if (!getRes.ok) {
      console.error('No se pudo obtener metadatos de Google Sheets:', await getRes.text());
      return false;
    }
    
    const data = await getRes.json();
    const sheets = data.sheets || [];
    
    const targetGid = 1298928482;
    const targetGidSheet = sheets.find((s: any) => s.properties?.sheetId === targetGid);
    let targetGidTitle = targetGidSheet?.properties?.title;
    
    const docenteSheetExist = sheets.some((s: any) => s.properties?.title === 'Accesos Docentes');
    const registradosSheetExist = sheets.some((s: any) => s.properties?.title === 'Estudiantes Registrados');
    
    const requestsToCreate: any[] = [];
    
    if (!targetGidSheet) {
      targetGidTitle = 'Asistencia Estudiantes';
      requestsToCreate.push({
        addSheet: {
          properties: {
            title: targetGidTitle,
            sheetId: targetGid,
          }
        }
      });
    }
    
    if (!docenteSheetExist) {
      requestsToCreate.push({
        addSheet: {
          properties: {
            title: 'Accesos Docentes',
          }
        }
      });
    }

    if (!registradosSheetExist) {
      requestsToCreate.push({
        addSheet: {
          properties: {
            title: 'Estudiantes Registrados',
          }
        }
      });
    }
    
    if (requestsToCreate.length > 0) {
      const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}:batchUpdate`;
      const updateRes = await fetch(updateUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: requestsToCreate
        })
      });
      
      if (!updateRes.ok) {
        console.error('Error al crear pestañas en Google Sheets:', await updateRes.text());
        return false;
      }
    }
    
    cachedSheetTitleForGid = targetGidTitle || 'Asistencia Estudiantes';
    
    const requiredSheets = [
      {
        title: 'Accesos Docentes',
        headers: ['Fecha y Hora', 'Evento', 'Docente / Responsable', 'Código', 'Observaciones']
      },
      {
        title: 'Estudiantes Registrados',
        headers: [
          'Fecha y Hora',
          'Cédula / ID',
          'Estudiante',
          'Curso / Paralelo',
          'Jornada',
          'ID Archivo Gafete (Drive)',
          'Enlace al Gafete (Drive)',
          'Estado de Registro'
        ]
      },
      {
        title: cachedSheetTitleForGid,
        headers: [
          'Fecha y Hora',
          'Tipo de Registro',
          'Cédula / ID',
          'Estudiante',
          'Curso / Paralelo',
          'Jornada',
          'Estado de Asistencia',
          'Notas / Observaciones'
        ]
      }
    ];
    
    for (const reqSheet of requiredSheets) {
      const checkUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${encodeURIComponent(reqSheet.title)}'!A1:1`;
      const checkRes = await fetch(checkUrl, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (!checkData.values || checkData.values.length === 0 || checkData.values[0].length === 0) {
          const writeUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/'${encodeURIComponent(reqSheet.title)}'!A1?valueInputOption=USER_ENTERED`;
          await fetch(writeUrl, {
            method: 'PUT',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              values: [reqSheet.headers]
            })
          });
        }
      }
    }
    
    return true;
  } catch (error) {
    console.error('Excepción al estructurar Google Sheets:', error);
    return false;
  }
};

/**
 * Appends a row of data to a specific Google Sheet tab
 */
export const appendRowToSpecificSheet = async (sheetName: string, values: any[]) => {
  if (!cachedAccessToken) {
    console.warn('Google Sheets: No hay token de autenticación configurado.');
    return false;
  }

  // Ensure sheet layout first (will check and skip if already exists)
  await ensureSheetsExistAndSetup(cachedAccessToken);

  const range = `'${sheetName}'!A1`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cachedAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        values: [values],
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`Error al guardar en la pestaña ${sheetName} de Google Sheets:`, errText);
      return false;
    }

    return true;
  } catch (error) {
    console.error(`Excepción al conectar con Google Sheets API en ${sheetName}:`, error);
    return false;
  }
};

/**
 * Appends a row of data to the Google Sheet template (legacy selector fallback)
 */
export const appendRowToSheets = async (values: any[]) => {
  return await appendRowToSpecificSheet('Accesos Docentes', values);
};

/**
 * Log docente login session in first sheet template folder
 */
export const logTeacherLoginToSheets = async (teacherName: string, teacherCode: string) => {
  const timestamp = new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
  const row = [
    timestamp,
    'ACCESO DOCENTE',
    teacherName,
    teacherCode,
    'Permiso de ingreso del docente concedido y sesión iniciada'
  ];
  return await appendRowToSpecificSheet('Accesos Docentes', row);
};

/**
 * Log scanned student attendance status in sheets
 */
export const logStudentAttendanceToSheets = async (
  studentId: string,
  studentName: string,
  grade: string,
  shift: string,
  status: string,
  notes: string = ''
) => {
  const token = cachedAccessToken;
  if (!token) return false;
  
  const sheetTitle = await resolveSheetGid(token);
  const timestamp = new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
  const row = [
    timestamp,
    'Ingreso',
    studentId,
    studentName,
    grade,
    shift,
    status,
    notes || 'Registro vía scanner QR'
  ];
  return await appendRowToSpecificSheet(sheetTitle, row);
};

/**
 * Log scanned student exit status in sheets
 */
export const logStudentExitToSheets = async (
  studentId: string,
  studentName: string,
  grade: string,
  shift: string,
  notes: string = ''
) => {
  const token = cachedAccessToken;
  if (!token) return false;
  
  const sheetTitle = await resolveSheetGid(token);
  const timestamp = new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
  const row = [
    timestamp,
    'Salida',
    studentId,
    studentName,
    grade,
    shift,
    'Salida',
    notes || 'Salida registrada vía scanner QR'
  ];
  return await appendRowToSpecificSheet(sheetTitle, row);
};

/**
 * Sync entire local history list safely to Google Sheet
 */
export const batchSyncAttendanceToSheets = async (
  records: any[],
  studentList: any[]
) => {
  if (!cachedAccessToken) return { success: false, count: 0 };
  
  const sheetTitle = await resolveSheetGid(cachedAccessToken);
  let successCount = 0;

  for (const record of records) {
    const student = studentList.find(s => s.id === record.studentId);
    if (!student) continue;

    // 1. Process Check-in (Ingreso) if timestamp is present
    if (record.timestamp) {
      const timestampFormatted = new Date(record.timestamp).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
      const row = [
        timestampFormatted,
        'Ingreso',
        student.id,
        student.name,
        student.grade,
        student.shift,
        record.status,
        record.notes || 'Sincronización masiva'
      ];
      const result = await appendRowToSpecificSheet(sheetTitle, row);
      if (result) successCount++;
    }

    // 2. Process Check-out (Salida) if exitTimestamp is present
    if (record.exitTimestamp) {
      const timestampFormatted = new Date(record.exitTimestamp).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
      const row = [
        timestampFormatted,
        'Salida',
        student.id,
        student.name,
        student.grade,
        student.shift,
        'Salida',
        record.notes || 'Sincronización masiva (Salida)'
      ];
      const result = await appendRowToSpecificSheet(sheetTitle, row);
      if (result) successCount++;
    }

    // 3. Fallback: If neither timestamp is present, but it's marked as Salida status
    if (!record.timestamp && !record.exitTimestamp) {
      const timestampFormatted = new Date(record.date || Date.now()).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
      const isExit = record.status === 'Salida';
      const row = [
        timestampFormatted,
        isExit ? 'Salida' : 'Ingreso',
        student.id,
        student.name,
        student.grade,
        student.shift,
        record.status,
        record.notes || 'Sincronización masiva'
      ];
      const result = await appendRowToSpecificSheet(sheetTitle, row);
      if (result) successCount++;
    }
  }

  return { success: true, count: successCount };
};

/**
 * Uploads a Base64 encoded QR badge image to Google Drive folder '1MrRKHgM_lB5mNiy2G13iWwhExh7n6f8t'.
 */
export const uploadQRToGoogleDrive = async (
  token: string,
  studentId: string,
  studentName: string,
  qrBase64DataUrl: string
): Promise<{ fileId: string; webViewLink: string } | null> => {
  try {
    const parts = qrBase64DataUrl.split(',');
    const base64Content = parts[1] || parts[0];
    if (!base64Content) return null;

    // Decode base64 to binary byte array
    const byteCharacters = atob(base64Content);
    const byteNumbers = new Uint8Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const blob = new Blob([byteNumbers], { type: 'image/png' });

    const metadata = {
      name: `Gafete_QR_${studentId}_${studentName.replace(/\s+/g, '_')}.png`,
      parents: [DRIVE_FOLDER_ID],
      mimeType: 'image/png'
    };

    const form = new FormData();
    form.append(
      'metadata',
      new Blob([JSON.stringify(metadata)], { type: 'application/json' })
    );
    form.append('file', blob);

    const response = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: form
      }
    );

    if (response.ok) {
      const data = await response.json();
      return { fileId: data.id, webViewLink: data.webViewLink };
    } else {
      console.error('Error al subir imagen a Google Drive:', await response.text());
    }
  } catch (error) {
    console.error('Excepción al subir imagen a Google Drive:', error);
  }
  return null;
};

/**
 * Registers a student's QR badge by uploading it to Google Drive and logging it to Google Sheets.
 */
export const registerStudentCredentialToSheetsAndDrive = async (
  token: string,
  student: any,
  qrBase64DataUrl: string
): Promise<{ success: boolean; driveUrl?: string; fileId?: string; error?: string }> => {
  try {
    // 1. Ensure sheet has appropriate setup (creates tabs/headers)
    const activeSetup = await ensureSheetsExistAndSetup(token);
    if (!activeSetup) {
      return { success: false, error: 'No se pudo verificar o configurar las hojas de Google Sheet.' };
    }

    // 2. Upload to Google Drive
    const driveUpload = await uploadQRToGoogleDrive(token, student.id, student.name, qrBase64DataUrl);
    if (!driveUpload) {
      return { success: false, error: 'Fallo al subir el código de gafete QR a Google Drive.' };
    }

    // 3. Append student log row into 'Estudiantes Registrados' worksheet
    const timestampFormatted = new Date().toLocaleString('es-EC', { timeZone: 'America/Guayaquil' });
    const row = [
      timestampFormatted,
      student.id,
      student.name,
      student.grade,
      student.shift,
      driveUpload.fileId,
      driveUpload.webViewLink,
      'Se registró correctamente el estudiante'
    ];

    const logged = await appendRowToSpecificSheet('Estudiantes Registrados', row);
    if (!logged) {
      return { success: false, error: 'Gafete subido a Google Drive, pero falló el registro en Google Sheets.' };
    }

    return {
      success: true,
      driveUrl: driveUpload.webViewLink,
      fileId: driveUpload.fileId
    };
  } catch (error: any) {
    console.error('Excepción al registrar credencial:', error);
    return { success: false, error: error.message || String(error) };
  }
};
