import { useEffect, useState } from "react"
import { Loader2, ShieldCheck } from "lucide-react"
import { adminAPI } from "@food/api"
import { toast } from "sonner"

export default function FssaiSettings() {
  const [form, setForm] = useState({ reminderDays: "15", graceDays: "7" })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    adminAPI
      .getFssaiSettings()
      .then((res) => {
        const d = res?.data?.data || {}
        setForm({ reminderDays: String(d.reminderDays ?? 15), graceDays: String(d.graceDays ?? 7) })
      })
      .catch(() => toast.error("Failed to load FSSAI settings"))
      .finally(() => setLoading(false))
  }, [])

  const save = async () => {
    const reminderDays = Number(form.reminderDays)
    const graceDays = Number(form.graceDays)
    if (!Number.isInteger(reminderDays) || reminderDays < 1 || reminderDays > 365) {
      toast.error("Reminder days must be a whole number between 1 and 365")
      return
    }
    if (!Number.isInteger(graceDays) || graceDays < 0 || graceDays > 90) {
      toast.error("Grace days must be a whole number between 0 and 90")
      return
    }
    setSaving(true)
    try {
      await adminAPI.updateFssaiSettings({ reminderDays, graceDays })
      toast.success("FSSAI settings saved")
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to save FSSAI settings")
    } finally {
      setSaving(false)
    }
  }

  const field = (key, label, hint, min, max) => (
    <div>
      <label className="block text-sm font-semibold text-slate-800 mb-1">{label}</label>
      <input
        type="number"
        min={min}
        max={max}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <p className="text-xs text-slate-500 mt-1">{hint}</p>
    </div>
  )

  return (
    <div className="p-4 lg:p-6 max-w-xl">
      <div className="flex items-center gap-2 mb-4">
        <ShieldCheck className="h-6 w-6 text-blue-600" />
        <h1 className="text-xl font-bold text-slate-900">FSSAI Expiry Settings</h1>
      </div>
      {loading ? (
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
          {field("reminderDays", "Reminder before expiry (days)", "Restaurant and admin get a daily notification starting this many days before the FSSAI expiry date.", 1, 365)}
          {field("graceDays", "Service allowed after expiry (days)", "After the expiry date the restaurant keeps receiving orders (each order shows an FSSAI warning) for this many days. After that it is forced offline and cannot go online until new FSSAI details are submitted and approved by admin. 0 = offline immediately after expiry day.", 0, 90)}
          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      )}
    </div>
  )
}
