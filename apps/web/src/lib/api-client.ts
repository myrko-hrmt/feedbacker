import { authClient } from './auth-client'

const API_URL = process.env.NEXT_PUBLIC_API_URL!

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const session = await authClient.getSession()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (session.data?.session?.token) {
    headers['Authorization'] = `Bearer ${session.data.session.token}`
  }
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }))
    throw new Error(error.message ?? `Request failed: ${res.status}`)
  }
  return res.json() as Promise<T>
}

export function get<T>(path: string): Promise<T> {
  return request<T>('GET', path)
}

export function post<T>(path: string, body?: unknown): Promise<T> {
  return request<T>('POST', path, body)
}

export function put<T>(path: string, body?: unknown): Promise<T> {
  return request<T>('PUT', path, body)
}

export function patch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>('PATCH', path, body)
}

export function del<T>(path: string): Promise<T> {
  return request<T>('DELETE', path)
}
