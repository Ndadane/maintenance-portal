const statusStyles: Record<string, { wrap: string; dot: string }> = {
    Submitted: { wrap: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
    Acknowledged: { wrap: "bg-info-soft text-info", dot: "bg-info" },
    InProgress: { wrap: "bg-brand-soft text-brand", dot: "bg-brand" },
    Resolved: { wrap: "bg-success-soft text-success", dot: "bg-success" },
    Closed: { wrap: "bg-slate-100 text-slate-500 border border-slate-200", dot: "bg-slate-400" },
}

const priorityStyles: Record<string, { wrap: string; dot: string }> = {
    Low: { wrap: "bg-slate-100 text-slate-600 border border-slate-200", dot: "bg-slate-400" },
    Medium: { wrap: "bg-info-soft text-info border border-info/20", dot: "bg-info" },
    High: { wrap: "bg-warn-soft text-warn border border-warn/20", dot: "bg-warn" },
    Urgent: { wrap: "bg-danger text-white", dot: "bg-white/80" },
}

export function StatusBadge({ status }: { status: string }) {
    const s = statusStyles[status] ?? statusStyles.Submitted
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${s.wrap}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
            {status}
        </span>
    )
}

export function PriorityBadge({ priority }: { priority: string }) {
    const p = priorityStyles[priority] ?? priorityStyles.Low
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${p.wrap}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${p.dot}`} />
            {priority}
        </span>
    )
}
