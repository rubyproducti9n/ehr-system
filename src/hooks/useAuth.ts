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
  const setIsDeactivated = useAppStore((state) => state.setIsDeactivated)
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

        // Realtime listener for user record
        const userRef = ref(db, `users/${firebaseUser.uid}`)
        unsubscribeRole = onValue(
          userRef,
          async (snap) => {
            if (snap.exists()) {
              const userData = snap.val()
              let activeHospitalId = userData.activeHospitalId || userData.hospitalId || ''
              let hospitalEntry = activeHospitalId && userData.hospitals ? userData.hospitals[activeHospitalId] : null

              // Build active available hospitals list (exclude deactivated/soft-deleted entries)
              const activeHospitals = userData.hospitals
                ? Object.entries(userData.hospitals)
                    .filter(([, hdata]: [string, any]) => hdata?.isActive !== false && hdata?.isDeleted !== true)
                    .map(([hid, hdata]: [string, any]) => ({
                      hospitalId: hid,
                      hospitalCode: hdata.hospitalCode ?? '',
                      role: hdata.role ?? 'doctor',
                    }))
                : []

              let isCurrentHospitalDeactivated =
                hospitalEntry?.isActive === false ||
                hospitalEntry?.isDeleted === true ||
                userData.isActive === false ||
                userData.isDeleted === true

              // Also check staff record in the active hospital in case users/{uid}/isActive wasn't updated
              if (!isCurrentHospitalDeactivated && activeHospitalId) {
                try {
                  const staffSnap = await get(ref(db, `hospitals/${activeHospitalId}/staff/${firebaseUser.uid}`))
                  if (staffSnap.exists()) {
                    const staffData = staffSnap.val()
                    if (staffData.isActive === false || staffData.isDeleted === true) {
                      isCurrentHospitalDeactivated = true
                    }
                  }
                } catch {
                  // Ignore staff read error
                }
              }

              if (isCurrentHospitalDeactivated) {
                // If only the current hospital entry is deactivated (not the user globally),
                // switch to a DIFFERENT active hospital if one exists
                const otherActiveHospitals = activeHospitals.filter(
                  (h) => h.hospitalId !== activeHospitalId
                )
                if (
                  userData.isActive !== false &&
                  userData.isDeleted !== true &&
                  otherActiveHospitals.length > 0
                ) {
                  activeHospitalId = otherActiveHospitals[0].hospitalId
                  hospitalEntry = userData.hospitals[activeHospitalId]
                } else {
                  setIsDeactivated(true)
                  setCurrentUser({
                    uid: firebaseUser.uid,
                    email: firebaseUser.email || '',
                    displayName: userData.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
                    role: 'doctor',
                    hospitalId: '',
                    hospitalCode: '',
                  })
                  setHospitalId(null)
                  setHospitalCode(null)
                  setHospitalName(null)
                  setUserRole(null)
                  setAvailableHospitals([])
                  return
                }
              }

              setIsDeactivated(false)

              // Check top-level role, nested hospitals role, or default to doctor
              const role = hospitalEntry?.role || userData.role || 'doctor'
              const hospitalCode = hospitalEntry?.hospitalCode || userData.activeHospitalCode || userData.hospitalCode || ''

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
              setAvailableHospitals(activeHospitals)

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
