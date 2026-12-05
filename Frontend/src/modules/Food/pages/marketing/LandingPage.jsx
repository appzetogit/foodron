import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion, useScroll, useMotionValueEvent, useInView, animate, useReducedMotion, AnimatePresence } from "framer-motion"
import {
  UtensilsCrossed,
  Store,
  Bike,
  Smartphone,
  Apple,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Zap,
  Globe2,
  CreditCard,
  Sparkles,
  Search,
  ShoppingBag,
  MapPin,
  Star,
  Clock3,
  ChevronDown,
  Menu,
  X,
  Quote,
  PlayCircle,
  Facebook,
  Instagram,
  Twitter,
  Linkedin,
  Youtube,
} from "lucide-react"
import api, { restaurantAPI } from "@food/api"
import { Button } from "@food/components/ui/button"
import { Card } from "@food/components/ui/card"
import { getCachedSettings, getCompanyName } from "@common/utils/businessSettings"

const BRAND = {
  red: "#F21D25",
  orange: "#FF5A1F",
  dark: "#171923",
  light: "#FFF8F7",
}

const FALLBACK = {
  heroHeadline: "Delicious Food Delivered Fast!",
  heroSubheadline:
    "Order from your favorite restaurants and get it delivered to your doorstep in minutes.",
  heroImageUrl: "",
  heroCtaText: "Order Now",
  whyChooseImageUrl: "",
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
  statsHighlights: [{ label: "Happy Customers", value: "1M+" }],
  howItWorksSteps: [
    { title: "Choose Food", description: "Browse from top restaurants and select your favorite dishes." },
    { title: "Place Order", description: "Add to cart and confirm your order in seconds." },
    { title: "Get It Delivered", description: "Relax! Your food is on the way to your doorstep." },
  ],
  testimonials: [],
  faqs: [],
  appStoreUrl: "",
  playStoreUrl: "",
}

const FEATURE_TILES = [
  { icon: Zap, label: "Super Fast Delivery", desc: "In Minutes" },
  { icon: ShieldCheck, label: "100% Safe & Secure", desc: "Your Data Our Priority" },
  { icon: Globe2, label: "Wide Restaurant Choice", desc: "From Local to Premium" },
  { icon: CreditCard, label: "Easy & Flexible Payments", desc: "UPI, Cards & More" },
]

const WHY_CHOOSE_POINTS = [
  "Real-time Order Tracking",
  "Exclusive Offers & Discounts",
  "Multi-Cuisine Options",
  "24x7 Customer Support",
]

const STEP_ICONS = [Search, ShoppingBag, MapPin]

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
  for (const key of ["heroHeadline", "heroSubheadline", "heroCtaText", "whyChooseImageUrl"]) {
    if (data[key] === undefined || data[key] === null || data[key] === "") merged[key] = fallback[key]
  }
  merged.userSection = mergeSection(fallback.userSection, data.userSection)
  merged.restaurantSection = mergeSection(fallback.restaurantSection, data.restaurantSection)
  merged.driverSection = mergeSection(fallback.driverSection, data.driverSection)
  for (const key of ["statsHighlights", "howItWorksSteps", "testimonials", "faqs"]) {
    merged[key] = Array.isArray(data[key]) && data[key].length > 0 ? data[key] : fallback[key]
  }
  return merged
}

const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: { opacity: 1, y: 0 },
}

const Section = ({ children, className = "", id }) => {
  const reduceMotion = useReducedMotion()
  return (
    <motion.section
      id={id}
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      variants={fadeUp}
      className={className}
    >
      {children}
    </motion.section>
  )
}

const CountUp = ({ value }) => {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const reduceMotion = useReducedMotion()
  const [display, setDisplay] = useState(value)
  const match = String(value).match(/^([^\d]*)([\d,.]+)(.*)$/)

  useEffect(() => {
    if (!inView || !match || reduceMotion) return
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
  <div className={`rounded-xl border bg-white transition-colors duration-200 ${isOpen ? "shadow-sm" : "border-slate-200 hover:bg-[#FFF8F7]"}`} style={isOpen ? { borderColor: BRAND.red } : undefined}>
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

const ScrollCarousel = ({ children, ariaLabel }) => {
  const scrollRef = useRef(null)
  const scrollByAmount = (dir) => {
    scrollRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" })
  }
  return (
    <div className="relative">
      <div
        ref={scrollRef}
        aria-label={ariaLabel}
        className="flex snap-x gap-5 overflow-x-auto scroll-smooth pb-2 scrollbar-hide"
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => scrollByAmount(-1)}
        aria-label="Scroll left"
        className="absolute left-0 top-1/2 hidden -translate-x-4 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white p-2 shadow-md transition-transform hover:scale-110 sm:flex"
      >
        <ArrowLeft className="size-4 text-slate-700" />
      </button>
      <button
        type="button"
        onClick={() => scrollByAmount(1)}
        aria-label="Scroll right"
        className="absolute right-0 top-1/2 hidden translate-x-4 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white p-2 shadow-md transition-transform hover:scale-110 sm:flex"
      >
        <ArrowRight className="size-4 text-slate-700" />
      </button>
    </div>
  )
}

export default function LandingPage() {
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const [content, setContent] = useState(FALLBACK)
  const [restaurants, setRestaurants] = useState([])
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

  useEffect(() => {
    let active = true
    restaurantAPI
      .getRestaurants({ limit: 8 })
      .then((res) => {
        if (!active) return
        const list = res?.data?.data?.restaurants || res?.data?.data || []
        setRestaurants(Array.isArray(list) ? list.slice(0, 8) : [])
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
    { id: "top", label: "Home" },
    { id: "why-choose", label: "About" },
    { id: "features", label: "Features" },
    { id: "restaurants", label: "Restaurants" },
    { id: "download-app", label: "Download App" },
    { id: "contact", label: "Contact" },
  ]

  const onboardingCards = [
    {
      key: "user",
      icon: UtensilsCrossed,
      ...content.userSection,
      onClick: () => navigate("/user/auth/login"),
    },
    {
      key: "restaurant",
      icon: Store,
      ...content.restaurantSection,
      onClick: () => navigate("/food/restaurant/signup"),
    },
    {
      key: "driver",
      icon: Bike,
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
    <div className="min-h-screen bg-white text-slate-900">
      {/* Premium Navbar */}
      <motion.nav
        id="top"
        initial={reduceMotion ? false : { y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-white/95 shadow-sm backdrop-blur-md" : "bg-white/70 backdrop-blur-sm"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
          <span className="flex items-center gap-2 text-xl font-extrabold tracking-tight" style={{ color: BRAND.dark }}>
            <span
              className="flex size-9 items-center justify-center rounded-xl text-white shadow-md"
              style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
            >
              <UtensilsCrossed className="size-5" />
            </span>
            {companyName}
          </span>
          <div className="hidden items-center gap-8 lg:flex">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => scrollToSection(link.id)}
                className="text-sm font-semibold text-slate-600 transition-colors hover:text-[#F21D25]"
              >
                {link.label}
              </button>
            ))}
          </div>
          <div className="hidden lg:block">
            <motion.button
              whileHover={reduceMotion ? undefined : { scale: 1.05 }}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              onClick={() => navigate("/food/user")}
              className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
            >
              Order Now <ArrowRight className="size-4" />
            </motion.button>
          </div>
          <button
            className="lg:hidden"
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
              className="overflow-hidden bg-white shadow-md lg:hidden"
            >
              <div className="flex flex-col gap-1 px-6 py-4">
                {navLinks.map((link) => (
                  <button
                    key={link.id}
                    onClick={() => scrollToSection(link.id)}
                    className="rounded-md px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {link.label}
                  </button>
                ))}
                <button
                  onClick={() => navigate("/food/user")}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white shadow-lg"
                  style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                >
                  Order Now <ArrowRight className="size-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      {/* Hero */}
      <header className="relative overflow-hidden pt-32 md:pt-36" style={{ backgroundColor: BRAND.light }}>
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div
            className="absolute -right-32 -top-32 h-[32rem] w-[32rem] rounded-full opacity-25 blur-3xl"
            style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
          />
          {!reduceMotion && (
            <>
              <motion.div
                animate={{ y: [0, -20, 0], rotate: [0, 8, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-28 right-[12%] text-4xl"
              >
                🍕
              </motion.div>
              <motion.div
                animate={{ y: [0, 18, 0], rotate: [0, -6, 0] }}
                transition={{ duration: 7, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                className="absolute bottom-24 left-[8%] text-4xl"
              >
                🍔
              </motion.div>
              <motion.div
                animate={{ y: [0, -14, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
                className="absolute top-1/2 right-[6%] text-3xl"
              >
                🥤
              </motion.div>
            </>
          )}
        </div>
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-12 px-6 pb-20 md:flex-row md:pb-28">
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }}
            className="flex-1 text-center md:text-left"
          >
            <motion.span
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: "rgba(242,29,37,0.08)", color: BRAND.red }}
            >
              <Zap className="size-3.5" /> Fastest Food Delivery
            </motion.span>
            <motion.h1
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl lg:text-6xl"
              style={{ color: BRAND.dark }}
            >
              {(() => {
                const words = content.heroHeadline.trim().split(" ")
                const lastWord = words.slice(-1)[0] || ""
                const leadWords = words.slice(0, -1).join(" ")
                return (
                  <>
                    {leadWords}
                    {leadWords && <br />}
                    <span style={{ color: BRAND.red }}>{lastWord}</span>
                  </>
                )
              })()}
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
              <motion.button
                whileHover={reduceMotion ? undefined : { scale: 1.05 }}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => navigate("/food/user")}
                className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold text-white shadow-xl"
                style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
              >
                <UtensilsCrossed className="size-4" /> {content.heroCtaText} <ArrowRight className="size-4" />
              </motion.button>
              <motion.button
                whileHover={reduceMotion ? undefined : { scale: 1.05 }}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                onClick={() => scrollToSection("why-choose")}
                className="inline-flex items-center gap-2 rounded-full border-2 px-7 py-3.5 text-sm font-bold"
                style={{ borderColor: BRAND.dark, color: BRAND.dark }}
              >
                <PlayCircle className="size-4" /> Explore More
              </motion.button>
            </motion.div>
            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="mt-8 flex items-center justify-center gap-3 md:justify-start"
            >
              <div className="flex -space-x-3">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="flex size-9 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white"
                    style={{ background: i === 1 ? BRAND.orange : BRAND.red }}
                  >
                    {String.fromCharCode(65 + i)}
                  </div>
                ))}
              </div>
              <div className="text-left">
                <p className="text-xs font-semibold text-slate-500">Trusted by</p>
                <p className="text-sm font-bold" style={{ color: BRAND.dark }}>
                  {content.statsHighlights?.[0]?.value || "1M+"} Happy Customers
                </p>
              </div>
            </motion.div>
          </motion.div>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut", delay: 0.3 }}
            className="relative flex-1"
          >
            {content.heroImageUrl ? (
              <img
                src={content.heroImageUrl}
                alt={companyName}
                className="mx-auto w-full max-w-lg rounded-[2rem] object-cover shadow-2xl"
              />
            ) : (
              <div
                className="mx-auto flex aspect-square w-full max-w-lg items-center justify-center rounded-[2rem] shadow-2xl"
                style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
              >
                <UtensilsCrossed className="size-28 text-white/90" />
              </div>
            )}
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, -10, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -left-4 top-8 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-xl md:-left-8"
            >
              <Bike className="size-5" style={{ color: BRAND.red }} />
              <div>
                <p className="text-xs font-bold text-slate-900">Good Food</p>
                <p className="text-[11px] text-slate-500">Good Mood!</p>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </header>

      {/* Features strip */}
      <Section id="features" className="relative z-10 -mt-10 px-6 pb-16 md:-mt-14">
        <div className="mx-auto max-w-6xl rounded-3xl border border-slate-100 bg-white p-6 shadow-xl md:p-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_TILES.map((item, idx) => (
              <motion.div
                key={item.label}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: idx * 0.08 }}
                whileHover={reduceMotion ? undefined : { y: -4 }}
                className="flex items-start gap-3"
              >
                <div
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white shadow-md"
                  style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                >
                  <item.icon className="size-5" />
                </div>
                <div>
                  <p className="font-bold text-slate-900">{item.label}</p>
                  <p className="text-sm text-slate-500">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* Why Choose Fudron */}
      <Section id="why-choose" className="px-6 py-10 md:py-16">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-14 md:grid-cols-2">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6 }}
          >
            <span className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: BRAND.red }}>
              — Why Choose {companyName}?
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl" style={{ color: BRAND.dark }}>
              A Better Food Delivery Experience
            </h2>
            <p className="mt-4 text-slate-600">
              We bring your favorite food closer to you with fast delivery, great offers and a seamless experience.
            </p>
            <div className="mt-6 space-y-3">
              {WHY_CHOOSE_POINTS.map((point, idx) => (
                <motion.div
                  key={point}
                  initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.5 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  className="flex items-center gap-3"
                >
                  <span
                    className="flex size-6 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: BRAND.red }}
                  >
                    <Star className="size-3.5 fill-white" />
                  </span>
                  <span className="font-medium text-slate-700">{point}</span>
                </motion.div>
              ))}
            </div>
            <motion.button
              whileHover={reduceMotion ? undefined : { scale: 1.05 }}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              onClick={() => navigate("/food/user")}
              className="mt-8 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold text-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
            >
              Explore More <ArrowRight className="size-4" />
            </motion.button>
          </motion.div>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6 }}
            className="relative mx-auto"
          >
            {content.whyChooseImageUrl ? (
              <img
                src={content.whyChooseImageUrl}
                alt="Delivery partner"
                className="mx-auto h-[26rem] w-full max-w-sm rounded-[2rem] object-cover shadow-2xl"
              />
            ) : (
              <div
                className="mx-auto flex h-[26rem] w-full max-w-sm items-center justify-center rounded-[2rem] shadow-2xl"
                style={{ background: `linear-gradient(135deg, ${BRAND.dark}, #2d3240)` }}
              >
                <Bike className="size-24 text-white/80" />
              </div>
            )}
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
              transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -left-6 top-10 flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-xl"
            >
              <MapPin className="size-4" style={{ color: BRAND.red }} />
              <div>
                <p className="text-[11px] text-slate-500">Track Your</p>
                <p className="text-xs font-bold" style={{ color: BRAND.dark }}>Order Live</p>
              </div>
            </motion.div>
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, 10, 0] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
              className="absolute -right-4 bottom-12 flex items-center gap-2 rounded-xl bg-white px-4 py-3 shadow-xl"
            >
              <Sparkles className="size-4" style={{ color: BRAND.orange }} />
              <p className="text-xs font-bold" style={{ color: BRAND.dark }}>Exclusive Offers</p>
            </motion.div>
          </motion.div>
        </div>
      </Section>

      {/* How it works */}
      {content.howItWorksSteps?.length > 0 && (
        <Section className="px-6 py-16 md:py-20" style={{ backgroundColor: BRAND.light }}>
          <div className="mx-auto max-w-6xl">
            <div className="mb-14 text-center">
              <span className="mb-2 inline-block text-xs font-bold uppercase tracking-wider" style={{ color: BRAND.red }}>
                — How It Works?
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl" style={{ color: BRAND.dark }}>
                Order in 3 Easy Steps
              </h2>
            </div>
            <div className="relative grid grid-cols-1 gap-10 sm:grid-cols-3">
              <div className="absolute top-8 left-[16.5%] right-[16.5%] hidden h-0.5 sm:block" style={{ background: `linear-gradient(90deg, ${BRAND.red}, ${BRAND.orange})` }} />
              {content.howItWorksSteps.slice(0, 3).map((step, idx) => {
                const Icon = STEP_ICONS[idx % STEP_ICONS.length]
                return (
                  <motion.div
                    key={idx}
                    initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.5, delay: idx * 0.12 }}
                    className="relative flex flex-col items-center text-center"
                  >
                    <motion.div
                      whileHover={reduceMotion ? undefined : { scale: 1.12 }}
                      className="relative z-10 mb-4 flex size-16 items-center justify-center rounded-full text-white shadow-lg"
                      style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                    >
                      <Icon className="size-7" />
                      <span className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full bg-white text-xs font-extrabold shadow" style={{ color: BRAND.red }}>
                        {idx + 1}
                      </span>
                    </motion.div>
                    <h3 className="text-lg font-bold text-slate-900">{step.title}</h3>
                    <p className="mt-1.5 max-w-xs text-sm text-slate-600">{step.description}</p>
                  </motion.div>
                )
              })}
            </div>
          </div>
        </Section>
      )}

      {/* Popular Restaurants (real public data) */}
      {restaurants.length > 0 && (
        <Section id="restaurants" className="px-6 py-16 md:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 flex items-end justify-between">
              <div>
                <span className="mb-2 inline-block text-xs font-bold uppercase tracking-wider" style={{ color: BRAND.red }}>
                  — Popular Restaurants
                </span>
                <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl" style={{ color: BRAND.dark }}>
                  Top Picks for You
                </h2>
              </div>
              <button
                onClick={() => navigate("/food/user")}
                className="hidden items-center gap-1.5 rounded-full border-2 px-5 py-2 text-sm font-bold sm:inline-flex"
                style={{ borderColor: BRAND.red, color: BRAND.red }}
              >
                View All <ArrowRight className="size-4" />
              </button>
            </div>
            <ScrollCarousel ariaLabel="Popular restaurants">
              {restaurants.map((r, idx) => (
                <motion.div
                  key={r._id || r.restaurantId || idx}
                  initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.4, delay: idx * 0.06 }}
                  whileHover={reduceMotion ? undefined : { y: -6 }}
                  className="w-64 shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-shadow hover:shadow-xl"
                >
                  <div className="h-36 w-full overflow-hidden bg-slate-100">
                    {r.profileImage ? (
                      <img src={r.profileImage} alt={r.restaurantName} className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center" style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}>
                        <UtensilsCrossed className="size-10 text-white/80" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <h3 className="truncate font-bold text-slate-900">{r.restaurantName}</h3>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
                      {toFiniteNumber(r.rating) > 0 && (
                        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: BRAND.red }}>
                          <Star className="size-3.5 fill-current" /> {Number(r.rating).toFixed(1)}
                          {r.totalRatings ? ` (${r.totalRatings})` : ""}
                        </span>
                      )}
                      {r.estimatedDeliveryTime && (
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="size-3.5" /> {r.estimatedDeliveryTime}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </ScrollCarousel>
          </div>
        </Section>
      )}

      {/* Onboarding cards */}
      <Section className="px-6 py-16 md:py-20" style={{ backgroundColor: BRAND.light }}>
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl" style={{ color: BRAND.dark }}>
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
                initial={reduceMotion ? false : { opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.5, ease: "easeOut", delay: idx * 0.1 }}
                whileHover={reduceMotion ? undefined : { y: -10, scale: 1.02 }}
                className="group relative"
              >
                <Card
                  className="relative h-full cursor-pointer overflow-hidden border-slate-200 p-0 shadow-sm transition-shadow duration-300 hover:shadow-2xl"
                  onClick={card.onClick}
                >
                  <div
                    className="relative flex h-44 items-center justify-center overflow-hidden"
                    style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                  >
                    {card.imageUrl ? (
                      <img
                        src={card.imageUrl}
                        alt={card.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <card.icon className="size-16 text-white drop-shadow-md transition-transform duration-300 group-hover:scale-110" />
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-bold text-slate-900">{card.title}</h3>
                    <p className="mt-2 text-sm text-slate-600">{card.description}</p>
                    <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold transition-all group-hover:gap-2.5" style={{ color: BRAND.red }}>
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

      {/* Testimonials */}
      {content.testimonials?.length > 0 && (
        <Section className="px-6 py-16 md:py-20">
          <div className="mx-auto max-w-6xl">
            <div className="mb-10 text-center">
              <span className="mb-2 inline-block text-xs font-bold uppercase tracking-wider" style={{ color: BRAND.red }}>
                — What Our Customers Say
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl" style={{ color: BRAND.dark }}>
                Loved by Millions
              </h2>
            </div>
            <ScrollCarousel ariaLabel="Customer testimonials">
              {content.testimonials.map((t, idx) => (
                <motion.div
                  key={idx}
                  initial={reduceMotion ? false : { opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.5, delay: idx * 0.1 }}
                  whileHover={reduceMotion ? undefined : { y: -6 }}
                  className="w-80 shrink-0 snap-start rounded-2xl border border-slate-100 bg-white p-6 shadow-sm transition-shadow hover:shadow-xl"
                >
                  <div className="flex items-center gap-3">
                    {t.avatarUrl ? (
                      <img src={t.avatarUrl} alt={t.name} className="size-11 rounded-full object-cover" />
                    ) : (
                      <div
                        className="flex size-11 items-center justify-center rounded-full text-sm font-bold text-white"
                        style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                      >
                        {t.name?.[0] || "?"}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-slate-900">{t.name}</p>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="size-3.5 fill-current" style={{ color: BRAND.orange }} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <Quote className="mt-4 size-5" style={{ color: BRAND.red, opacity: 0.4 }} />
                  <p className="mt-1 text-sm text-slate-600">{t.quote}</p>
                </motion.div>
              ))}
            </ScrollCarousel>
          </div>
        </Section>
      )}

      {/* Download App */}
      <Section id="download-app" className="px-6 py-6">
        <div
          className="relative mx-auto flex max-w-6xl flex-col items-center gap-10 overflow-hidden rounded-3xl px-8 py-14 text-white shadow-2xl md:flex-row md:px-14"
          style={{ background: `linear-gradient(120deg, ${BRAND.red}, ${BRAND.orange})` }}
        >
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(255,255,255,0.18),transparent_55%)]" />
          <div className="relative flex-1 text-center md:text-left">
            <h2 className="text-2xl font-extrabold tracking-tight md:text-4xl">Download {companyName} App Today!</h2>
            <p className="mx-auto mt-3 max-w-md text-white/90 md:mx-0">
              Get exclusive offers and enjoy faster delivery.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 md:justify-start">
              {content.playStoreUrl ? (
                <a href={content.playStoreUrl} target="_blank" rel="noreferrer">
                  <span className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-3 text-sm font-semibold shadow-lg">
                    <Smartphone className="size-5" />
                    <span className="text-left leading-tight">
                      <span className="block text-[10px] text-white/70">GET IT ON</span>
                      <span className="block">Google Play</span>
                    </span>
                  </span>
                </a>
              ) : null}
              {content.appStoreUrl ? (
                <a href={content.appStoreUrl} target="_blank" rel="noreferrer">
                  <span className="inline-flex items-center gap-2 rounded-xl bg-black px-5 py-3 text-sm font-semibold shadow-lg">
                    <Apple className="size-5" />
                    <span className="text-left leading-tight">
                      <span className="block text-[10px] text-white/70">Download on the</span>
                      <span className="block">App Store</span>
                    </span>
                  </span>
                </a>
              ) : null}
              {!content.playStoreUrl && !content.appStoreUrl && (
                <p className="text-sm text-white/80">App links coming soon.</p>
              )}
            </div>
          </div>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.6 }}
            className="relative flex-shrink-0"
          >
            <div className="relative h-64 w-36 rounded-[2rem] border-4 border-white/40 bg-white/10 shadow-2xl backdrop-blur-sm md:h-72 md:w-40">
              <div className="absolute left-1/2 top-3 h-1.5 w-7 -translate-x-1/2 rounded-full bg-white/50" />
              <div className="flex h-full flex-col items-center justify-center gap-2 px-4">
                <UtensilsCrossed className="size-9 text-white" />
                <p className="text-center text-xs font-bold text-white">{companyName}</p>
              </div>
            </div>
          </motion.div>
        </div>
      </Section>

      {/* FAQ */}
      {content.faqs?.length > 0 && (
        <Section className="mx-auto max-w-3xl px-6 py-16 md:py-20">
          <div className="mb-10 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl" style={{ color: BRAND.dark }}>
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

      {/* Footer bar (unchanged from prior design) */}
      <footer id="contact" className="bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-6 py-14 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <span className="flex items-center gap-2 text-lg font-bold text-white">
              <Sparkles className="size-5" style={{ color: BRAND.red }} /> {companyName}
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
                    className="flex size-9 items-center justify-center rounded-full bg-white/5 text-slate-300 transition-colors hover:text-white"
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = BRAND.red)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "")}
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

const toFiniteNumber = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}
