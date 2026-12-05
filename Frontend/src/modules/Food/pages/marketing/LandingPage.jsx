import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion, useScroll, useMotionValueEvent, useInView, animate, AnimatePresence } from "framer-motion"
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
  Search,
  ShoppingBag,
  MapPin,
  PartyPopper,
  ChevronDown,
  Menu,
  X,
  Quote,
  Facebook,
  Instagram,
  Twitter,
  Linkedin,
  Youtube,
} from "lucide-react"
import api from "@food/api"
import { Button } from "@food/components/ui/button"
import { Card } from "@food/components/ui/card"
import { getCachedSettings, getCompanyName } from "@common/utils/businessSettings"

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
  howItWorksSteps: [
    { title: "Browse", description: "Explore restaurants and dishes near you." },
    { title: "Order", description: "Pick your favorites and check out in seconds." },
    { title: "Track", description: "Follow your order in real time as it comes to you." },
    { title: "Enjoy", description: "Your food arrives hot, fresh, and on time." },
  ],
  testimonials: [],
  faqs: [],
  appStoreUrl: "",
  playStoreUrl: "",
}

const STEP_ICONS = [Search, ShoppingBag, MapPin, PartyPopper]

const mergeSection = (fallback, incoming) => {
  if (!incoming || typeof incoming !== "object") return fallback
  const merged = { ...fallback }
  for (const key of Object.keys(fallback)) {
    const value = incoming[key]
    if (value !== undefined && value !== null && value !== "") merged[key] = value
  }
  return merged
}

const mergeLandingContent = (fallback, data) => {
  if (!data) return fallback
  const merged = { ...fallback, ...data }
  for (const key of ["heroHeadline", "heroSubheadline", "heroCtaText"]) {
    if (data[key] === undefined || data[key] === null || data[key] === "") merged[key] = fallback[key]
  }
  merged.userSection = mergeSection(fallback.userSection, data.userSection)
  merged.restaurantSection = mergeSection(fallback.restaurantSection, data.restaurantSection)
  merged.driverSection = mergeSection(fallback.driverSection, data.driverSection)
  for (const key of ["statsHighlights", "howItWorksSteps", "testimonials", "faqs"]) {
    merged[key] = Array.isArray(data[key]) ? data[key] : fallback[key]
  }
  return merged
}

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0 },
}

const Section = ({ children, className = "", id }) => (
  <motion.section
    id={id}
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, amount: 0.2 }}
    transition={{ duration: 0.6, ease: "easeOut" }}
    variants={fadeUp}
    className={className}
  >
    {children}
  </motion.section>
)

const CountUp = ({ value }) => {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const [display, setDisplay] = useState(value)
  const match = String(value).match(/^([^\d]*)([\d,.]+)(.*)$/)

  useEffect(() => {
    if (!inView || !match) return
    const prefix = match[1]
    const numeric = Number(match[2].replace(/,/g, ""))
    const suffix = match[3]
    if (!Number.isFinite(numeric)) return
    const controls = animate(0, numeric, {
      duration: 1.4,
      ease: "easeOut",
      onUpdate: (latest) => {
        setDisplay(`${prefix}${Math.round(latest).toLocaleString()}${suffix}`)
      },
    })
    return () => controls.stop()
  }, [inView]) // eslint-disable-line react-hooks/exhaustive-deps

  return <span ref={ref}>{display}</span>
}

const FaqItem = ({ faq, isOpen, onToggle }) => (
  <div className={`rounded-xl border bg-white transition-colors duration-200 ${isOpen ? "border-rose-200 shadow-sm" : "border-slate-200 hover:border-rose-100 hover:bg-rose-50/30"}`}>
    <button
      type="button"
      onClick={onToggle}
      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
    >
      <span className="font-semibold text-slate-900">{faq.question}</span>
      <ChevronDown
        className={`size-5 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
      />
    </button>
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          className="overflow-hidden"
        >
          <p className="px-5 pb-4 text-sm text-slate-600">{faq.answer}</p>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
)

export default function LandingPage() {
  const navigate = useNavigate()
  const [content, setContent] = useState(FALLBACK)
  const [scrolled, setScrolled] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [openFaqIndex, setOpenFaqIndex] = useState(0)
  const { scrollY } = useScroll()
  const settings = getCachedSettings() || {}
  const companyName = getCompanyName() || "Fudron"

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 24)
  })

  useEffect(() => {
    let active = true
    api
      .get("/food/marketing-landing-page/public")
      .then((res) => {
        if (!active) return
        const data = res?.data?.data
        if (data) setContent(mergeLandingContent(FALLBACK, data))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const scrollToSection = (id) => {
    setMobileNavOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const navLinks = [
    { id: "how-it-works", label: "How It Works" },
    { id: "for-restaurants", label: "For Restaurants" },
    { id: "for-riders", label: "For Riders" },
    { id: "download-app", label: "Download App" },
  ]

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

  const socialLinks = [
    { icon: Facebook, url: settings?.socialLinks?.facebook },
    { icon: Instagram, url: settings?.socialLinks?.instagram },
    { icon: Twitter, url: settings?.socialLinks?.twitter },
    { icon: Linkedin, url: settings?.socialLinks?.linkedin },
    { icon: Youtube, url: settings?.socialLinks?.youtube },
  ].filter((item) => item.url)

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50 text-slate-900">
      {/* Top navbar */}
      <motion.nav
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-white/90 shadow-sm backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
            <Sparkles className="size-5 text-rose-600" /> {companyName}
          </span>
          <div className="hidden items-center gap-8 md:flex">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => scrollToSection(link.id)}
                className="text-sm font-medium text-slate-600 transition-colors hover:text-rose-600"
              >
                {link.label}
              </button>
            ))}
          </div>
          <div className="hidden md:block">
            <Button className="gap-2" onClick={() => navigate("/food/user")}>
              Open App <ArrowRight className="size-4" />
            </Button>
          </div>
          <button
            className="md:hidden"
            onClick={() => setMobileNavOpen((open) => !open)}
            aria-label="Toggle navigation"
          >
            {mobileNavOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden bg-white shadow-md md:hidden"
            >
              <div className="flex flex-col gap-1 px-6 py-4">
                {navLinks.map((link) => (
                  <button
                    key={link.id}
                    onClick={() => scrollToSection(link.id)}
                    className="rounded-md px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {link.label}
                  </button>
                ))}
                <Button className="mt-2 gap-2" onClick={() => navigate("/food/user")}>
                  Open App <ArrowRight className="size-4" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      {/* Hero */}
      <header className="relative overflow-hidden pt-28 md:pt-32">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-gradient-to-br from-rose-400/30 to-orange-300/20 blur-3xl" />
          <div className="absolute top-40 -left-24 h-80 w-80 rounded-full bg-gradient-to-br from-sky-400/20 to-indigo-300/10 blur-3xl" />
          <motion.div
            animate={{ y: [0, -18, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-24 right-1/4 size-16 rounded-2xl bg-gradient-to-br from-amber-400 to-rose-400 opacity-20 blur-sm"
          />
          <motion.div
            animate={{ y: [0, 20, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
            className="absolute bottom-10 left-1/3 size-20 rounded-full bg-gradient-to-br from-sky-400 to-indigo-400 opacity-20 blur-sm"
          />
        </div>
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-10 px-6 pb-20 md:flex-row md:pb-28">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.12 } },
            }}
            className="flex-1 text-center md:text-left"
          >
            <motion.span
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-600"
            >
              <Sparkles className="size-3.5" /> {companyName}
            </motion.span>
            <motion.h1
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="text-4xl font-bold leading-tight tracking-tight text-slate-900 md:text-5xl lg:text-6xl"
            >
              {content.heroHeadline}
            </motion.h1>
            <motion.p
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="mx-auto mt-5 max-w-xl text-base text-slate-600 md:mx-0 md:text-lg"
            >
              {content.heroSubheadline}
            </motion.p>
            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start"
            >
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
            </motion.div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.3 }}
            className="relative flex-1"
          >
            {content.heroImageUrl ? (
              <img
                src={content.heroImageUrl}
                alt={companyName}
                className="mx-auto w-full max-w-md rounded-3xl object-cover shadow-xl"
              />
            ) : (
              <div className="mx-auto flex aspect-square w-full max-w-md items-center justify-center rounded-3xl bg-gradient-to-br from-rose-500 to-orange-400 shadow-xl">
                <UtensilsCrossed className="size-24 text-white/90" />
              </div>
            )}
            {content.statsHighlights?.[0] && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.9 }}
                className="absolute -bottom-6 left-1/2 w-56 -translate-x-1/2 rounded-2xl border border-slate-100 bg-white p-4 text-center shadow-lg md:left-auto md:right-0 md:translate-x-0"
              >
                <p className="text-2xl font-bold text-rose-600">{content.statsHighlights[0].value}</p>
                <p className="text-xs font-medium text-slate-500">{content.statsHighlights[0].label}</p>
              </motion.div>
            )}
          </motion.div>
        </div>
      </header>

      {/* Trust strip */}
      <Section className="border-y border-slate-100 bg-gradient-to-b from-white to-slate-50/60 px-6 py-16">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 sm:grid-cols-3">
          {[
            { icon: Clock, label: "Fast Delivery", desc: "Orders delivered in minutes, not hours.", accent: "from-rose-500 to-orange-400" },
            { icon: ShieldCheck, label: "Secure Payments", desc: "Your payments are always protected.", accent: "from-emerald-500 to-teal-400" },
            { icon: Sparkles, label: "Top Restaurants", desc: "Curated selection of the best places to eat.", accent: "from-sky-500 to-indigo-400" },
          ].map((item, idx) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.5, ease: "easeOut", delay: idx * 0.1 }}
              whileHover={{ y: -6 }}
            >
              <Card className="group h-full border-slate-200 p-5 transition-shadow duration-300 hover:shadow-xl hover:shadow-slate-200/70">
                <div
                  className={`mb-4 flex size-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6`}
                >
                  <item.icon className="size-5" />
                </div>
                <p className="font-semibold text-slate-900">{item.label}</p>
                <p className="mt-1 text-sm text-slate-500">{item.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </Section>

      {/* How it works */}
      {content.howItWorksSteps?.length > 0 && (
        <Section id="how-it-works" className="mx-auto max-w-6xl px-6 py-20">
          <div className="mb-14 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">How It Works</h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-600">
              Getting great food delivered has never been this simple.
            </p>
          </div>
          <div className="relative grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div className="absolute top-8 left-0 right-0 hidden h-px bg-gradient-to-r from-transparent via-rose-200 to-transparent lg:block" />
            {content.howItWorksSteps.map((step, idx) => {
              const Icon = STEP_ICONS[idx % STEP_ICONS.length]
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.5, ease: "easeOut", delay: idx * 0.12 }}
                  className="group relative flex flex-col items-center text-center"
                >
                  <motion.div
                    whileHover={{ scale: 1.12, rotate: 6 }}
                    className="relative z-10 mb-4 flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow-lg transition-shadow duration-300 group-hover:shadow-rose-300"
                  >
                    <Icon className="size-7" />
                  </motion.div>
                  <span className="mb-1 text-xs font-semibold text-rose-500">STEP {idx + 1}</span>
                  <h3 className="text-lg font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-600">{step.description}</p>
                </motion.div>
              )
            })}
          </div>
        </Section>
      )}

      {/* Onboarding cards */}
      <Section className="bg-white px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Everyone Is Welcome On {companyName}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-slate-600">
              Whether you want to order, sell, or deliver — get started in a minute.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {onboardingCards.map((card, idx) => (
              <motion.div
                id={card.key === "restaurant" ? "for-restaurants" : card.key === "driver" ? "for-riders" : undefined}
                key={card.key}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, ease: "easeOut", delay: idx * 0.1 }}
                whileHover={{ y: -10, scale: 1.03, rotate: idx % 2 === 0 ? -0.6 : 0.6 }}
                className="relative"
              >
                <div
                  className={`pointer-events-none absolute -inset-0.5 rounded-2xl bg-gradient-to-br ${card.accent} opacity-0 blur transition-opacity duration-300 group-hover:opacity-60`}
                />
                <Card
                  className="group relative h-full cursor-pointer overflow-hidden border-slate-200 p-0 shadow-sm transition-shadow duration-300 hover:shadow-2xl hover:shadow-rose-200/60"
                  onClick={card.onClick}
                >
                  <div className={`relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br ${card.accent}`}>
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.25),transparent_60%)]" />
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <motion.div whileHover={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 0.5 }}>
                        <card.icon className="size-16 text-white drop-shadow-md transition-transform duration-300 group-hover:scale-110" />
                      </motion.div>
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-semibold text-slate-900">{card.title}</h3>
                    <p className="mt-2 text-sm text-slate-600">{card.description}</p>
                    <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 transition-all group-hover:gap-2.5">
                      {card.ctaText}
                      <ArrowRight className="size-4" />
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* Stats */}
      {content.statsHighlights?.length > 0 && (
        <Section className="relative overflow-hidden bg-slate-900 py-16 text-white">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(244,63,94,0.15),transparent_50%),radial-gradient(circle_at_80%_80%,rgba(99,102,241,0.15),transparent_50%)]" />
          <div className="relative mx-auto grid max-w-6xl grid-cols-2 gap-8 px-6 md:grid-cols-4">
            {content.statsHighlights.map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.5 }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                whileHover={{ scale: 1.08 }}
                className="cursor-default rounded-2xl p-4 text-center transition-colors duration-300 hover:bg-white/5"
              >
                <p className="text-3xl font-bold drop-shadow-[0_0_18px_rgba(244,63,94,0.35)] md:text-4xl">
                  <CountUp value={stat.value} />
                </p>
                <p className="mt-1 text-sm text-slate-300">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </Section>
      )}

      {/* Testimonials */}
      {content.testimonials?.length > 0 && (
        <Section className="mx-auto max-w-6xl px-6 py-20">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Loved By Thousands
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {content.testimonials.map((t, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                whileHover={{ y: -6 }}
              >
                <Card className="group h-full p-6 transition-shadow duration-300 hover:shadow-xl hover:shadow-rose-100">
                  <Quote className="size-6 text-rose-300 transition-transform duration-300 group-hover:scale-110 group-hover:text-rose-400" />
                  <p className="mt-3 text-sm text-slate-600">{t.quote}</p>
                  <div className="mt-5 flex items-center gap-3">
                    {t.avatarUrl ? (
                      <img src={t.avatarUrl} alt={t.name} className="size-10 rounded-full object-cover" />
                    ) : (
                      <div className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-orange-400 text-sm font-semibold text-white">
                        {t.name?.[0] || "?"}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                      <p className="text-xs text-slate-500">{t.role}</p>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </Section>
      )}

      {/* App download */}
      <Section id="download-app" className="relative overflow-hidden bg-gradient-to-br from-rose-600 to-orange-500 px-6 py-20 text-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.15),transparent_50%)]" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-12 md:flex-row">
          <div className="flex-1 text-center md:text-left">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Get The App</h2>
            <p className="mx-auto mt-3 max-w-md text-rose-50 md:mx-0">
              Order faster, track live, and get exclusive app-only offers. Download {companyName} today.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              {content.playStoreUrl && (
                <a href={content.playStoreUrl} target="_blank" rel="noreferrer">
                  <Button size="lg" variant="secondary" className="gap-2">
                    <Smartphone className="size-4" /> Google Play
                  </Button>
                </a>
              )}
              {content.appStoreUrl && (
                <a href={content.appStoreUrl} target="_blank" rel="noreferrer">
                  <Button size="lg" variant="secondary" className="gap-2">
                    <Apple className="size-4" /> App Store
                  </Button>
                </a>
              )}
              {!content.playStoreUrl && !content.appStoreUrl && (
                <p className="text-sm text-rose-100">App links coming soon.</p>
              )}
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.6 }}
            className="relative flex-shrink-0"
          >
            <div className="relative h-72 w-40 rounded-[2rem] border-4 border-white/30 bg-white/10 shadow-2xl backdrop-blur-sm md:h-80 md:w-44">
              <div className="absolute left-1/2 top-3 h-1.5 w-8 -translate-x-1/2 rounded-full bg-white/40" />
              <div className="flex h-full flex-col items-center justify-center gap-3 px-4">
                <UtensilsCrossed className="size-10 text-white" />
                <p className="text-center text-xs font-semibold text-white">{companyName}</p>
              </div>
            </div>
          </motion.div>
        </div>
      </Section>

      {/* FAQ */}
      {content.faqs?.length > 0 && (
        <Section className="mx-auto max-w-3xl px-6 py-20">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Frequently Asked Questions
            </h2>
          </div>
          <div className="space-y-3">
            {content.faqs.map((faq, idx) => (
              <FaqItem
                key={idx}
                faq={faq}
                isOpen={openFaqIndex === idx}
                onToggle={() => setOpenFaqIndex(openFaqIndex === idx ? -1 : idx)}
              />
            ))}
          </div>
        </Section>
      )}

      {/* Footer CTA */}
      <Section className="relative mx-auto max-w-5xl overflow-hidden px-6 py-20 text-center">
        <motion.div
          animate={{ scale: [1, 1.1, 1], rotate: [0, 8, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-72 -translate-x-1/2 rounded-full bg-gradient-to-br from-rose-200/40 to-orange-200/30 blur-3xl"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="rounded-3xl border border-rose-100 bg-white/70 px-8 py-14 shadow-xl backdrop-blur-sm"
        >
          <h2 className="text-2xl font-bold text-slate-900 md:text-3xl">Ready to get started?</h2>
          <p className="mt-3 text-slate-600">Jump into the app and explore what's near you.</p>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.97 }} className="mt-6 inline-block">
            <Button size="lg" className="gap-2" onClick={() => navigate("/food/user")}>
              {content.heroCtaText}
              <ArrowRight className="size-4" />
            </Button>
          </motion.div>
        </motion.div>
      </Section>

      {/* Footer bar */}
      <footer className="bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-14 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <span className="flex items-center gap-2 text-lg font-bold text-white">
              <Sparkles className="size-5 text-rose-500" /> {companyName}
            </span>
            <p className="mt-3 max-w-xs text-sm text-slate-400">{content.heroSubheadline}</p>
            {socialLinks.length > 0 && (
              <div className="mt-5 flex items-center gap-3">
                {socialLinks.map((social, idx) => (
                  <a
                    key={idx}
                    href={social.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex size-9 items-center justify-center rounded-full bg-white/5 text-slate-300 transition-colors hover:bg-rose-600 hover:text-white"
                  >
                    <social.icon className="size-4" />
                  </a>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="mb-4 text-sm font-semibold text-white">Quick Links</p>
            <div className="flex flex-col gap-2 text-sm">
              {navLinks.map((link) => (
                <button
                  key={link.id}
                  onClick={() => scrollToSection(link.id)}
                  className="text-left text-slate-400 hover:text-white"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-4 text-sm font-semibold text-white">Get Started</p>
            <div className="flex flex-col gap-2 text-sm">
              <button onClick={() => navigate("/user/auth/login")} className="text-left text-slate-400 hover:text-white">
                Order Food
              </button>
              <button onClick={() => navigate("/food/restaurant/signup")} className="text-left text-slate-400 hover:text-white">
                Partner With Us
              </button>
              <button onClick={() => navigate("/food/delivery/login")} className="text-left text-slate-400 hover:text-white">
                Become A Rider
              </button>
            </div>
          </div>
          <div>
            <p className="mb-4 text-sm font-semibold text-white">Get The App</p>
            <div className="flex flex-col gap-2">
              {content.playStoreUrl && (
                <a href={content.playStoreUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
                  <Smartphone className="size-4" /> Google Play
                </a>
              )}
              {content.appStoreUrl && (
                <a href={content.appStoreUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white">
                  <Apple className="size-4" /> App Store
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 px-6 py-6 text-center text-sm text-slate-500">
          © {new Date().getFullYear()} {companyName}. All rights reserved.
        </div>
      </footer>
    </div>
  )
}
