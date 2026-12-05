import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion } from "framer-motion"
import {
  UtensilsCrossed,
  Store,
  Bike,
  Smartphone,
  Apple,
  ArrowRight,
  ShieldCheck,
  Clock,
  Sparkles,
} from "lucide-react"
import api from "@food/api"
import { Button } from "@food/components/ui/button"
import { Card } from "@food/components/ui/card"

const FALLBACK = {
  heroHeadline: "Food, Fast. Delivered With Care.",
  heroSubheadline:
    "Order from your favorite restaurants and get it delivered to your doorstep in minutes.",
  heroImageUrl: "",
  heroCtaText: "Order Now",
  userSection: {
    title: "Order Great Food",
    description: "Browse thousands of restaurants near you and get your favorites delivered fast.",
    imageUrl: "",
    ctaText: "Start Ordering",
  },
  restaurantSection: {
    title: "Grow Your Restaurant",
    description: "Partner with us to reach more customers and grow your business online.",
    imageUrl: "",
    ctaText: "Become a Partner",
  },
  driverSection: {
    title: "Earn As A Delivery Partner",
    description: "Deliver on your own schedule and earn with every order you complete.",
    imageUrl: "",
    ctaText: "Start Delivering",
  },
  statsHighlights: [],
  appStoreUrl: "",
  playStoreUrl: "",
}

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0 },
}

const Section = ({ children, className = "" }) => (
  <motion.section
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, amount: 0.25 }}
    transition={{ duration: 0.6, ease: "easeOut" }}
    variants={fadeUp}
    className={className}
  >
    {children}
  </motion.section>
)

export default function LandingPage() {
  const navigate = useNavigate()
  const [content, setContent] = useState(FALLBACK)

  useEffect(() => {
    let active = true
    api
      .get("/food/marketing-landing-page/public")
      .then((res) => {
        if (!active) return
        const data = res?.data?.data
        if (data) setContent({ ...FALLBACK, ...data })
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const onboardingCards = [
    {
      key: "user",
      icon: UtensilsCrossed,
      accent: "from-rose-500 to-orange-500",
      ...content.userSection,
      onClick: () => navigate("/user/auth/login"),
    },
    {
      key: "restaurant",
      icon: Store,
      accent: "from-amber-500 to-yellow-500",
      ...content.restaurantSection,
      onClick: () => navigate("/food/restaurant/signup"),
    },
    {
      key: "driver",
      icon: Bike,
      accent: "from-sky-500 to-indigo-500",
      ...content.driverSection,
      onClick: () => navigate("/food/delivery/login"),
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 text-slate-900">
      {/* Hero */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,_rgba(244,63,94,0.12),_transparent_55%)]" />
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-10 px-6 py-20 md:flex-row md:py-28">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="flex-1 text-center md:text-left"
          >
            <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600">
              <Sparkles className="size-3.5" /> Fudron
            </span>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-slate-900 md:text-5xl lg:text-6xl">
              {content.heroHeadline}
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base text-slate-600 md:mx-0 md:text-lg">
              {content.heroSubheadline}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              <Button size="lg" className="gap-2" onClick={() => navigate("/food/user")}>
                {content.heroCtaText}
                <ArrowRight className="size-4" />
              </Button>
              {content.playStoreUrl && (
                <a href={content.playStoreUrl} target="_blank" rel="noreferrer">
                  <Button size="lg" variant="outline" className="gap-2">
                    <Smartphone className="size-4" /> Play Store
                  </Button>
                </a>
              )}
              {content.appStoreUrl && (
                <a href={content.appStoreUrl} target="_blank" rel="noreferrer">
                  <Button size="lg" variant="outline" className="gap-2">
                    <Apple className="size-4" /> App Store
                  </Button>
                </a>
              )}
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.1 }}
            className="flex-1"
          >
            {content.heroImageUrl ? (
              <img
                src={content.heroImageUrl}
                alt="Fudron"
                className="mx-auto w-full max-w-md rounded-3xl object-cover shadow-xl"
              />
            ) : (
              <div className="mx-auto flex aspect-square w-full max-w-md items-center justify-center rounded-3xl bg-gradient-to-br from-rose-500 to-orange-400 shadow-xl">
                <UtensilsCrossed className="size-24 text-white/90" />
              </div>
            )}
          </motion.div>
        </div>
      </header>

      {/* Trust strip */}
      <Section className="border-y border-slate-100 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-10 sm:grid-cols-3">
          {[
            { icon: Clock, label: "Fast Delivery", desc: "Orders delivered in minutes, not hours." },
            { icon: ShieldCheck, label: "Secure Payments", desc: "Your payments are always protected." },
            { icon: Sparkles, label: "Top Restaurants", desc: "Curated selection of the best places to eat." },
          ].map((item) => (
            <div key={item.label} className="flex items-start gap-3">
              <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600">
                <item.icon className="size-5" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">{item.label}</p>
                <p className="text-sm text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Onboarding cards */}
      <Section className="mx-auto max-w-6xl px-6 py-20">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
            Everyone Is Welcome On Fudron
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-slate-600">
            Whether you want to order, sell, or deliver — get started in a minute.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {onboardingCards.map((card, idx) => (
            <motion.div
              key={card.key}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, ease: "easeOut", delay: idx * 0.1 }}
              variants={fadeUp}
            >
              <Card className="group h-full cursor-pointer overflow-hidden border-slate-200 p-0 transition-shadow hover:shadow-lg" onClick={card.onClick}>
                <div className={`flex h-36 items-center justify-center bg-gradient-to-br ${card.accent}`}>
                  {card.imageUrl ? (
                    <img src={card.imageUrl} alt={card.title} className="h-full w-full object-cover" />
                  ) : (
                    <card.icon className="size-14 text-white/90" />
                  )}
                </div>
                <div className="p-6">
                  <h3 className="text-lg font-semibold text-slate-900">{card.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{card.description}</p>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 group-hover:gap-2.5 transition-all">
                    {card.ctaText}
                    <ArrowRight className="size-4" />
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </Section>

      {/* Stats */}
      {content.statsHighlights?.length > 0 && (
        <Section className="bg-slate-900 py-16 text-white">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 md:grid-cols-4">
            {content.statsHighlights.map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-3xl font-bold md:text-4xl">{stat.value}</p>
                <p className="mt-1 text-sm text-slate-300">{stat.label}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Footer CTA */}
      <Section className="mx-auto max-w-4xl px-6 py-20 text-center">
        <h2 className="text-2xl font-bold text-slate-900 md:text-3xl">Ready to get started?</h2>
        <p className="mt-3 text-slate-600">Jump into the app and explore what's near you.</p>
        <Button size="lg" className="mt-6 gap-2" onClick={() => navigate("/food/user")}>
          {content.heroCtaText}
          <ArrowRight className="size-4" />
        </Button>
      </Section>

      <footer className="border-t border-slate-100 py-8 text-center text-sm text-slate-400">
        © {new Date().getFullYear()} Fudron. All rights reserved.
      </footer>
    </div>
  )
}
