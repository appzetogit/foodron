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
  whyChooseImageUrl: "",
  userSection: { title: "", description: "", imageUrl: "", ctaText: "" },
  restaurantSection: { title: "", description: "", imageUrl: "", ctaText: "" },
  driverSection: { title: "", description: "", imageUrl: "", ctaText: "" },
  statsHighlights: [],
  howItWorksSteps: [],
  testimonials: [],
  faqs: [],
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

  const updateListItem = (key, index, field, value) => {
    const next = [...content[key]]
    next[index] = { ...next[index], [field]: value }
    setContent({ ...content, [key]: next })
  }

  const addListItem = (key, emptyItem) => {
    setContent({ ...content, [key]: [...content[key], emptyItem] })
  }

  const removeListItem = (key, index) => {
    setContent({ ...content, [key]: content[key].filter((_, i) => i !== index) })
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

      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">"Why Choose Us" Image</h3>
        <p className="mb-3 text-sm text-slate-500">Shown next to the delivery-experience section (e.g. a delivery rider photo).</p>
        <div className="flex items-center gap-3">
          {content.whyChooseImageUrl && (
            <img src={content.whyChooseImageUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 py-1.5 text-sm">
            {uploading === "whyChooseImageUrl" ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            Upload
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleUploadImage("whyChooseImageUrl", e.target.files[0])}
            />
          </label>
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

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">How It Works Steps</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => addListItem("howItWorksSteps", { title: "", description: "" })}
          >
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="space-y-3">
          {content.howItWorksSteps.map((step, index) => (
            <div key={index} className="flex items-center gap-3">
              <Input
                placeholder="Title (e.g. Browse)"
                value={step.title}
                onChange={(e) => updateListItem("howItWorksSteps", index, "title", e.target.value)}
              />
              <Input
                placeholder="Description"
                value={step.description}
                onChange={(e) => updateListItem("howItWorksSteps", index, "description", e.target.value)}
              />
              <Button variant="ghost" size="icon" onClick={() => removeListItem("howItWorksSteps", index)}>
                <Trash2 className="size-4 text-rose-500" />
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Testimonials</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => addListItem("testimonials", { name: "", role: "", quote: "", avatarUrl: "" })}
          >
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="space-y-4">
          {content.testimonials.map((t, index) => (
            <div key={index} className="space-y-2 rounded-lg border border-slate-100 p-3">
              <div className="flex items-center gap-3">
                <Input
                  placeholder="Name"
                  value={t.name}
                  onChange={(e) => updateListItem("testimonials", index, "name", e.target.value)}
                />
                <Input
                  placeholder="Role (e.g. Regular Customer)"
                  value={t.role}
                  onChange={(e) => updateListItem("testimonials", index, "role", e.target.value)}
                />
                <Button variant="ghost" size="icon" onClick={() => removeListItem("testimonials", index)}>
                  <Trash2 className="size-4 text-rose-500" />
                </Button>
              </div>
              <Input
                placeholder="Quote"
                value={t.quote}
                onChange={(e) => updateListItem("testimonials", index, "quote", e.target.value)}
              />
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">FAQs</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => addListItem("faqs", { question: "", answer: "" })}
          >
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="space-y-4">
          {content.faqs.map((faq, index) => (
            <div key={index} className="space-y-2 rounded-lg border border-slate-100 p-3">
              <div className="flex items-center gap-3">
                <Input
                  placeholder="Question"
                  value={faq.question}
                  onChange={(e) => updateListItem("faqs", index, "question", e.target.value)}
                />
                <Button variant="ghost" size="icon" onClick={() => removeListItem("faqs", index)}>
                  <Trash2 className="size-4 text-rose-500" />
                </Button>
              </div>
              <Input
                placeholder="Answer"
                value={faq.answer}
                onChange={(e) => updateListItem("faqs", index, "answer", e.target.value)}
              />
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
