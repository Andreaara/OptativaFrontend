const BASE_URL = import.meta.env.VITE_API_URL;

if (!BASE_URL) {
    console.warn('Advertencia: VITE_API_URL no está definida en el archivo .env');
}

export async function apiFetch(endpoint, options = {}) {
    const token = localStorage.getItem('token');

    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
    };

    const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

    const response = await fetch(url, {
        ...options,
        headers,
    });

    const rawText = await response.text();
    let data = null;

    if (rawText) {
        try {
            data = JSON.parse(rawText);
        } catch {
            data = { message: rawText };
        }
    }

    if (!response.ok) {
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('usuario');
        }
        const mensajeError =
            (data && (data.error || data.message)) ||
            `Error HTTP ${response.status}: ${response.statusText || 'Error en el servidor'}`;
        throw new Error(mensajeError);
    }

    return data;
}