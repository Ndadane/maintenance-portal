import { useState, type ReactNode } from "react"
import { api } from "../api/client"
import type { AuthResponse } from "../api/types"
import { AuthContext, type AuthUser } from "./useAuth"

function loadUser(): AuthUser | null {
	const raw = localStorage.getItem("user")
	return raw ? (JSON.parse(raw) as AuthUser) : null
}

export function AuthProvider({ children }: { children: ReactNode }) {
	const [user, setUser] = useState<AuthUser | null>(loadUser)

	function store(res: AuthResponse) {
		localStorage.setItem("token", res.token)
		const authUser = { email: res.email, fullName: res.fullName, roles: res.roles }
		localStorage.setItem("user", JSON.stringify(authUser))
		setUser(authUser)
	}

	async function login(email: string, password: string) {
		const res = await api.post<AuthResponse>("/auth/login", { email, password })
		store(res)
	}

	async function register(email: string, password: string, fullName: string, role: "Landlord" | "Tenant") {
		const res = await api.post<AuthResponse>("/auth/register", { email, password, fullName, role })
		store(res)
	}

	function logout() {
		localStorage.removeItem("token")
		localStorage.removeItem("user")
		setUser(null)
	}

	const isLandlord = user?.roles.includes("Landlord") ?? false
	const isTenant = user?.roles.includes("Tenant") ?? false

	return (
		<AuthContext.Provider value={{ user, isLandlord, isTenant, login, register, logout }}>
			{children}
		</AuthContext.Provider>
	)
}
