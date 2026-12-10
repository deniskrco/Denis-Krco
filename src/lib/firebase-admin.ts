import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

const projectId =
  process.env['VITE_FIREBASE_PROJECT_ID'] ||
  process.env['FIREBASE_PROJECT_ID'] ||
  process.env['GOOGLE_CLOUD_PROJECT'];

const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

export const adminAuth: Auth | null = adminApp ? getAuth(adminApp) : null;
