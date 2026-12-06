import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    gm_authFailure?: () => void;
    __gmpMapErrorCode?: string;
  }
}

function reportMapError(code: string) {
  window.__gmpMapErrorCode = code;
  window.dispatchEvent(new CustomEvent('gmp-map-error', {detail: code}));
}

window.gm_authFailure = () => {
  reportMapError('AUTH_FAILURE');
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  const codes = [
    'ApiTargetBlockedMapError',
    'ApiNotActivatedMapError',
    'RefererNotAllowedMapError',
    'BillingNotEnabledMapError',
    'InvalidKeyMapError',
    'ApiProjectMapError',
  ];
  for (const code of codes) {
    if (msg.includes(code)) {
      reportMapError(code);
      break;
    }
  }
};

createRoot(document.getElementById('root')!).render(<App />);
