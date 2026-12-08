import type { AuthUser } from "./useAuth"

// Everything that touches the stored login lives here, so the API client and
// the auth context agree on key names and on what "expired" means.
// (Plain helpers in their own file: the react-refresh lint rule wants
// components and non-component exports kept apart.)

const TOKEN_KEY = "token"
const USER_KEY = "user"

// Fired when the API says our token is no longer valid. AuthContext listens.
export const SESSION_EXPIRED_EVENT = "mp:session-expired"

export function getToken(): string | null {
	try {
		return localStorage.getItem(TOKEN_KEY)
	} catch {
		return null
	}
}

function getStoredUserJson(): string | null {
	try {
		return localStorage.getItem(USER_KEY)
	} catch {
		return null
	}
}

export function saveSession(token: string, user: AuthUser) {
	localStorage.setItem(TOKEN_KEY, token)
	localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
	try {
		localStorage.removeItem(TOKEN_KEY)
		localStorage.removeItem(USER_KEY)
	} catch {
		// storage unavailable - nothing to clear
	}
}

// Reads the "exp" claim (seconds since 1970) from a JWT, as milliseconds.
// This only reads the token, it does not verify it: the server is still the
// authority. We use it purely to avoid showing a logged-in screen with a
// token we already know is dead. Returns null if the token can't be read.
function tokenExpiryMs(token: string): number | null {
	try {
		const part = token.split(".")[1]
		if (!part) return null
		const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")
		const payload = JSON.parse(atob(b64))
		return typeof payload.exp === "number" ? payload.exp * 1000 : null
	} catch {
		return null
	}
}

export function isTokenExpired(token: string, now = Date.now()): boolean {
	const expiry = tokenExpiryMs(token)
	// If we can't tell, assume it's fine and let the server decide.
	return expiry !== null && expiry <= now
}

function isAuthUser(value: unknown): value is AuthUser {
	if (typeof value !== "object" || value === null) return false
	const v = value as Record<string, unknown>
	return typeof v.email === "string" && typeof v.fullName === "string" && Array.isArray(v.roles)
}

// Called once when the app starts. Never throws: corrupted or stale data is
// cleared instead of crashing the app on load.
export function readStoredSession(): { user: AuthUser | null; expired: boolean } {
	const token = getToken()
	const raw = getStoredUserJson()

	if (!token || !raw) {
		if (token || raw) clearSession() // half a login is no login
		return { user: null, expired: false }
	}

	if (isTokenExpired(token)) {
		clearSession()
		return { user: null, expired: true }
	}

	try {
		const parsed: unknown = JSON.parse(raw)
		if (isAuthUser(parsed)) return { user: parsed, expired: false }
	} catch {
		// fall through to clearing below
	}
	clearSession()
	return { user: null, expired: false }
}

// Called by the API client on a 401. sentToken is the token that request
// carried: if the stored token has since changed (the person logged in again,
// possibly in another tab) this is a stale failure and we ignore it. That
// also means several requests failing together only expire the session once.
export function expireSession(sentToken: string) {
	if (getToken() !== sentToken) return
	clearSession()
	window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}
