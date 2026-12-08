import { useState } from "react"
import { useNavigate, Link } from "react-router-dom"
import { useAuth } from "../auth/useAuth"
import { ApiError } from "../api/client"
import { FormShell, TextField } from "../components/FormShell"

export function LoginPage() {
    const { login, sessionExpired } = useAuth()
    const navigate = useNavigate()
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setLoading(true)
        try {
            // login() hands back the user it just stored. Reading isLandlord from
            // the hook here would give the value from before login finished.
            const loggedIn = await login(email, password)
            navigate(loggedIn.roles.includes("Landlord") ? "/landlord" : "/tenant")
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormShell
            title="Log in"
            lead="Welcome back. Sign in to manage your maintenance requests."
            notice={sessionExpired ? "Your session has expired. Please log in again." : undefined}
            error={error}
            onSubmit={handleSubmit}
            footer={
                <>
                    Need an account?{" "}
                    <Link className="font-semibold text-brand hover:underline" to="/register">
                        Register
                    </Link>
                </>
            }
        >
            <TextField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <TextField label="Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <Link to="/forgot-password" className="-mt-2 self-end text-sm font-medium text-brand hover:underline">
                Forgot password?
            </Link>
            <button type="submit" disabled={loading} className="mp-btn mp-btn-primary mt-1 w-full justify-center">
                {loading ? "Logging in…" : "Log in"}
            </button>
            <Link to="/" className="text-center text-sm text-muted transition hover:text-brand">
                ← Back to home
            </Link>
        </FormShell>
    )
}
