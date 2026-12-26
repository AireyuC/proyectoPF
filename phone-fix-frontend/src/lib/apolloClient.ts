import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';

// URL del backend GraphQL obtenida dinámicamente de las variables de entorno
// Si se accede desde un dispositivo móvil en la misma red Wi-Fi, resuelve dinámicamente la IP del host
const getApiUri = () => {
  if (typeof window !== 'undefined') {
    // En producción bajo HTTPS (dominio DuckDNS o dominio propio), apunta al origen seguro
    if (window.location.protocol === 'https:') {
      return `${window.location.origin}/graphql/`;
    }
    const currentHost = window.location.hostname;
    if (currentHost && currentHost !== 'localhost' && currentHost !== '127.0.0.1') {
      try {
        const envUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/graphql/';
        const parsed = new URL(envUrl);
        if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
          parsed.hostname = currentHost;
          return parsed.toString();
        }
      } catch {
        return `http://${currentHost}:8000/graphql/`;
      }
    }
  }
  return import.meta.env.VITE_API_URL || 'http://localhost:8000/graphql/';
};

const customFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (
    typeof window !== 'undefined' &&
    !window.location.pathname.startsWith('/login') &&
    !window.location.pathname.startsWith('/captura-movil') &&
    !window.location.pathname.startsWith('/camera-session') &&
    !window.location.pathname.startsWith('/firma')
  ) {
    try {
      const cloned = response.clone();
      const json = await cloned.json();
      if (
        Array.isArray(json?.errors) &&
        json.errors.some((e: any) => typeof e?.message === 'string' && e.message.includes('No autenticado:'))
      ) {
        window.dispatchEvent(new Event('phonefix:auth-expired'));
      }
    } catch {
      // Ignorar respuestas que no sean JSON
    }
  }
  return response;
};

const httpLink = createHttpLink({
  uri: getApiUri(),
  fetch: customFetch,
});

// Link de autenticación para inyectar el JWT en cada petición
const authLink = setContext((_, { headers }) => {
  // Obtenemos el token almacenado
  const token = localStorage.getItem('jwt_token');
  
  // Retornamos los headers con la autorización, manteniendo otros si existen
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
    }
  };
});

// Inicializamos el cliente
export const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache()
});
