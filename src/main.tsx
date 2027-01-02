import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
import { PrintPage } from '@/components/PrintPage';
import { parsePrintPayloadFromHash } from '@/utils/printUrl';
import '@/styles/global.css';

const printPayload = parsePrintPayloadFromHash(window.location.hash);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {printPayload ? <PrintPage payload={printPayload} /> : <App />}
  </StrictMode>
);
