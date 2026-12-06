// Mirrors the server's rules (Program.cs): at least 8 characters, with an
// uppercase letter, a lowercase letter and a digit. The server is the real
// authority - this just gives instant feedback before a round trip.
export const PASSWORD_HINT =
    "At least 8 characters, with an uppercase letter, a lowercase letter and a number."

export function validateNewPassword(password: string, confirm: string): string | null {
    if (password.length < 8) return "Your new password must be at least 8 characters."
    if (!/[A-Z]/.test(password)) return "Your new password needs an uppercase letter."
    if (!/[a-z]/.test(password)) return "Your new password needs a lowercase letter."
    if (!/[0-9]/.test(password)) return "Your new password needs a number."
    if (password !== confirm) return "The two passwords don't match."
    return null
}
