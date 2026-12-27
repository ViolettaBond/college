export const API_BASE =
    import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:8000/api');

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const token = localStorage.getItem('token');
    const response = await fetch(`${API_BASE}${path}`, {
        ...init,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...init?.headers,
        },
    });
    if (!response.ok) {
        const payload = await response.json().catch(() => ({ message: 'Ошибка запроса' }));

        if (response.status === 401 && !['/auth/login', '/auth/register'].includes(path)) {
            localStorage.removeItem('token');
            localStorage.removeItem('userName');
            window.dispatchEvent(new Event('auth:expired'));
            throw new Error('Сессия истекла или токен недействителен. Войдите в систему ещё раз.');
        }

        throw new Error(payload.message || 'Ошибка запроса');
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
}

export async function uploadFile<T>(path: string, file: File): Promise<T> {
    const token = localStorage.getItem('token');
    const body = new FormData();
    body.append('file', file);
    const response = await fetch(`${API_BASE}${path}`, {
        method: 'POST',
        body,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
        const payload = await response.json().catch(() => ({ message: 'Ошибка загрузки файла' }));
        if (response.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('userName');
            localStorage.removeItem('userRole');
            localStorage.removeItem('userId');
            window.dispatchEvent(new Event('auth:expired'));
        }
        throw new Error(payload.message || 'Ошибка загрузки файла');
    }
    return response.json() as Promise<T>;
}

export async function saveDocuments(files: { name: string; data: string }[]) {
    for (const file of files) {
        const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
        const url = URL.createObjectURL(
            new Blob([bytes], {
                type: file.name.endsWith('.zip')
                    ? 'application/zip'
                    : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            }),
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        await new Promise((done) => setTimeout(done, 400));
    }
}
