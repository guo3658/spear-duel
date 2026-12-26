// A previous server can serve a new game.js from the same directory.
// Only the home screen may fall back to the built-in rules.
export async function readService<T>(path: string, message: string, timeout = 5000): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    const response = await fetch(path, { cache: 'no-store', signal: controller.signal })
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
      throw Error(message)
    return await response.json()
  } catch {
    throw Error(message)
  } finally {
    clearTimeout(timer)
  }
}

type Directory = { active: string; list: { id: string; name: string }[] }
const unavailable = '无法读取版本列表，请重启最新版游戏服务后刷新页面'
const validId = (id: unknown) => typeof id === 'string' && /^(standard|[a-f0-9]{64})$/.test(id)
export async function directory() {
  const data = await readService<Directory>('/books', unavailable)
  if (
    !validId(data?.active) ||
    !Array.isArray(data.list) ||
    !data.list.every((v) => validId(v?.id) && typeof v.name === 'string') ||
    !data.list.some((v) => v.id === 'standard') ||
    !data.list.some((v) => v.id === data.active)
  )
    throw Error(unavailable)
  return data
}

export async function homeBook() {
  const index = await directory().catch(() => null)
  return { id: index?.active ?? 'standard', fallback: !index }
}
