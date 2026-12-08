import type { ReactNode, FormEvent } from "react"
import { Link } from "react-router-dom"
import { BrandMark } from "./BrandMark"

export function FormShell({
    title,
    lead,
    notice,
    error,
    onSubmit,
    children,
    footer,
}: {
    title: string
    lead?: string
    notice?: string
    error: string | null
    onSubmit: (e: FormEvent) => void
    children: ReactNode
    footer?: ReactNode
}) {
    return (
        <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-10">
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
                <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-brand/10 blur-3xl" />
                <div className="absolute -bottom-12 left-1/4 h-72 w-72 rounded-full bg-violet/10 blur-3xl" />
            </div>
            <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-lg">
                <Link to="/" className="mb-6 flex items-center gap-2.5">
                    <BrandMark className="h-9 w-9" />
                    <span className="text-lg font-extrabold tracking-tight text-ink">
                        Maintenance<span className="text-brand">Portal</span>
                    </span>
                </Link>
                <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
                {lead ? <p className="mt-1 text-sm text-muted">{lead}</p> : <div className="h-5" />}
                {notice && (
                    <p role="status" className="mt-4 rounded-lg border border-brand/20 bg-brand-soft px-3 py-2 text-sm font-medium text-brand">
                        {notice}
                    </p>
                )}
                <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
                    {children}
                    {error && (
                        <p className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-sm text-danger">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 h-4 w-4 flex-shrink-0">
                                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                            {error}
                        </p>
                    )}
                </form>
                {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
            </div>
        </div>
    )
}

export function TextField({
    label,
    ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">{label}</span>
            <input
                {...props}
                className="rounded-lg border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15 placeholder:text-muted/60"
            />
        </label>
    )
}
