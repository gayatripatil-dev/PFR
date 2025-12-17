
// src/main.tsx
import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './pages/App';
import './styles/index.css';

const container = document.getElementById('root');

if (!container) {
  // Avoid hard crash; tell us what's wrong in dev tools
  console.error('❌ Root element #root not found in index.html');
} else {
  const root = createRoot(container);

  // StrictMode causes extra render/effect runs in development only (useful for catching side-effects).
  // It does NOT affect production. You can disable it temporarily while debugging duplicates.
  // Docs: https://react.dev/reference/react/StrictMode
  const tree = import.meta.env.DEV ? (
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>
  ) : (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );

  root.render(tree);
}
