import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ApolloProvider } from '@apollo/client/react'
import { client } from './lib/apolloClient'
import { AuthProvider } from './context/AuthContext'
import './index.css'
import App from './App.tsx'

// Evitar que el scroll (rueda del mouse / trackpad) cambie accidentalmente los valores en cualquier <input type="number">
// Mantiene 100% activos los botones nativos de subir/bajar y las teclas ↑/↓.
document.addEventListener(
  'wheel',
  () => {
    const active = document.activeElement as HTMLElement | null;
    if (
      active &&
      active.tagName === 'INPUT' &&
      (active as HTMLInputElement).type === 'number'
    ) {
      active.blur();
    }
  },
  { passive: true }
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApolloProvider client={client}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ApolloProvider>
  </StrictMode>,
)

