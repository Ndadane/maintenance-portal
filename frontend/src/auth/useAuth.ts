import { createContext, useContext } from "react"

export interface AuthUser {
	email: string
	fullName: string
	roles: string[]
}

export interface AuthContextValue {
	user: AuthUser | null
	isLandlord: boolean
	isTenant: boolean
	// true when the person was logged out because their session ran out
	sessionExpired: boolean
	login: (email: string, password: string) => Promise<AuthUser>
	register: (email: string, password: string, fullName: string, role: "Landlord" | "Tenant") => Promise<void>
	logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
	const ctx = useContext(AuthContext)
	if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
	return ctx
}
