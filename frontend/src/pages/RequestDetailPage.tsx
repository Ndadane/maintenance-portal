import { useEffect, useState } from "react"
import { useParams, Link } from "react-router-dom"
import { useAuth } from "../auth/useAuth"
import { requestDetailApi } from "../api/requestDetail"
import { friendlyError } from "../api/errorMessage"
import { ApiError } from "../api/client"
import type { MaintenanceRequestResponse, CommentResponse, PhotoResponse } from "../api/types"
import { StatusBadge, PriorityBadge } from "../api/format"
import { formatDate } from "../api/formatDate"

const STATUSES = ["Submitted", "Acknowledged", "InProgress", "Resolved", "Closed"]
const PRIORITIES = ["Low", "Medium", "High", "Urgent"]
const MAX_PHOTO_BYTES = 10 * 1024 * 1024

export function RequestDetailPage() {
    const { id } = useParams<{ id: string }>()
    const { isLandlord } = useAuth()

    const [request, setRequest] = useState<MaintenanceRequestResponse | null>(null)
    const [comments, setComments] = useState<CommentResponse[]>([])
    const [photos, setPhotos] = useState<PhotoResponse[]>([])
    const [error, setError] = useState<string | null>(null)
    const [notFound, setNotFound] = useState(false)
    const [loading, setLoading] = useState(true)

    const [commentBody, setCommentBody] = useState("")
    const [posting, setPosting] = useState(false)
    const [uploading, setUploading] = useState(false)

    useEffect(() => {
        if (!id) return
        let cancelled = false

        async function load(requestId: string) {
            try {
                const [req, cmts, phs] = await Promise.all([
                    requestDetailApi.get(requestId),
                    requestDetailApi.getComments(requestId),
                    requestDetailApi.getPhotos(requestId),
                ])
                if (cancelled) return
                setRequest(req)
                setComments(cmts)
                setPhotos(phs)
            } catch (err) {
                if (cancelled) return
                if (err instanceof ApiError && err.status === 404) setNotFound(true)
                else setError(friendlyError(err, "Could not load this request."))
            } finally {
                if (!cancelled) setLoading(false)
            }
        }

        load(id)
        return () => { cancelled = true }
    }, [id])

    async function handleStatusChange(status?: string, priority?: string) {
        if (!id) return
        if (status === "Closed" && !window.confirm("Close this request? This usually can't be undone.")) return
        setError(null)
        try {
            setRequest(await requestDetailApi.updateStatus(id, status, priority))
        } catch (err) {
            setError(friendlyError(err, "Could not update the request."))
        }
    }

    async function handleAddComment(e: React.FormEvent) {
        e.preventDefault()
        if (!id || !commentBody.trim()) return
        setPosting(true)
        setError(null)
        try {
            const comment = await requestDetailApi.addComment(id, commentBody.trim())
            setComments((prev) => [...prev, comment])
            setCommentBody("")
        } catch (err) {
            setError(friendlyError(err, "Could not post comment."))
        } finally {
            setPosting(false)
        }
    }

    async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        e.target.value = ""
        if (!file || !id) return

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setError("Only JPEG, PNG and WEBP images are allowed.")
            return
        }
        if (file.size > MAX_PHOTO_BYTES) {
            setError("Photo must be at most 10 MB.")
            return
        }

        setUploading(true)
        setError(null)
        try {
            const presign = await requestDetailApi.presignPhoto(id, file.type, file.size)
            const uploadRes = await fetch(presign.uploadUrl, {
                method: "PUT",
                headers: { "Content-Type": presign.contentType },
                body: file,
            })
            if (!uploadRes.ok) throw new Error("Upload to storage failed.")

            const photo = await requestDetailApi.confirmPhoto(id, presign.key)
            setPhotos((prev) => [...prev, photo])
        } catch (err) {
            setError(friendlyError(err, "Could not upload photo. Please try again."))
        } finally {
            setUploading(false)
        }
    }

    if (loading) {
        return (
            <div className="mx-auto max-w-2xl px-4 py-20 text-center">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand" />
                <p className="mt-3 text-sm text-muted">Loading request…</p>
            </div>
        )
    }

    if (notFound) {
        return (
            <div className="mx-auto max-w-2xl px-4 py-16">
                <div className="mp-card p-8 text-center">
                    <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-page text-muted">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
                            <circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
                        </svg>
                    </span>
                    <h1 className="mt-4 text-lg font-semibold text-ink">Request not found</h1>
                    <p className="mt-1 text-sm text-muted">This request doesn't exist or you don't have access to it.</p>
                    <Link to={isLandlord ? "/landlord" : "/tenant"} className="mp-btn mp-btn-soft mt-5">← Back</Link>
                </div>
            </div>
        )
    }

    if (!request) {
        return <div className="mx-auto max-w-2xl px-4 py-16 text-center text-muted">{error ?? "Something went wrong."}</div>
    }

    return (
        <div className="mx-auto max-w-2xl px-4 pb-12">
            <Link to={isLandlord ? "/landlord" : "/tenant"} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted transition hover:text-brand">
                ← Back to {isLandlord ? "dashboard" : "requests"}
            </Link>

            {error && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 h-4 w-4 flex-shrink-0">
                        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    {error}
                </div>
            )}

            {/* Request detail */}
            <div className="mp-card mb-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <h1 className="text-xl font-bold tracking-tight text-ink">{request.title}</h1>
                    <div className="flex gap-2">
                        <PriorityBadge priority={request.priority} />
                        <StatusBadge status={request.status} />
                    </div>
                </div>
                <p className="mt-2 text-sm text-muted">
                    {request.propertyName} · {request.unitLabel} · {request.category} · {formatDate(request.createdAt)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-ink">{request.description}</p>

                {isLandlord && (
                    <div className="mt-5 flex flex-wrap gap-6 border-t border-line pt-4">
                        <div>
                            <p className="mb-2 mp-label">Status</p>
                            <div className="flex flex-wrap gap-1.5">
                                {STATUSES.map((s) => (
                                    <button
                                        key={s}
                                        onClick={() => { if (s !== request.status) handleStatusChange(s, undefined) }}
                                        className={`mp-btn mp-btn-sm ${request.status === s ? "mp-btn-primary" : "mp-btn-soft"}`}
                                    >
                                        {s}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <p className="mb-2 mp-label">Priority</p>
                            <div className="flex flex-wrap gap-1.5">
                                {PRIORITIES.map((p) => (
                                    <button
                                        key={p}
                                        onClick={() => { if (p !== request.priority) handleStatusChange(undefined, p) }}
                                        className={`mp-btn mp-btn-sm ${request.priority === p ? "mp-btn-primary" : "mp-btn-soft"}`}
                                    >
                                        {p}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Photos */}
            <div className="mp-card mb-4 p-5">
                <div className="mb-4 flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                        <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
                    </svg>
                    <h2 className="text-sm font-semibold text-ink">Photos</h2>
                </div>
                <div className="mb-4 flex flex-wrap gap-2.5">
                    {photos.map((p) => (
                        <a key={p.id} href={p.downloadUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-line transition hover:opacity-90 hover:shadow-sm">
                            <img src={p.downloadUrl} alt="Request" className="h-24 w-24 object-cover" />
                        </a>
                    ))}
                    {photos.length === 0 && <p className="text-sm text-muted">No photos yet. Add one to show the problem.</p>}
                </div>
                <label className="mp-btn mp-btn-soft cursor-pointer">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    {uploading ? "Uploading…" : "Add photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoSelected} disabled={uploading} className="hidden" />
                </label>
            </div>

            {/* Comments */}
            <div className="mp-card p-5">
                <div className="mb-4 flex items-center gap-2">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-brand">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <h2 className="text-sm font-semibold text-ink">Comments</h2>
                </div>
                <ul className="mb-4 flex flex-col gap-2.5">
                    {comments.map((c) => (
                        <li key={c.id} className="rounded-lg bg-page/70 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                                <span className="flex items-center gap-1.5 font-medium text-ink">
                                    {c.authorEmail}
                                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${c.authorRole === "Landlord" ? "bg-brand-soft text-brand" : "bg-success-soft text-success"}`}>
                                        {c.authorRole}
                                    </span>
                                </span>
                                <span className="text-muted">{formatDate(c.createdAt)}</span>
                            </div>
                            <p className="mt-1.5 text-sm text-ink">{c.body}</p>
                        </li>
                    ))}
                    {comments.length === 0 && <p className="text-sm text-muted">No comments yet. Start the conversation below.</p>}
                </ul>
                <form onSubmit={handleAddComment} className="flex flex-col gap-2 sm:flex-row">
                    <input
                        placeholder="Write a comment…"
                        value={commentBody}
                        onChange={(e) => setCommentBody(e.target.value)}
                        maxLength={2000}
                        className="mp-input flex-1"
                    />
                    <button type="submit" disabled={posting || !commentBody.trim()} className="mp-btn mp-btn-primary">Post</button>
                </form>
            </div>
        </div>
    )
}
