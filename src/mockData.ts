/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Student, AttendanceRecord } from './types';

// Compact representation of all official 89 students from "U.E. Luz del Pacífico"
const RAW_STUDENTS_CSV = [
  "1353922634,ALONZO ANCHUNDIA GABRIELA",
  "1354002519,ALVAREZ MERO IKER EDUARDO",
  "2451458679,ANCHUNDIA ANCHUNDIA EZEQUIEL JEREMIAS",
  "1353353145,ARCENTALES MEDINA BIANCA JULIETH",
  "1353773250,ARCENTALES MERO DARLYN GERARD",
  "1354142836,ARCENTALES MERO JOSE ANTONIO",
  "1353421405,ARCENTALES PEREZ ELIAN GAEL",
  "1353607581,ARCENTALES ROSADO YERICK EITHAN",
  "1352763948,AVEIGA MACIAS ELIAS ABDIEL",
  "1352799926,AVILA MERO SEBASTIAN ALEJANDRO",
  "1352960577,BRAVO MERO MILAN BRYANT",
  "1308662608,BRIONES CARRANZA ALEXA SARAHI",
  "1353773102,BRIONES CARRANZA JAVIERA JALETH",
  "1353404559,BRIONES MERO AMY SOFIA",
  "1353328360,BURGOS DELGADO MATTHEW ELIAS",
  "1353773532,CALVACHE MACIAS SOLANGE STHEFANIA",
  "1352984213,CASTRO VELEZ MIA ADRIANA",
  "1353556200,CEDEÑO MARIN OSTIN JAVIER",
  "1352988883,CEVALLOS MENDOZA THIAGO JARED",
  "1353044587,CHILAN DELGADO EMILY LUCERO",
  "1352911885,DELGADO CASTILLO IKER YAREN",
  "1353079492,DELGADO CLARKE MACINTIRE MAIK DILAN",
  "1352569444,DELGADO DELGADO SHEYLA VALESKA",
  "1352112427,DELGADO ZAMBRANO IAM YADID",
  "1353776360,ESPINAL SOLORZANO AMELIA NATALIA",
  "1353566795,FERNANDEZ TORRES JOSHUA BENJAMIN",
  "2451395608,FIGUEROA ORTEGA SARA ANAHÍ",
  "0966362659,FRANCO RODRIGUEZ KEIDY NAIARA",
  "1352615122,GUEVARA CHAVEZ FERNANDA DOMENICA",
  "1353219908,GUEVARA CHAVEZ FERNANDO ARIEL",
  "1353966367,INTRIAGO CHAVEZ PAMELA YEIDI",
  "1252859119,JAMA PALMA ENZO ISMAEL",
  "1354124099,LOOR MOREIRA IKER NAYIB",
  "1352322497,MACIAS MACIAS CARLOS ISMAEL",
  "1353796871,MARIN GUADAMUD ALAIN ALEXANDER",
  "1352894099,MARTINEZ MERO EMILY YUSMARI",
  "1353441494,MAYA MERO ERICK EMANUEL",
  "1354002501,MEDRANDA ZAMBRANO JOSE DAVID",
  "0962315115,MEJIA YAGUAL LIAM THADEO",
  "1353945379,MERO CASTRO BRITXY ALESSIA",
  "1353629494,MERO CHAVEZ MANYERLI MONSERRATE",
  "1353944067,MERO CHICHANDA JORDANA ARLETH",
  "1353666249,MERO DELGADO JAYDEN MIGUEL",
  "1352669210,MERO GARCIA MATHIAS ELIAN",
  "1354173336,MERO LOOR EVANS",
  "1353732819,MERO QUIROZ ZOE MILAGRO",
  "1353421256,MERO ROSADO EILEEN JULIETH",
  "1353423146,MERO SUPO NATDU DALIANG",
  "1353552472,MERO ZAMBRANO ABBY",
  "1353723289,MOREIRA ESPINAL KIARA ISABEL",
  "1353400235,MOREIRA MERO AMELIA ZEYNET",
  "0751992550,MOSQUERA MACAY GABRIEL ALEJANDRO",
  "1353165663,MOSQUERA VILLEGAS KENNY KALETH",
  "1354104018,MUÑOZ FERNANDEZ SOFIA SULEINMA",
  "0965033459,MUÑOZ SANCHEZ JOHAN ALEXANDER",
  "1353888413,NEVAREZ LUCAS WILLIAN MATHIAS",
  "1352774457,Ngu Anchundia Heavenlyn Caroline",
  "1352510166,PALMA ALVAREZ ALICE ISABELLA",
  "13535533036,PARRAGA MERO KEYSHA ELIZABETH",
  "1252377369,PICO OLVERA EMILY NORELYS",
  "1352089708,PILLAJO ARCENTALES ELIATH ANDRES",
  "1353373176,PILLAJO ARCENTALES NATHAN ANDRES",
  "13535560426,QUIJIJE CASTRO OHANA POULETT",
  "1353396714,QUIJIJE LUCAS DOMENICA MONSERRATE",
  "1354043414,QUIROZ CEDEÑO MARIA BELEN",
  "1353721168,REYES MOREIRA MÍA JAZLYN",
  "1352890899,RIVERA MUENTES JACOB ADRIEL",
  "1352408619,RIVERA MUENTES JOEL ADRIAN",
  "1354142869,RIVERA MUENTES JONAH ANDREY",
  "1353442161,RODAS CEDEÑO SARAH AYLIN",
  "1353217951,ROSADO QUIJIJE HEIDY NOELIA",
  "1352146953,SANTOS MACIAS ALEJANDRO SEBASTIAN",
  "0962526455,TIGRERO BURGOS SAMUEL ALEJANDRO",
  "0965978703,TORRES CHOEZ MAXIMILIANO JESUS",
  "1353615584,TUAREZ BAILON MESIASH EMMIR",
  "1353644949,VALENCIA VELEZ JONAS ELIAS",
  "1352865453,VELASQUEZ CEVALLOS BRIANNA ARLETTE",
  "1353777723,VELEZ ANCHUNDIA MATTHEW BENJAMIN",
  "1353396177,VELEZ ANCHUNDIA PATRICK MICHAELL",
  "0961299880,ZAMBRANO CASTRO ARIANA ZHARICK",
  "0963446752,ZAMBRANO CASTRO CALEB EZEQUIEL",
  "1353871484,ZAMBRANO DELGADO SEBASTIAN VALENTIN",
  "1352824542,ZAMBRANO ROLDAN CAMILIA ALEXANDRA",
  "1352585820,ALVARADO ROLDAN MELANIE JULIANA",
  "1352720336,DELGADO ARCENTALES CRISTHIAN ISAAAC",
  "851578468,PARRALES ESPINAL GHYBRAIS  AZAEL",
  "1352276867,MACIAS MERO JOSUE",
  "1351755788,DELGADO ARCENTALES  MAYERLI",
  "2150787048,SALAZAR ESPINO FERNANDO"
];

// Generates dynamic, fully synchronized objects for each student in Luz del Pacífico
export const INITIAL_STUDENTS: Student[] = RAW_STUDENTS_CSV.map((row, index) => {
  const parts = row.split(',');
  const idStr = parts[0].trim();
  const nameStr = parts[1].trim();

  // Ecuadorian School courses/grades mapping for statistics representation
  const courses = [
    "8vo Año de Básica",
    "9no Año de Básica",
    "10mo Año de Básica",
    "1ero de Bachillerato"
  ];
  
  // Distribute deterministic grades and parallels based on index
  const gradeNo = index % courses.length;
  const parallelLetter = (index % 2 === 0) ? "Paralelo A" : "Paralelo B";
  const grade = `${courses[gradeNo]} - ${parallelLetter}`;

  return {
    id: idStr,
    name: nameStr,
    grade: grade,
    shift: "Matutina" as const,
    phone: `0990${idStr.slice(-6)}`,
    status: "Activo" as const,
    createdAt: new Date().toISOString(),
    parametros: `?id=${idStr}&nombre=${encodeURIComponent(nameStr)}`,
    urlDoGet: `https://script.google.com/macros/s/AKfycbxwRW6KDfIjR-blv9xK4AWyGoVw8hrp4qlev2kOvrbAUhGhp-eyz6-MF6V4JSKKdMcM/exec?id=${idStr}&nombre=${encodeURIComponent(nameStr)}`,
    urlQR: `https://qrcode.tec-it.com=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FAKfycbxwRW6KDfIjR-blv9xK4AWyGoVw8hrp4qlev2kOvrbAUhGhp-eyz6-MF6V4JSKKdMcM%2Fexec%3Fid%3D${idStr}%26nombre%3D${encodeURIComponent(nameStr)}`
  };
});

export function generateMockAttendance(students: Student[]): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const activeStudents = students.filter(s => s.status === 'Activo');

  const dates = [
    '2026-06-08', // Lunes anterior
    '2026-06-09', // Martes
    '2026-06-10', // Miércoles
    '2026-06-11', // Jueves
    '2026-06-12'  // Viernes
  ];

  dates.forEach(date => {
    activeStudents.forEach(student => {
      const hash = student.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) + date.charCodeAt(9);
      const mod = hash % 25;

      let status: 'Presente' | 'Atraso' | 'Falta' | 'Justificado' = 'Presente';
      let entryTime = '07:15:32';

      if (mod === 0) {
        status = 'Falta';
      } else if (mod === 1) {
        status = 'Justificado';
      } else if (mod === 2 || mod === 3) {
        status = 'Atraso';
        entryTime = '07:44:15';
      } else {
        const minRand = String(10 + (hash % 10)).padStart(2, '0');
        const secRand = String(hash % 60).padStart(2, '0');
        entryTime = `07:${minRand}:${secRand}`;
      }

      records.push({
        id: `${student.id}-${date}`,
        studentId: student.id,
        timestamp: `${date}T${entryTime}.000Z`,
        date: date,
        status: status,
        notes: status === 'Justificado' ? 'Justificado por representante médico.' : undefined
      });
    });
  });

  return records;
}
