import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { tenantApi, type MyUnitResponse } from "../api/tenant"
import { friendlyError } from "../api/errorMessage"
import type { MaintenanceRequestResponse } from "../api/types"
import { StatusBadge, PriorityBadge } from "../api/format"
import { formatDate } from "../api/formatDate"

const CATEGORIES = ["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest", "Other"]
const PRIORITIES = ["Low", "Medium", "High", "Urgent"]

export function TenantView() {
    const [unit, setUnit] = useState<MyUnitResponse | null>(null)
    const [requests, setRequests] = useState<MaintenanceRequestResponse[]>([])
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)

    const [title, setTitle] = useState("")
    const [description, setDescription] = useState("")
    const [category, setCategory] = useState(CATEGORIES[0])
    const [priority, setPriority] = useState(PRIORITIES[0])
    const [submitting, setSubmitting] = useState(false)

    async function loadAll() {
        try {
            const [u, reqs] = await Promise.all([tenantApi.getMyUnit(), tenantApi.getRequests()])
            setUnit(u)
            setRequests(reqs)
        } catch (err) {
            setError(friendlyError(err, "Could not load your unit."))
        }
    }

    useEffect(() => {
        (async () => {
            setLoading(true)
            await loadAll()
            setLoading(false)
        })()
    }, [])

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setSubmitting(true)
        setError(null)
        try {
            await tenantApi.createRequest(title, description, category, priority)
            setTitle("")
            setDescription("")
            setCategory(CATEGORIES[0])
            setPriority(PRIORITIES[0])
            setRequests(await tenantApi.getRequests())
        } catch (err) {
            setError(friendlyError(err, "Could not submit request."))
        } finally {
            setSubmitting(false)
        }
    }

    if (loading) {
        return (
            <div className="mx-auto max-w-2xl px-4 py-20 text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand" />
                <p className="mt-3 text-sm text-muted">Loading your unit…</p>
            </div>
        )
    }

    return (
        <div className="mx-auto max-w-2xl px-4 pb-12">
            <div className="py-8">
                <h1 className="text-2xl font-bold tracking-tight text-ink">Your unit &amp; requests</h1>
                <p className="mt-1 text-sm text-muted">Report a maintenance issue and follow its progress.</p>
            </div>

            {error && (
                <div className="mb-5 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 h-4 w-4 flex-shrink-0">
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                </div>
            )}

            {unit && (
                <section className="mp-card mb-5 overflow-hidden">
                    <div className="flex items-start gap-3 p-5">
                        <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                            </svg>
                        </span>
                        <div>
                            <p className="font-semibold text-ink">{unit.propertyName} · <span className="font-mono">{unit.unitLabel}</span></p>
                            <p className="text-sm text-muted">{unit.propertyAddress}</p>
                            <p className="mt-1 text-xs text-muted">Moved in {formatDate(unit.moveInDate)}</p>
                        </div>
                    </div>
                </section>
            )}

            <section className="mp-card mb-5 p-5">
                <div className="mb-4 flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                        <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <h2 className="text-sm font-semibold text-ink">New request</h2>
                </div>
                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                    <input placeholder="Title (e.g. Kitchen sink is leaking)" required value={title} onChange={(e) => setTitle(e.target.value)} className="mp-input" />
                    <textarea placeholder="Describe the problem" required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="mp-input resize-none" />
                    <div className="flex flex-col gap-3 sm:flex-row">
                        <label className="flex flex-1 flex-col gap-1.5 text-sm text-ink">
                            <span className="font-medium">Category</span>
                            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mp-input">
                                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </label>
                        <label className="flex flex-1 flex-col gap-1.5 text-sm text-ink">
                            <span className="font-medium">Priority</span>
                            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="mp-input">
                                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </label>
                    </div>
                    <button type="submit" disabled={submitting || !unit} className="mp-btn mp-btn-primary self-start">
                        {submitting ? "Submitting…" : "Submit request"}
                    </button>
                </form>
            </section>

            <section className="mp-card p-5">
                <div className="mb-4 flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
                    </svg>
                    <h2 className="text-sm font-semibold text-ink">Your requests</h2>
                </div>
                <ul className="flex flex-col gap-2.5">
                    {requests.map((r) => (
                        <li key={r.id} className="rounded-xl border border-line p-4 transition hover:border-brand/30 hover:shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Link to={`/requests/${r.id}`} className="font-semibold text-ink transition hover:text-brand">
                                    {r.title}
                                </Link>
                                <div className="flex gap-2">
                                    <PriorityBadge priority={r.priority} />
                                    <StatusBadge status={r.status} />
                                </div>
                            </div>
                            <p className="mt-1 text-xs text-muted">{r.category} · {formatDate(r.createdAt)}</p>
                        </li>
                    ))}
                    {requests.length === 0 && (
                        <li className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                            No requests yet. Use the form above to report an issue.
                        </li>
                    )}
                </ul>
            </section>
        </div>
    )
}