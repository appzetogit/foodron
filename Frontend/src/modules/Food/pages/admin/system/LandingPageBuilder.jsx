import { useEffect, useState } from "react"
import { Loader2, Upload, Save, Plus, Trash2, CheckCircle2, ExternalLink } from "lucide-react"
import api from "@food/api"
import { getModuleToken } from "@food/utils/auth"
import { Input } from "@food/components/ui/input"
import { Label } from "@food/components/ui/label"
import { Button } from "@food/components/ui/button"
import { Card } from "@food/components/ui/card"
import { resolveLandingAsset } from "@food/pages/marketing/LandingPage"

const EMPTY = {
  heroBadgeText: "",
  heroHeadline: "",
  heroSubheadline: "",
  heroImageUrl: "",
  heroCtaText: "",
  heroSecondaryCtaText: "",
  heroVideoUrl: "",
  heroTagline: "",
  featureHighlights: [],
  whyChooseEyebrow: "",
  whyChooseHeadline: "",
  whyChooseDescription: "",
  whyChoosePoints: [],
  whyChooseCtaText: "",
  whyChooseImageUrl: "",
  howItWorksEyebrow: "",
  howItWorksHeadline: "",
  howItWorksLeftDecorUrl: "",
  howItWorksRightDecorUrl: "",
  howItWorksSteps: [],
  popularRestaurantsEyebrow: "",
  popularRestaurantsHeadline: "",
  popularRestaurantsCtaText: "",
  testimonialsEyebrow: "",
  testimonialsHeadline: "",
  testimonials: [],
  downloadAppHeadline: "",
  downloadAppDescription: "",
  downloadAppImageUrl: "",
  appStoreUrl: "",
  playStoreUrl: "",
  contactPhone: "",
  contactEmail: "",
  footerTagline: "",
  statsHighlights: [],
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

const ImageUploadField = ({ label, value, slot, uploading, onUpload }) => (
  <div>
    <Label>{label}</Label>
    <div className="mt-1 flex items-center gap-3">
      {value ? (
        <img
          src={resolveLandingAsset(value)}
          alt={label}
          className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
        />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[10px] text-slate-400">
          No image
        </div>
      )}
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-white px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
        {uploading === slot ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
        Upload Image
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && onUpload(slot, e.target.files[0])}
        />
      </label>
    </div>
  </div>
)

export default function LandingPageBuilder() {
  const [content, setContent] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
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
      setSavedNotice(false)
      const res = await api.patch("/food/marketing-landing-page/admin", content, getAuthConfig())
      if (res.data?.success) {
        setContent({ ...EMPTY, ...res.data.data })
        setSavedNotice(true)
        setTimeout(() => setSavedNotice(false), 3000)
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
      const res = await api.post("/food/marketing-landing-page/admin/image", formData, getAuthConfig())
      if (res.data?.success) {
        setContent({ ...EMPTY, ...res.data.data })
      }
    } finally {
      setUploading(null)
    }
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

  const updatePoint = (index, value) => {
    const next = [...content.whyChoosePoints]
    next[index] = value
    setContent({ ...content, whyChoosePoints: next })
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Landing Page Builder</h1>
          <p className="text-sm text-slate-500">Manage all sections, text, links, and images of the public landing page.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <a href="/" target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" /> Preview Page
            </a>
          </Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save Changes
          </Button>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="size-4" /> Landing page updated successfully.
        </div>
      )}

      {/* Hero Section */}
      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">Hero Section</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Top Badge Text</Label>
            <Input
              value={content.heroBadgeText}
              onChange={(e) => setContent({ ...content, heroBadgeText: e.target.value })}
            />
          </div>
          <div>
            <Label>Right Wave Tagline</Label>
            <Input
              value={content.heroTagline}
              onChange={(e) => setContent({ ...content, heroTagline: e.target.value })}
              placeholder="Good Food, Good Mood!"
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Headline</Label>
            <Input
              value={content.heroHeadline}
              onChange={(e) => setContent({ ...content, heroHeadline: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Subheadline</Label>
            <Input
              value={content.heroSubheadline}
              onChange={(e) => setContent({ ...content, heroSubheadline: e.target.value })}
            />
          </div>
          <div>
            <Label>Primary CTA Text</Label>
            <Input
              value={content.heroCtaText}
              onChange={(e) => setContent({ ...content, heroCtaText: e.target.value })}
            />
          </div>
          <div>
            <Label>Secondary CTA Text</Label>
            <Input
              value={content.heroSecondaryCtaText}
              onChange={(e) => setContent({ ...content, heroSecondaryCtaText: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Watch Video URL (optional)</Label>
            <Input
              value={content.heroVideoUrl}
              onChange={(e) => setContent({ ...content, heroVideoUrl: e.target.value })}
              placeholder="https://youtube.com/..."
            />
          </div>
          <div className="sm:col-span-2">
            <ImageUploadField
              label="Hero Food Image"
              value={content.heroImageUrl}
              slot="heroImageUrl"
              uploading={uploading}
              onUpload={handleUploadImage}
            />
          </div>
        </div>
      </Card>

      {/* Feature Highlights Strip */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Feature Strip (4 Cards Below Hero)</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => addListItem("featureHighlights", { icon: "zap", title: "", subtitle: "" })}
          >
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="space-y-3">
          {content.featureHighlights.map((item, index) => (
            <div key={index} className="grid grid-cols-1 items-center gap-3 sm:grid-cols-12">
              <select
                value={item.icon || "zap"}
                onChange={(e) => updateListItem("featureHighlights", index, "icon", e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm sm:col-span-3"
              >
                <option value="zap">Lightning (Fast)</option>
                <option value="shield">Shield (Secure)</option>
                <option value="store">Store (Restaurants)</option>
                <option value="card">Card (Payments)</option>
              </select>
              <Input
                className="sm:col-span-4"
                placeholder="Title"
                value={item.title}
                onChange={(e) => updateListItem("featureHighlights", index, "title", e.target.value)}
              />
              <Input
                className="sm:col-span-4"
                placeholder="Subtitle"
                value={item.subtitle}
                onChange={(e) => updateListItem("featureHighlights", index, "subtitle", e.target.value)}
              />
              <Button variant="ghost" size="icon" onClick={() => removeListItem("featureHighlights", index)}>
                <Trash2 className="size-4 text-rose-500" />
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Why Choose Fudron */}
      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">"Why Choose Us" Section</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>Eyebrow Label</Label>
              <Input
                value={content.whyChooseEyebrow}
                onChange={(e) => setContent({ ...content, whyChooseEyebrow: e.target.value })}
              />
            </div>
            <div>
              <Label>CTA Button Text</Label>
              <Input
                value={content.whyChooseCtaText}
                onChange={(e) => setContent({ ...content, whyChooseCtaText: e.target.value })}
              />
            </div>
          </div>
          <div>
            <Label>Headline</Label>
            <Input
              value={content.whyChooseHeadline}
              onChange={(e) => setContent({ ...content, whyChooseHeadline: e.target.value })}
            />
          </div>
          <div>
            <Label>Description</Label>
            <Input
              value={content.whyChooseDescription}
              onChange={(e) => setContent({ ...content, whyChooseDescription: e.target.value })}
            />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <Label>Checklist Points</Label>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                onClick={() => setContent({ ...content, whyChoosePoints: [...content.whyChoosePoints, ""] })}
              >
                <Plus className="size-3.5" /> Add Point
              </Button>
            </div>
            <div className="space-y-2">
              {content.whyChoosePoints.map((pt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input value={pt} onChange={(e) => updatePoint(idx, e.target.value)} />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setContent({
                        ...content,
                        whyChoosePoints: content.whyChoosePoints.filter((_, i) => i !== idx),
                      })
                    }
                  >
                    <Trash2 className="size-4 text-rose-500" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <ImageUploadField
            label="Delivery Rider Image"
            value={content.whyChooseImageUrl}
            slot="whyChooseImageUrl"
            uploading={uploading}
            onUpload={handleUploadImage}
          />
        </div>
      </Card>

      {/* How It Works */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">How It Works (3 Easy Steps)</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => addListItem("howItWorksSteps", { title: "", description: "", imageUrl: "" })}
          >
            <Plus className="size-4" /> Add Step
          </Button>
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Eyebrow Label</Label>
            <Input
              value={content.howItWorksEyebrow}
              onChange={(e) => setContent({ ...content, howItWorksEyebrow: e.target.value })}
            />
          </div>
          <div>
            <Label>Headline</Label>
            <Input
              value={content.howItWorksHeadline}
              onChange={(e) => setContent({ ...content, howItWorksHeadline: e.target.value })}
            />
          </div>
          <ImageUploadField
            label="Left Edge Food Decor"
            value={content.howItWorksLeftDecorUrl}
            slot="howItWorksLeftDecorUrl"
            uploading={uploading}
            onUpload={handleUploadImage}
          />
          <ImageUploadField
            label="Right Edge Food Decor"
            value={content.howItWorksRightDecorUrl}
            slot="howItWorksRightDecorUrl"
            uploading={uploading}
            onUpload={handleUploadImage}
          />
        </div>
        <div className="space-y-3">
          {content.howItWorksSteps.map((step, index) => (
            <div key={index} className="space-y-3 rounded-lg border border-slate-100 p-3">
              <div className="flex items-center gap-3">
                <Input
                  placeholder="Step Title (e.g. Choose Food)"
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
              <ImageUploadField
                label={`Step ${index + 1} Illustration`}
                value={step.imageUrl}
                slot={`howItWorksSteps.${index}`}
                uploading={uploading}
                onUpload={handleUploadImage}
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Popular Restaurants Section */}
      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">Popular Restaurants Header</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <Label>Eyebrow Label</Label>
            <Input
              value={content.popularRestaurantsEyebrow}
              onChange={(e) => setContent({ ...content, popularRestaurantsEyebrow: e.target.value })}
            />
          </div>
          <div>
            <Label>Headline</Label>
            <Input
              value={content.popularRestaurantsHeadline}
              onChange={(e) => setContent({ ...content, popularRestaurantsHeadline: e.target.value })}
            />
          </div>
          <div>
            <Label>Button Text</Label>
            <Input
              value={content.popularRestaurantsCtaText}
              onChange={(e) => setContent({ ...content, popularRestaurantsCtaText: e.target.value })}
            />
          </div>
        </div>
      </Card>

      {/* Testimonials */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Customer Testimonials</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() =>
              addListItem("testimonials", { name: "", role: "Customer", quote: "", avatarUrl: "", rating: 5 })
            }
          >
            <Plus className="size-4" /> Add Testimonial
          </Button>
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Eyebrow Label</Label>
            <Input
              value={content.testimonialsEyebrow}
              onChange={(e) => setContent({ ...content, testimonialsEyebrow: e.target.value })}
            />
          </div>
          <div>
            <Label>Headline</Label>
            <Input
              value={content.testimonialsHeadline}
              onChange={(e) => setContent({ ...content, testimonialsHeadline: e.target.value })}
            />
          </div>
        </div>
        <div className="space-y-4">
          {content.testimonials.map((t, index) => (
            <div key={index} className="space-y-3 rounded-lg border border-slate-100 p-3">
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
              <ImageUploadField
                label="Customer Avatar"
                value={t.avatarUrl}
                slot={`testimonials.${index}`}
                uploading={uploading}
                onUpload={handleUploadImage}
              />
            </div>
          ))}
        </div>
      </Card>

      {/* App Download & Footer Contact */}
      <Card className="p-5">
        <h3 className="mb-4 font-semibold text-slate-900">App Download Banner & Footer Contact</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Banner Headline</Label>
            <Input
              value={content.downloadAppHeadline}
              onChange={(e) => setContent({ ...content, downloadAppHeadline: e.target.value })}
            />
          </div>
          <div>
            <Label>Banner Description</Label>
            <Input
              value={content.downloadAppDescription}
              onChange={(e) => setContent({ ...content, downloadAppDescription: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <ImageUploadField
              label="Banner Preview Image"
              value={content.downloadAppImageUrl}
              slot="downloadAppImageUrl"
              uploading={uploading}
              onUpload={handleUploadImage}
            />
          </div>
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
          <div>
            <Label>Contact Phone</Label>
            <Input
              value={content.contactPhone}
              onChange={(e) => setContent({ ...content, contactPhone: e.target.value })}
            />
          </div>
          <div>
            <Label>Contact Email</Label>
            <Input
              value={content.contactEmail}
              onChange={(e) => setContent({ ...content, contactEmail: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Footer Tagline</Label>
            <Input
              value={content.footerTagline}
              onChange={(e) => setContent({ ...content, footerTagline: e.target.value })}
            />
          </div>
        </div>
      </Card>

      {/* Stats Highlights */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Trusted By / Stats Highlights</h3>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => addListItem("statsHighlights", { value: "", label: "" })}
          >
            <Plus className="size-4" /> Add
          </Button>
        </div>
        <div className="space-y-3">
          {content.statsHighlights.map((stat, index) => (
            <div key={index} className="flex items-center gap-3">
              <Input
                placeholder="Value (e.g. 1M+)"
                value={stat.value}
                onChange={(e) => updateListItem("statsHighlights", index, "value", e.target.value)}
              />
              <Input
                placeholder="Label (e.g. Happy Customers)"
                value={stat.label}
                onChange={(e) => updateListItem("statsHighlights", index, "label", e.target.value)}
              />
              <Button variant="ghost" size="icon" onClick={() => removeListItem("statsHighlights", index)}>
                <Trash2 className="size-4 text-rose-500" />
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
