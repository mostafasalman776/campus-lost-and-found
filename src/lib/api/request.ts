/** The HTTP part of the API client, free of browser globals so the BDD steps use it too. */
export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type Fetch = (path: string, init: RequestInit) => Promise<Response>

export function createRequest(fetchImpl: Fetch) {
  return async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const response = await fetchImpl(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new ApiError(data?.message ?? response.statusText, response.status)
    return data as T
  }
}
