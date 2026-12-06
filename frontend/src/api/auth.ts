import { api } from "./client"

// Password endpoints. forgotPassword always succeeds the same way whether or
// not the email exists - the server deliberately doesn't reveal that.
export const authApi = {
    forgotPassword: (email: string) =>
        api.post<{ message: string }>("/auth/forgot-password", { email }),

    resetPassword: (email: string, token: string, newPassword: string) =>
        api.post<void>("/auth/reset-password", { email, token, newPassword }),

    changePassword: (currentPassword: string, newPassword: string) =>
        api.post<void>("/auth/change-password", { currentPassword, newPassword }),
}
