import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
  UserCredential,
  Unsubscribe,
} from 'firebase/auth'
import { auth } from './firebase'

export async function setSessionCookie(token: string | null): Promise<void> {
  if (typeof window === 'undefined') return
  if (token) {
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    }).catch(() => {})
  } else {
    await fetch('/api/auth/session', {
      method: 'DELETE',
    }).catch(() => {})
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<UserCredential> {
  const userCredential = await signInWithEmailAndPassword(auth, email, password)
  const token = await userCredential.user.getIdToken()
  setSessionCookie(token)
  return userCredential
}

export async function signOutUser(): Promise<void> {
  await signOut(auth)
  setSessionCookie(null)
}

export function onAuthStateChange(
  callback: (user: User | null) => void
): Unsubscribe {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      const token = await user.getIdToken()
      setSessionCookie(token)
    } else {
      setSessionCookie(null)
    }
    callback(user)
  })
}
