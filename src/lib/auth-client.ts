// Better Auth en el navegador: mismo origen que la API, sin baseURL.
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient()

export const entrar = () => authClient.signIn.social({ provider: 'google', callbackURL: window.location.href })
export const salir = () => authClient.signOut()
