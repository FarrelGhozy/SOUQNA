import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.js';
import { reloadForNewVersion } from './components/common/ErrorBoundary.js';
import './styles/index.css';

window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewVersion()) {
    event.preventDefault();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
