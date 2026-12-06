import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { landlordApi } from "../api/landlord"
import { friendlyError } from "../api/errorMessage"
import type { PropertyResponse, UnitResponse, MaintenanceRequestResponse } from "../api/types"
import { StatusBadge, PriorityBadge } from "../api/format"
import { formatDate } from "../api/formatDate"

const STATUSES = ["Acknowledged", "InProgress", "Resolved", "Closed"]

export function LandlordDashboard() {
    const [properties, setProperties] = useState<PropertyResponse[]>([])
    const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null)
    const [units, setUnits] = useState<UnitResponse[]>([])
    const [requests, setRequests] = useState<MaintenanceRequestResponse[]>([])
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)

    const [newName, setNewName] = useState("")
    const [newAddress, setNewAddress] = useState("")
    const [newUnitLabel, setNewUnitLabel] = useState("")
    const [tenantEmail, setTenantEmail] = useState("")
    const [moveInDate, setMoveInDate] = useState("")
    const [assignUnitId, setAssignUnitId] = useState<string | null>(null)
    const [assignResult, setAssignResult] = useState<string | null>(null)

    async function loadProperties() {
        try {
            setProperties(await landlordApi.getProperties())
        } catch (err) {
            setError(friendlyError(err, "Could not load properties."))
        }
    }

    async function loadRequests(propertyId?: string) {
        try {
            setRequests(await landlordApi.getRequests(propertyId))
        } catch (err) {
            setError(friendlyError(err, "Could not load requests."))
        }
    }

    useEffect(() => {
        (async () => {
            setLoading(true)
            await Promise.all([loadProperties(), loadRequests()])
            setLoading(false)
        })()
    }, [])

    async function selectProperty(id: string) {
        setSelectedPropertyId(id)
        setAssignUnitId(null)
        setAssignResult(null)
        try {
            setUnits(await landlordApi.getUnits(id))
        } catch (err) {
            setError(friendlyError(err, "Could not load units."))
        }
        await loadRequests(id)
    }

    async function handleCreateProperty(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        try {
            await landlordApi.createProperty(newName, newAddress)
            setNewName("")
            setNewAddress("")
            await loadProperties()
        } catch (err) {
            setError(friendlyError(err, "Could not create property."))
        }
    }

    async function handleCreateUnit(e: React.FormEvent) {
        e.preventDefault()
        if (!selectedPropertyId) return
        setError(null)
        try {
            await landlordApi.createUnit(selectedPropertyId, newUnitLabel)
            setNewUnitLabel("")
            setUnits(await landlordApi.getUnits(selectedPropertyId))
        } catch (err) {
            setError(friendlyError(err, "Could not create unit."))
        }
    }

    async function handleAssignTenant(e: React.FormEvent) {
        e.preventDefault()
        if (!assignUnitId) return
        setError(null)
        setAssignResult(null)
        try {
            const res = await landlordApi.assignTenant(assignUnitId, tenantEmail, moveInDate)
            setAssignResult(
                res.tenantWasAutoCreated
                    ? `Invitation sent to ${res.tenantEmail}. They'll get an email with a link to set their own password. If it doesn't arrive, they can use "Forgot password" on the log-in page.`
                    : `Tenant assigned. ${res.tenantEmail} has been notified by email.`,
            )
            setTenantEmail("")
            setMoveInDate("")
        } catch (err) {
            setError(friendlyError(err, "Could not assign tenant."))
        }
    }

    async function handleStatusChange(requestId: string, status: string, currentStatus: string) {
        if (status === currentStatus) return
        if (status === "Closed" && !window.confirm("Close this request? This usually can't be undone.")) return
        setError(null)
        try {
            await landlordApi.updateStatus(requestId, status)
            await loadRequests(selectedPropertyId ?? undefined)
        } catch (err) {
            setError(friendlyError(err, "Could not update status."))
        }
    }

    if (loading) {
        return (
            <div className="mx-auto max-w-5xl px-4 py-20 text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand" />
                <p className="mt-3 text-sm text-muted">Loading your properties…</p>
            </div>
        )
    }

    return (
        <div className="mx-auto max-w-5xl px-4 pb-12">
            <div className="py-8">
                <h1 className="text-2xl font-bold tracking-tight text-ink">Properties &amp; requests</h1>
                <p className="mt-1 text-sm text-muted">Manage your portfolio, units, tenants, and maintenance requests.</p>
            </div>

            {error && (
                <div className="mb-5 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 h-4 w-4 flex-shrink-0">
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                </div>
            )}

            {/* Properties */}
            <section className="mp-card mb-5 p-5">
                <div className="mb-4 flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    </svg>
                    <h2 className="text-sm font-semibold text-ink">Properties</h2>
                </div>
                <div className="mb-4 flex flex-wrap gap-2">
                    {properties.map((p) => (
                        <button
                            key={p.id}
                            onClick={() => selectProperty(p.id)}
                            className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${selectedPropertyId === p.id
                                    ? "border-brand bg-brand text-white shadow-sm"
                                    : "border-line bg-white text-ink hover:border-brand/40 hover:bg-page"
                                }`}
                        >
                            {p.name}
                        </button>
                    ))}
                    {properties.length === 0 && (
                        <p className="text-sm text-muted">No properties yet. Add your first one below to get started.</p>
                    )}
                </div>
                <form onSubmit={handleCreateProperty} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                    <input placeholder="Property name" required value={newName} onChange={(e) => setNewName(e.target.value)} className="mp-input sm:w-auto" />
                    <input placeholder="Address" required value={newAddress} onChange={(e) => setNewAddress(e.target.value)} className="mp-input min-w-0 flex-1" />
                    <button type="submit" className="mp-btn mp-btn-primary">Add property</button>
                </form>
            </section>

            {/* Units */}
            {selectedPropertyId && (
                <section className="mp-card mb-5 p-5">
                    <div className="mb-4 flex items-center gap-2">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                            <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
                        </svg>
                        <h2 className="text-sm font-semibold text-ink">Units</h2>
                    </div>
                    <ul className="mb-4 flex flex-col gap-2">
                        {units.map((u) => (
                            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-page/60 px-3.5 py-2.5 text-sm">
                                <span className="font-mono font-medium text-ink">{u.unitLabel}</span>
                                <button
                                    onClick={() => { setAssignUnitId(u.id); setAssignResult(null) }}
                                    className="text-sm font-medium text-brand hover:underline"
                                >
                                    Assign tenant
                                </button>
                            </li>
                        ))}
                        {units.length === 0 && <p className="text-sm text-muted">No units yet. Add one below.</p>}
                    </ul>
                    <form onSubmit={handleCreateUnit} className="mb-4 flex flex-col gap-2 sm:flex-row">
                        <input placeholder="Unit label (e.g. 2B)" required value={newUnitLabel} onChange={(e) => setNewUnitLabel(e.target.value)} className="mp-input" />
                        <button type="submit" className="mp-btn mp-btn-primary">Add unit</button>
                    </form>

                    {assignUnitId && (
                        <form onSubmit={handleAssignTenant} className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:flex-wrap sm:items-end">
                            <label className="flex flex-col gap-1.5 text-sm text-ink">
                                <span className="font-medium">Tenant email</span>
                                <input type="email" required value={tenantEmail} onChange={(e) => setTenantEmail(e.target.value)} className="mp-input" />
                            </label>
                            <label className="flex flex-col gap-1.5 text-sm text-ink">
                                <span className="font-medium">Move-in date</span>
                                <input type="date" required value={moveInDate} onChange={(e) => setMoveInDate(e.target.value)} className="mp-input" />
                            </label>
                            <button type="submit" className="mp-btn mp-btn-primary">Assign</button>
                        </form>
                    )}
                    {assignResult && (
                        <p className="mt-3 flex items-start gap-2 rounded-lg border border-success/20 bg-success-soft px-3 py-2 text-sm text-success">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 h-4 w-4 flex-shrink-0">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                            {assignResult}
                        </p>
                    )}
                </section>
            )}

            {/* Requests */}
            <section className="mp-card p-5">
                <div className="mb-4 flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
                    </svg>
                    <h2 className="text-sm font-semibold text-ink">
                        Requests {selectedPropertyId ? "(this property)" : "(all properties)"}
                    </h2>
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
                            <p className="mt-1 text-xs text-muted">
                                {r.propertyName} · {r.unitLabel} · {formatDate(r.createdAt)}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                                {STATUSES.map((s) => (
                                    <button
                                        key={s}
                                        onClick={() => handleStatusChange(r.id, s, r.status)}
                                        className={`mp-btn mp-btn-sm ${r.status === s ? "mp-btn-primary" : "mp-btn-soft"}`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </li>
                    ))}
                    {requests.length === 0 && (
                        <li className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
                            No requests {selectedPropertyId ? "for this property" : ""} yet. They'll appear here once a tenant submits one.
                        </li>
                    )}
                </ul>
            </section>
        </div>
    )
}
