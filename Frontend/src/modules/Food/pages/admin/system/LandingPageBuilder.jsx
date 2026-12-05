import { useEffect, useState } from "react"
import { Loader2, Upload, Save, Plus, Trash2 } from "lucide-react"
import api from "@food/api"
import { getModuleToken } from "@food/utils/auth"
import { Input } from "@food/components/ui/input"
import { Label } from "@food/components/ui/label"
import { Button } from "@food/components/ui/button"
import { Card } from "@food/components/ui/card"

const EMPTY = {
  heroHeadline: "",
  heroSubheadline: "",
  heroImageUrl: "",
  heroCtaText: "",
  userSection: { title: "", description: "", imageUrl: "", ctaText: "" },
  restaurantSection: { title: "", description: "", imageUrl: "", ctaText: "" },
  driverSection: { title: "", description: "", imageUrl: "", ctaText: "" },
  statsHighlights: [],
  appStoreUrl: "",
  playStoreUrl: "",
}

const getAuthConfig = (additionalConfig = {}) => {
  const adminToken = getModuleToken("admin")
  if (!adminToken) return additionalConfig
  return {
    ...additionalConfig,
    contextModule: "admin",
    headers: {
      ...additionalConfig.headers,
      Authorization: `Bearer ${adminToken.trim()}`,
    },
  }
}

const SectionEditor = ({ label, slot, value, onChange, onUploadImage, uploading }) => (
  <Card className="p-5">
    <h3 className="mb-4 font-semibold text-slate-900">{label}</h3>
    <div className="space-y-3">
      <div>
        <Label>Title</Label>
        <Input
          value={value.title}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </div>
      <div>
        <Label>Description</Label>
        <Input
          value={value.description}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
        />
      </div>
      <div>
        <Label>CTA Button Text</Label>
        <Input
          value={value.ctaText}
          onChange={(e) => onChange({ ...value, ctaText: e.target.value })}
        />
      </div>
      <div>
        <Label>Image</Label>
        <div className="flex items-center gap-3">
          {value.imageUrl && (
            <img src={value.imageUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-1.5 text-sm">
            {uploading === slot ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            Upload
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && onUploadImage(slot, e.target.files[0])}
            />
          </label>
        </div>
      </div>
    </div>
  </Card>
)

export default function LandingPageBuilder() {
  const [content, setContent] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(null)

  const fetchContent = async () => {
    try {
      setLoading(true)
      const res = await api.get("/food/marketing-landing-page/admin", getAuthConfig())
      if (res.data?.success) {
        setContent({ ...EMPTY, ...res.data.data })
      }
    } catch {
      // keep defaults on failure
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchContent()
  }, [])

  const handleSave = async () => {
    try {
      setSaving(true)
      const res = await api.patch("/food/marketing-landing-page/admin", content, getAuthConfig())
      if (res.data?.success) {
        setContent({ ...EMPTY, ...res.data.data })
      }
    } finally {
      setSaving(false)
    }
  }

  const handleUploadImage = async (slot, file) => {
    try {
      setUploading(slot)
      const formData = new FormData()
      formData.append("file", file)
      formData.append("slot", slot)
      const res = await api.post(
        "/food/marketing-landing-page/admin/image",
        formData,
        getAuthConfig()
      )
      if (res.data?.success) {
        setContent({ ...EMPTY, ...res.data.data })
      }
    } finally {
      setUploading(null)
    }
  }

  const updateStat = (index, field, value) => {
    const next = [...content.statsHighlights]
    next[index] = { ...next[index], [field]: value }
    setContent({ ...content, statsHighlights: next })
  }

  const addStat = () => {
    setContent({ ...content, statsHighlights: [...content.statsHighlights, { label: "", value: "" }] })
  }

  const removeStat = (index) => {
    setContent({ ...content, statsHighlights: content.statsHighlights.filter((_, i) => i !== index) })
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-6 animate-spin text-slate-400" />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">Landing Page Builder</h1>
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save Changes
        </Button>
      </div>

      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">Hero Section</h3>
        <div className="space-y-3">
          <div>
            <Label>Headline</Label>
            <Input
              value={content.heroHeadline}
              onChange={(e) => setContent({ ...content, heroHeadline: e.target.value })}
            />
          </div>
          <div>
            <Label>Subheadline</Label>
            <Input
              value={content.heroSubheadline}
              onChange={(e) => setContent({ ...content, heroSubheadline: e.target.value })}
            />
          </div>
          <div>
            <Label>CTA Button Text</Label>
            <Input
              value={content.heroCtaText}
              onChange={(e) => setContent({ ...content, heroCtaText: e.target.value })}
            />
          </div>
          <div>
            <Label>Hero Image</Label>
            <div className="flex items-center gap-3">
              {content.heroImageUrl && (
                <img src={content.heroImageUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-1.5 text-sm">
                {uploading === "heroImageUrl" ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleUploadImage("heroImageUrl", e.target.files[0])}
                />
              </label>
            </div>
          </div>
        </div>
      </Card>

      <SectionEditor
        label="Customer Onboarding Section"
        slot="userSection"
        value={content.userSection}
        onChange={(v) => setContent({ ...content, userSection: v })}
        onUploadImage={handleUploadImage}
        uploading={uploading}
      />
      <SectionEditor
        label="Restaurant Partner Section"
        slot="restaurantSection"
        value={content.restaurantSection}
        onChange={(v) => setContent({ ...content, restaurantSection: v })}
        onUploadImage={handleUploadImage}
        uploading={uploading}
      />
      <SectionEditor
        label="Delivery Partner Section"
        slot="driverSection"
        value={content.driverSection}
        onChange={(v) => setContent({ ...content, driverSection: v })}
        onUploadImage={handleUploadImage}
        uploading={uploading}
      />

      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">App Download Links</h3>
        <div className="space-y-3">
          <div>
            <Label>Play Store URL</Label>
            <Input
              value={content.playStoreUrl}
              onChange={(e) => setContent({ ...content, playStoreUrl: e.target.value })}
              placeholder="https://play.google.com/store/apps/details?id=..."
            />
          </div>
          <div>
            <Label>App Store URL</Label>
            <Input
              value={content.appStoreUrl}
              onChange={(e) => setContent({ ...content, appStoreUrl: e.target.value })}
              placeholder="https://apps.apple.com/app/..."
            />
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Stats Highlights</h3>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={addStat}>
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="space-y-3">
          {content.statsHighlights.map((stat, index) => (
            <div key={index} className="flex items-center gap-3">
              <Input
                placeholder="Value (e.g. 10K+)"
                value={stat.value}
                onChange={(e) => updateStat(index, "value", e.target.value)}
              />
              <Input
                placeholder="Label (e.g. Happy Customers)"
                value={stat.label}
                onChange={(e) => updateStat(index, "label", e.target.value)}
              />
              <Button variant="ghost" size="icon" onClick={() => removeStat(index)}>
                <Trash2 className="size-4 text-rose-500" />
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
