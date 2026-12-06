import { useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { authApi } from "../api/auth"
import { friendlyError } from "../api/errorMessage"
import { FormShell, TextField } from "../components/FormShell"
import { PASSWORD_HINT, validateNewPassword } from "../auth/passwordRules"

// The page the emailed link opens: /reset-password?email=...&token=...
export function ResetPasswordPage() {
    const [params] = useSearchParams()
    const email = params.get("email")
    const token = params.get("token")
    // Links from tenant invitation emails carry invite=1: greet a new user
    // ("set your password") instead of the plain reset wording.
    const isInvite = params.get("invite") === "1"

    const [password, setPassword] = useState("")
    const [confirm, setConfirm] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [done, setDone] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        if (!email || !token) return
        const problem = validateNewPassword(password, confirm)
        if (problem) {
            setError(problem)
            return
        }
        setError(null)
        setLoading(true)
        try {
            await authApi.resetPassword(email, token, password)
            setDone(true)
        } catch (err) {
            setError(friendlyError(err))
        } finally {
            setLoading(false)
        }
    }

    // Link opened without its email/token (e.g. copied incompletely).
    if (!email || !token) {
        return (
            <FormShell
                title="Link not valid"
                lead="This reset link is incomplete."
                error={null}
                onSubmit={(e) => e.preventDefault()}
            >
                <Link to="/forgot-password" className="mp-btn mp-btn-primary w-full justify-center">
                    Request a new link
                </Link>
            </FormShell>
        )
    }

    if (done) {
        return (
            <FormShell
                title={isInvite ? "You're all set" : "Password updated"}
                lead={isInvite ? "Your account is active. Log in with your new password." : "You can now log in with your new password."}
                error={null}
                onSubmit={(e) => e.preventDefault()}
            >
                <Link to="/login" className="mp-btn mp-btn-primary w-full justify-center">
                    Go to log in
                </Link>
            </FormShell>
        )
    }

    return (
        <FormShell
            title={isInvite ? "Welcome! Set your password" : "Choose a new password"}
            lead={isInvite ? `Choose a password to activate your account for ${email}.` : `Setting a new password for ${email}.`}
            error={error}
            onSubmit={handleSubmit}
            footer={
                <Link className="font-semibold text-brand hover:underline" to="/forgot-password">
                    Need a new link?
                </Link>
            }
        >
            <TextField
                label="New password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
            />
            <TextField
                label="Confirm new password"
                type="password"
                required
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
            />
            <p className="-mt-1 text-xs text-muted">{PASSWORD_HINT}</p>
            <button type="submit" disabled={loading} className="mp-btn mp-btn-primary mt-1 w-full justify-center">
                {loading ? "Saving…" : "Set new password"}
            </button>
        </FormShell>
    )
}
