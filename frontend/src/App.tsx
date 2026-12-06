import { Routes, Route, Navigate, Link } from "react-router-dom"
import { useAuth } from "./auth/useAuth"
import { ProtectedRoute } from "./auth/ProtectedRoute"
import { LoginPage } from "./pages/LoginPage"
import { RegisterPage } from "./pages/RegisterPage"
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage"
import { ResetPasswordPage } from "./pages/ResetPasswordPage"
import { ChangePasswordPage } from "./pages/ChangePasswordPage"
import { LandlordDashboard } from "./pages/LandlordDashboard"
import { TenantView } from "./pages/TenantView"
import { RequestDetailPage } from "./pages/RequestDetailPage"
import { HomePage } from "./pages/HomePage"
import { BrandMark } from "./components/BrandMark"
import type { ReactNode } from "react"

function RequireAnyRole({ children }: { children: ReactNode }) {
    const { user } = useAuth()
    if (!user) return <Navigate to="/login" replace />
    return <>{children}</>
}

function Header() {
    const { user, isLandlord, logout } = useAuth()
    if (!user) return null
    return (
        <header className="sticky top-0 z-50 border-b border-line bg-white/80 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
                <div className="flex items-center gap-2.5">
                    <BrandMark className="h-9 w-9" />
                    <span className="text-base font-extrabold tracking-tight text-ink">
                        Maintenance<span className="text-brand">Portal</span>
                    </span>
                </div>
                <div className="flex items-center gap-3">
                    <span className="hidden rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand sm:inline">
                        {isLandlord ? "Landlord" : "Tenant"}
                    </span>
                    <span className="hidden text-sm text-muted sm:inline">{user.fullName}</span>
                    <Link
                        to="/account/password"
                        className="text-sm text-muted transition hover:text-brand"
                    >
                        Password
                    </Link>
                    <button
                        onClick={logout}
                        className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink transition hover:border-brand/40 hover:text-brand"
                    >
                        Sign out
                    </button>
                </div>
            </div>
        </header>
    )
}

export default function App() {
    return (
        <div className="min-h-screen">
            <Header />
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route
                    path="/account/password"
                    element={
                        <RequireAnyRole>
                            <ChangePasswordPage />
                        </RequireAnyRole>
                    }
                />
                <Route
                    path="/landlord"
                    element={
                        <ProtectedRoute role="Landlord">
                            <LandlordDashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/tenant"
                    element={
                        <ProtectedRoute role="Tenant">
                            <TenantView />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/requests/:id"
                    element={
                        <RequireAnyRole>
                            <RequestDetailPage />
                        </RequireAnyRole>
                    }
                />
            </Routes>
        </div>
    )
}
