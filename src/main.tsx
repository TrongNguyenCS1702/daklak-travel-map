import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import OfflineNotice from './offline/OfflineNotice';
import './ui/fonts.css';
import './ui/tokens.css';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OfflineNotice />
    <App />
  </StrictMode>,
);
