import { useEffect, useRef } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { useAuth } from "../auth/useAuth"
import homeHtml from "./home-markup.html?raw"
import "./HomePage.css"

/**
 * Public landing page. Logged-out visitors see the marketing page; logged-in
 * users are redirected straight to their role's dashboard so they never bounce
 * through the marketing page. The markup itself is a static string (verified
 * design) injected via dangerouslySetInnerHTML, so HTML-style SVG attributes
 * are correct as-is. All interactivity is wired up here from React.
 */
export function HomePage() {
    const { user, isLandlord } = useAuth()
    const navigate = useNavigate()
    const rootRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (user) return
        const root = rootRef.current
        if (!root) return

        // SPA navigation for any element marked with data-nav="/path".
        const onClick = (e: MouseEvent) => {
            const target = (e.target as HTMLElement).closest<HTMLElement>("[data-nav]")
            if (!target) return
            e.preventDefault()
            const href = target.getAttribute("data-nav")
            if (href) navigate(href)
        }
        root.addEventListener("click", onClick)

        // Mobile nav toggle.
        const toggle = root.querySelector<HTMLElement>("#homeNavToggle")
        const links = root.querySelector<HTMLElement>("#homeNavLinks")
        const onToggle = () => links?.classList.toggle("open")
        const closeMenu = () => links?.classList.remove("open")
        const linkEls = links?.querySelectorAll<HTMLAnchorElement>("a")
        toggle?.addEventListener("click", onToggle)
        linkEls?.forEach((a) => a.addEventListener("click", closeMenu))

        // Scroll-reveal.
        const reveals = root.querySelectorAll<HTMLElement>(".reveal")
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((en) => {
                    if (en.isIntersecting) {
                        en.target.classList.add("in")
                        io.unobserve(en.target)
                    }
                })
            },
            { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
        )
        reveals.forEach((el) => io.observe(el))

        // How-it-works tabs.
        const tabs = root.querySelectorAll<HTMLElement>(".how-tab")
        const panels = root.querySelectorAll<HTMLElement>(".how-panel")
        const onTab = (e: Event) => {
            const t = e.currentTarget as HTMLElement
            const tab = t.dataset.tab
            tabs.forEach((x) => x.classList.remove("active"))
            panels.forEach((p) => p.classList.remove("active"))
            t.classList.add("active")
            if (tab) root.querySelector(`#panel-${tab}`)?.classList.add("active")
        }
        tabs.forEach((t) => t.addEventListener("click", onTab))

        // FAQ accordion.
        const items = root.querySelectorAll<HTMLElement>(".faq-item")
        const onFaq = (e: Event) => {
            const q = e.currentTarget as HTMLElement
            const item = q.closest<HTMLElement>(".faq-item")
            if (!item) return
            const a = item.querySelector<HTMLElement>(".faq-a")
            const isOpen = item.classList.contains("open")
            items.forEach((i) => {
                i.classList.remove("open")
                const ia = i.querySelector<HTMLElement>(".faq-a")
                if (ia) ia.style.maxHeight = ""
            })
            if (!isOpen && a) {
                item.classList.add("open")
                a.style.maxHeight = `${a.scrollHeight}px`
            }
        }
        items.forEach((i) => i.querySelector(".faq-q")?.addEventListener("click", onFaq))

        // Animated stat counters.
        const counters = root.querySelectorAll<HTMLElement>(".stat-num")
        const cio = new IntersectionObserver(
            (entries) => {
                entries.forEach((en) => {
                    const el = en.target as HTMLElement
                    if (!en.isIntersecting) return
                    const target = parseInt(el.dataset.target ?? "0", 10)
                    const suffix = el.dataset.suffix ?? ""
                    if (target === 0) {
                        el.textContent = `0${suffix}`
                        cio.unobserve(el)
                        return
                    }
                    let cur = 0
                    const step = Math.max(1, Math.ceil(target / 40))
                    const tick = () => {
                        cur += step
                        if (cur >= target) {
                            el.textContent = `${target}${suffix}`
                        } else {
                            el.textContent = `${cur}${suffix}`
                            requestAnimationFrame(tick)
                        }
                    }
                    tick()
                    cio.unobserve(el)
                })
            },
            { threshold: 0.5 },
        )
        counters.forEach((c) => cio.observe(c))

        return () => {
            root.removeEventListener("click", onClick)
            toggle?.removeEventListener("click", onToggle)
            linkEls?.forEach((a) => a.removeEventListener("click", closeMenu))
            tabs.forEach((t) => t.removeEventListener("click", onTab))
            items.forEach((i) => i.querySelector(".faq-q")?.removeEventListener("click", onFaq))
            io.disconnect()
            cio.disconnect()
        }
    }, [navigate, user])

    if (user) {
        return <Navigate to={isLandlord ? "/landlord" : "/tenant"} replace />
    }

    return <div ref={rootRef} className="home-page" dangerouslySetInnerHTML={{ __html: homeHtml }} />
}