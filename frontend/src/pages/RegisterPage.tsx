import { useState } from "react"
import { useNavigate, Link } from "react-router-dom"
import { useAuth } from "../auth/useAuth"
import { ApiError } from "../api/client"
import { FormShell, TextField } from "../components/FormShell"

export function RegisterPage() {
    const { register } = useAuth()
    const navigate = useNavigate()
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [fullName, setFullName] = useState("")
    const [role, setRole] = useState<"Landlord" | "Tenant">("Landlord")
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setLoading(true)
        try {
            await register(email, password, fullName, role)
            navigate(role === "Landlord" ? "/landlord" : "/tenant")
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.")
        } finally {
            setLoading(false)
        }
    }

    return (
        <FormShell
            title="Create your account"
            lead="Start tracking maintenance with a permanent, photo-backed record."
            error={error}
            onSubmit={handleSubmit}
            footer={
                <>
                    Already have an account?{" "}
                    <Link className="font-semibold text-brand hover:underline" to="/login">
                        Log in
                    </Link>
                </>
            }
        >
            <TextField label="Full name" required value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
            <TextField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <TextField label="Password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium text-ink">I am a</span>
                <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as "Landlord" | "Tenant")}
                    className="mp-input"
                >
                    <option value="Landlord">Landlord</option>
                    <option value="Tenant">Tenant</option>
                </select>
            </label>
            <button type="submit" disabled={loading} className="mp-btn mp-btn-primary mt-1 w-full justify-center">
                {loading ? "Creating account…" : "Create account"}
            </button>
            <Link to="/" className="text-center text-sm text-muted transition hover:text-brand">
                ← Back to home
            </Link>
        </FormShell>
    )
}
