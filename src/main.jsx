import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { StoreProvider } from './data';
import { AuthProvider } from './auth';
import { ToastProvider } from './components/Toast';
import { PwaProvider } from './pwa';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <ToastProvider>
      <PwaProvider>
        <AuthProvider>
          <StoreProvider>
            <App />
          </StoreProvider>
        </AuthProvider>
      </PwaProvider>
    </ToastProvider>
  </BrowserRouter>
);
// splash bawaan index.html dilepas setelah React tampil
requestAnimationFrame(() => document.getElementById('splash')?.classList.add('hide'));
setTimeout(() => document.getElementById('splash')?.remove(), 700);
