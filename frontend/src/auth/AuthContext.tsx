import { useEffect, useState, type ReactNode } from "react"
import { api } from "../api/client"
import type { AuthResponse } from "../api/types"
import { AuthContext, type AuthUser } from "./useAuth"
import { clearSession, readStoredSession, saveSession, SESSION_EXPIRED_EVENT } from "./session"

export function AuthProvider({ children }: { children: ReactNode }) {
	// Read storage once, on first render.
	const [initial] = useState(readStoredSession)
	const [user, setUser] = useState<AuthUser | null>(initial.user)
	const [sessionExpired, setSessionExpired] = useState(initial.expired)

	// The API client announces a dead token; dropping the user here makes
	// ProtectedRoute / RequireAnyRole send them to /login by themselves.
	useEffect(() => {
		function onExpired() {
			setUser(null)
			setSessionExpired(true)
		}
		window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
		return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
	}, [])

	function store(res: AuthResponse): AuthUser {
		const authUser = { email: res.email, fullName: res.fullName, roles: res.roles }
		saveSession(res.token, authUser)
		setUser(authUser)
		setSessionExpired(false)
		return authUser
	}

	async function login(email: string, password: string) {
		const res = await api.post<AuthResponse>("/auth/login", { email, password })
		return store(res)
	}

	async function register(email: string, password: string, fullName: string, role: "Landlord" | "Tenant") {
		const res = await api.post<AuthResponse>("/auth/register", { email, password, fullName, role })
		store(res)
	}

	function logout() {
		clearSession()
		setUser(null)
		setSessionExpired(false)
	}

	const isLandlord = user?.roles.includes("Landlord") ?? false
	const isTenant = user?.roles.includes("Tenant") ?? false

	return (
		<AuthContext.Provider value={{ user, isLandlord, isTenant, sessionExpired, login, register, logout }}>
			{children}
		</AuthContext.Provider>
	)
}
