import React from 'react';
import { useToast, type ToastType, type ToastMessage } from '../../stores/useUIStore.js';
import { ToastViewport } from './ToastViewport.js';

export type { ToastType, ToastMessage };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <ToastViewport />
    </>
  );
}

export { useToast };
