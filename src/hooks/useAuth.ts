import { useEffect, useState } from "react"
import { User } from "firebase/auth"
import { onAuthStateChange, signInWithEmail, signOutUser } from "@/lib/auth"
import { useAppStore } from "@/store/useAppStore"
import { AppUser } from "@/types"
import { ref, onValue, get, Unsubscribe } from "firebase/database"
import { db } from "@/lib/firebase"

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const setCurrentUser = useAppStore((state) => state.setCurrentUser)
  const setHospitalId = useAppStore((state) => state.setHospitalId)
  const setHospitalCode = useAppStore((state) => state.setHospitalCode)
  const setHospitalName = useAppStore((state) => state.setHospitalName)
  const setUserRole = useAppStore((state) => state.setUserRole)
  const setAvailableHospitals = useAppStore((state) => state.setAvailableHospitals)
  const clearSession = useAppStore((state) => state.clearSession)

  useEffect(() => {
    let unsubscribeRole: Unsubscribe | null = null

    const unsubscribeAuth = onAuthStateChange(async (firebaseUser) => {
      setUser(firebaseUser)

      if (unsubscribeRole) {
        unsubscribeRole()
        unsubscribeRole = null
      }

      if (firebaseUser) {
        // Force refresh token to pick up any custom claim changes
        firebaseUser.getIdToken(true).catch(() => {})

        // Debug log all possible locations in DB for role inspection (dev only)
        if (process.env.NODE_ENV === 'development') {
          console.log(`[useAuth] Listening to user: ${firebaseUser.uid} (${firebaseUser.email})`)
          const debugPaths = [
            `users/${firebaseUser.uid}`,
            `users/${firebaseUser.uid}/role`,
            `users/${firebaseUser.uid}/hospitals`,
          ]
          for (const p of debugPaths) {
            get(ref(db, p)).then((s) => console.log(`[useAuth DB inspect] ${p}:`, s.exists() ? s.val() : 'NOT FOUND'))
          }
        }

        // Realtime listener for user record
        const userRef = ref(db, `users/${firebaseUser.uid}`)
        unsubscribeRole = onValue(
          userRef,
          async (snap) => {
            if (snap.exists()) {
              const userData = snap.val()
              const activeHospitalId = userData.activeHospitalId || userData.hospitalId || ''
              const hospitalEntry = activeHospitalId && userData.hospitals ? userData.hospitals[activeHospitalId] : null
              // Check top-level role, nested hospitals role, or default to doctor
              const role = userData.role || hospitalEntry?.role || 'doctor'
              const hospitalCode = userData.activeHospitalCode || userData.hospitalCode || ''

              if (process.env.NODE_ENV === 'development') {
                console.log(`[useAuth onValue] role resolved to: "${role}" (userData.role: "${userData.role}", hospitalEntry.role: "${hospitalEntry?.role}")`)
              }

              const appUser: AppUser = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                displayName: userData.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
                role,
                hospitalId: activeHospitalId,
                hospitalCode,
              }

              setCurrentUser(appUser)
              setHospitalId(activeHospitalId || null)
              setHospitalCode(hospitalCode || null)
              setUserRole(role)

              // Build available hospitals list if present
              if (userData.hospitals) {
                const availableHospitals = Object.entries(userData.hospitals).map(
                  ([hid, hdata]: [string, any]) => ({
                    hospitalId: hid,
                    hospitalCode: hdata.hospitalCode ?? '',
                    role: hdata.role ?? 'doctor',
                  })
                )
                setAvailableHospitals(availableHospitals)
              }

              if (activeHospitalId) {
                try {
                  const profileSnap = await get(ref(db, `hospitals/${activeHospitalId}/profile/name`))
                  if (profileSnap.exists()) {
                    setHospitalName(profileSnap.val())
                  }
                } catch {
                  // Ignore profile name fetch error
                }
              }
            } else {
              const appUser: AppUser = {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
                role: 'doctor',
                hospitalId: '',
                hospitalCode: '',
              }
              setCurrentUser(appUser)
              setUserRole(null)
            }
            setLoading(false)
          },
          (err) => {
            console.error('Failed to stream user data in useAuth', err)
            setLoading(false)
          }
        )
      } else {
        clearSession()
        setLoading(false)
      }
    })

    return () => {
      if (unsubscribeRole) unsubscribeRole()
      unsubscribeAuth()
    }
  }, [setCurrentUser, setHospitalId, setHospitalCode, setHospitalName, setUserRole, setAvailableHospitals, clearSession])

  const signIn = async (email: string, password: string) => {
    const credential = await signInWithEmail(email, password)
    return credential
  }

  const signOut = async () => {
    await signOutUser()
    clearSession()
  }

  return {
    user,
    loading,
    signIn,
    signOut,
  }
}
