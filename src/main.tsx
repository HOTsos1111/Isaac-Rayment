import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import WebXRPolyfill from 'webxr-polyfill';
import App from './App.tsx';
import './index.css';

// Initialize WebXR Polyfill for Safari/iOS support
const polyfill = new WebXRPolyfill();
console.log('WebXR Polyfill initialized. navigator.xr exists:', !!navigator.xr);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
