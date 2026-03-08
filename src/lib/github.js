const BASE = 'https://api.github.com'

export class GitHubError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'GitHubError'
    this.status = status
  }
}

export function parseGitHubUrl(url) {
  const trimmed = url.trim().replace(/\/$/, '')
  // Match https://github.com/owner/repo or github.com/owner/repo
  const match = trimmed.match(/(?:https?:\/\/)?github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/)
  if (!match) {
    throw new GitHubError('Invalid GitHub repository URL. Expected format: https://github.com/owner/repo', 400)
  }
  return { owner: match[1], repo: match[2] }
}

const MAX_RETRIES = 3

async function apiFetch(path, token, attempt = 0) {
  const headers = { Accept: 'application/vnd.github.v3+json' }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${BASE}${path}`, { headers })

  if (res.status === 404) {
    throw new GitHubError('Repository not found (404). Check the URL and ensure the repo is public.', 404)
  }

  if (res.status === 429 || (res.status === 403 && res.headers.get('X-RateLimit-Remaining') === '0')) {
    if (attempt < MAX_RETRIES) {
      const retryAfter = res.headers.get('Retry-After')
      const resetHeader = res.headers.get('X-RateLimit-Reset')
      let delayMs

      if (retryAfter) {
        delayMs = parseInt(retryAfter) * 1000
      } else if (resetHeader) {
        delayMs = Math.max(0, parseInt(resetHeader) * 1000 - Date.now())
      } else {
        delayMs = Math.min(1000 * 2 ** attempt, 30_000)
      }

      await new Promise(resolve => setTimeout(resolve, delayMs))
      return apiFetch(path, token, attempt + 1)
    }

    const reset = res.headers.get('X-RateLimit-Reset')
    const resetTime = reset ? new Date(parseInt(reset) * 1000).toLocaleTimeString() : 'soon'
    throw new GitHubError(`GitHub API rate limit exceeded. Resets at ${resetTime}.`, 429)
  }

  if (!res.ok) {
    throw new GitHubError(`GitHub API error: ${res.status} ${res.statusText}`, res.status)
  }

  return res
}

export async function fetchRepoTree(owner, repo, token) {
  const res = await apiFetch(`/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`, token)
  const data = await res.json()

  if (!data.tree) {
    throw new GitHubError('Could not read repository tree.', 500)
  }

  // Return blob entries only (not trees/subtrees)
  return data.tree.filter(item => item.type === 'blob').map(item => item.path)
}

export async function fetchFileContent(owner, repo, path, token) {
  const res = await apiFetch(`/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}`, token)
  const data = await res.json()

  if (data.encoding !== 'base64' || !data.content) {
    throw new GitHubError(`Could not decode file: ${path}`, 500)
  }

  return atob(data.content.replace(/\n/g, ''))
}

export async function getRateLimit(token) {
  try {
    const res = await apiFetch('/rate_limit', token)
    const data = await res.json()
    return {
      remaining: data.rate.remaining,
      limit: data.rate.limit,
      reset: new Date(data.rate.reset * 1000),
    }
  } catch {
    return null
  }
}

export function extractRateLimitFromHeaders(headers) {
  const remaining = headers.get('X-RateLimit-Remaining')
  const limit = headers.get('X-RateLimit-Limit')
  if (remaining !== null) {
    return { remaining: parseInt(remaining), limit: parseInt(limit) || 60 }
  }
  return null
}
