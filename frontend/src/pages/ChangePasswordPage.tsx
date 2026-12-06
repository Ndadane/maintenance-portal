import { useState } from "react"
import { Link } from "react-router-dom"
import { authApi } from "../api/auth"
import { friendlyError } from "../api/errorMessage"
import { useAuth } from "../auth/useAuth"
import { FormShell, TextField } from "../components/FormShell"
import { PASSWORD_HINT, validateNewPassword } from "../auth/passwordRules"

// For logged-in users (either role): change your own password.
export function ChangePasswordPage() {
    const { isLandlord } = useAuth()
    const home = isLandlord ? "/landlord" : "/tenant"

    const [current, setCurrent] = useState("")
    const [password, setPassword] = useState("")
    const [confirm, setConfirm] = useState("")
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)
    const [done, setDone] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        const problem = validateNewPassword(password, confirm)
        if (problem) {
            setError(problem)
            return
        }
        setError(null)
        setLoading(true)
        try {
            await authApi.changePassword(current, password)
            setDone(true)
        } catch (err) {
            setError(friendlyError(err))
        } finally {
            setLoading(false)
        }
    }

    if (done) {
        return (
            <FormShell
                title="Password changed"
                lead="Your password has been updated."
                error={null}
                onSubmit={(e) => e.preventDefault()}
            >
                <Link to={home} className="mp-btn mp-btn-primary w-full justify-center">
                    Back to dashboard
                </Link>
            </FormShell>
        )
    }

    return (
        <FormShell
            title="Change password"
            lead="Enter your current password, then choose a new one."
            error={error}
            onSubmit={handleSubmit}
            footer={
                <Link className="font-semibold text-brand hover:underline" to={home}>
                    ← Back to dashboard
                </Link>
            }
        >
            <TextField
                label="Current password"
                type="password"
                required
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                autoComplete="current-password"
            />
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
                {loading ? "Saving…" : "Change password"}
            </button>
        </FormShell>
    )
}
