import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { AlertTriangle } from "lucide-react"
import { restaurantAPI } from "@food/api"
import { extractRestaurantFromResponse } from "@food/utils/restaurantApproval"

const STYLES = {
  expiring_soon: "bg-amber-50 text-amber-900 border-amber-300",
  grace: "bg-orange-50 text-orange-900 border-orange-300",
  blocked: "bg-red-50 text-red-800 border-red-300",
}

/**
 * Shows the restaurant's FSSAI state (from profile.fssai, computed by backend with admin-set days):
 * expiring soon / expired-but-serving (grace) / blocked (forced offline until admin approves renewal).
 */
export default function FssaiStatusBanner() {
  const navigate = useNavigate()
  const [fssai, setFssai] = useState(null)

  useEffect(() => {
    let cancelled = false
    restaurantAPI
      .getCurrentRestaurant()
      .then((res) => {
        if (cancelled) return
        const restaurant = extractRestaurantFromResponse(res)
        const info = restaurant?.fssai
        setFssai(info || null)
        if (info?.isBlocked) {
          // Backend forced the restaurant offline; keep the navbar/toggle in sync.
          try {
            localStorage.setItem("restaurant_online_status", "false")
          } catch {
            /* storage unavailable */
          }
          window.dispatchEvent(new CustomEvent("restaurantStatusChanged", { detail: { isOnline: false } }))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (!fssai || !STYLES[fssai.status]) return null

  return (
    <button
      type="button"
      onClick={() => navigate("/food/restaurant/fssai")}
      className={`w-full flex items-start gap-2 border-b px-4 py-2.5 text-left text-xs font-semibold ${STYLES[fssai.status]}`}
    >
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
      <span>
        {fssai.message}
        <span className="underline ml-1">{fssai.status === "blocked" ? "Update FSSAI" : "Renew now"}</span>
      </span>
    </button>
  )
}
