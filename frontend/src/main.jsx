import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { EcosystemProvider } from '@zedux/react';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <EcosystemProvider>
      <App />
    </EcosystemProvider>
  </StrictMode>,
);
