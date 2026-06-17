import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.luzdelpacifico.asistencia',
  appName: 'Asistencia de la Unidad Educativa Luz del Pacífico',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
