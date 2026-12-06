import { useState } from "react"
import { Link } from "react-router-dom"
import { authApi } from "../api/auth"
import { friendlyError } from "../api/errorMessage"
import { FormShell, TextField } from "../components/FormShell"

export function ForgotPasswordPage() {
    const [email, setEmail] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [sent, setSent] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setLoading(true)
        try {
            await authApi.forgotPassword(email)
            setSent(true)
        } catch (err) {
            setError(friendlyError(err))
        } finally {
            setLoading(false)
        }
    }

    const backToLogin = (
        <Link className="font-semibold text-brand hover:underline" to="/login">
            ← Back to log in
        </Link>
    )

    if (sent) {
        return (
            <FormShell
                title="Check your email"
                lead="If an account with that email exists, we've sent a link to reset the password."
                error={null}
                onSubmit={(e) => e.preventDefault()}
                footer={backToLogin}
            >
                <p className="text-sm text-muted">
                    The link works once and expires in 1 hour. If it doesn't arrive within a few
                    minutes, check your spam folder.
                </p>
            </FormShell>
        )
    }

    return (
        <FormShell
            title="Forgot your password?"
            lead="Enter your email and we'll send you a link to choose a new one."
            error={error}
            onSubmit={handleSubmit}
            footer={backToLogin}
        >
            <TextField
                label="Email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
            />
            <button type="submit" disabled={loading} className="mp-btn mp-btn-primary mt-1 w-full justify-center">
                {loading ? "Sending…" : "Send reset link"}
            </button>
        </FormShell>
    )
}
