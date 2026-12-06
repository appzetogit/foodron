import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { motion, useScroll, useMotionValueEvent, useReducedMotion, AnimatePresence } from "framer-motion"
import {
  UtensilsCrossed,
  Store,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Zap,
  CreditCard,
  MapPin,
  Star,
  Clock3,
  Menu,
  X,
  Play,
  Gift,
  Check,
  Phone,
  Mail,
  Facebook,
  Instagram,
  Twitter,
  Youtube,
} from "lucide-react"
import api, { restaurantAPI } from "@food/api"
import { getAppLogo, getCachedSettings, getCompanyName } from "@common/utils/businessSettings"

const BRAND = {
  red: "#E61B23",
  orange: "#FF5A1F",
  dark: "#181B24",
  navy: "#0F1420",
  blush: "#FCF7F6",
  cream: "#FFF9F5",
}

const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/api\/v1\/?$/, "")

export const resolveLandingAsset = (url) => {
  if (url && typeof url === "object") url = url.url
  if (!url || typeof url !== "string") return ""
  if (/^https?:\/\//i.test(url) || url.startsWith("data:") || url.startsWith("blob:")) return url
  if (url.startsWith("/uploads") && API_ORIGIN) return `${API_ORIGIN}${url}`
  return url
}

const FALLBACK = {
  heroBadgeText: "Fastest Food Delivery",
  heroHeadline: "Delicious Food Delivered Fast!",
  heroSubheadline: "Order from your favorite restaurants and get it delivered at your doorstep.",
  heroImageUrl: "/uploads/food/marketing-landing/hero-food.webp",
  heroCtaText: "Order Now",
  heroSecondaryCtaText: "Watch Video",
  heroVideoUrl: "",
  heroTagline: "Good Food, Good Mood!",
  featureHighlights: [
    { icon: "zap", title: "Super Fast Delivery", subtitle: "In Minutes" },
    { icon: "shield", title: "100% Safe & Secure", subtitle: "Your Data Our Priority" },
    { icon: "store", title: "Wide Restaurant Choice", subtitle: "From Local to Premium" },
    { icon: "card", title: "Easy & Flexible Payments", subtitle: "UPI, Cards & More" },
  ],
  whyChooseEyebrow: "Why Choose Fudron?",
  whyChooseHeadline: "A Better Food Delivery Experience",
  whyChooseDescription:
    "We bring your favorite food closer to you with fast delivery, great offers and a seamless experience.",
  whyChoosePoints: [
    "Real-time Order Tracking",
    "Exclusive Offers & Discounts",
    "Multi-Cuisine Options",
    "24x7 Customer Support",
  ],
  whyChooseCtaText: "Explore More",
  whyChooseImageUrl: "/uploads/food/marketing-landing/why-choose-rider.webp",
  howItWorksEyebrow: "How It Works?",
  howItWorksHeadline: "Order in 3 Easy Steps",
  howItWorksLeftDecorUrl: "/uploads/food/marketing-landing/decor-pizza.webp",
  howItWorksRightDecorUrl: "/uploads/food/marketing-landing/decor-biryani.webp",
  howItWorksSteps: [
    {
      title: "Choose Food",
      description: "Browse from top restaurants and select your favorite dishes.",
      imageUrl: "",
    },
    {
      title: "Place Order",
      description: "Add to cart and confirm your order.",
      imageUrl: "",
    },
    {
      title: "Get It Delivered",
      description: "Relax! Your food is on the way.",
      imageUrl: "",
    },
  ],
  popularRestaurantsEyebrow: "Popular Restaurants",
  popularRestaurantsHeadline: "Top Picks for You",
  popularRestaurantsCtaText: "View All Restaurants",
  testimonialsEyebrow: "What Our Customers Say",
  testimonialsHeadline: "Loved by Millions",
  testimonials: [
    {
      name: "Rohit Sharma",
      role: "Regular Customer",
      quote: "Super fast delivery and amazing taste! Fudron is the best!",
      avatarUrl: "",
      rating: 5,
    },
    {
      name: "Priya Singh",
      role: "Food Lover",
      quote: "Easy to order and great offers. Highly recommended!",
      avatarUrl: "",
      rating: 5,
    },
    {
      name: "Aman Verma",
      role: "Verified User",
      quote: "My go-to app for food delivery. ❤️",
      avatarUrl: "",
      rating: 5,
    },
  ],
  downloadAppHeadline: "Download Fudron App Today!",
  downloadAppDescription: "Get exclusive offers and enjoy faster delivery.",
  downloadAppImageUrl: "",
  appStoreUrl: "https://apps.apple.com",
  playStoreUrl: "https://play.google.com/store",
  contactPhone: "+91 98765 43210",
  contactEmail: "support@fudron.in",
  footerTagline: "Good Food, Good Mood!",
  statsHighlights: [{ label: "Happy Customers", value: "1M+" }],
}

const FEATURE_ICON_MAP = {
  zap: Zap,
  shield: ShieldCheck,
  store: Store,
  card: CreditCard,
}

/** Accurate 4-color Google Play "play button" glyph — official badges use this, not a flat triangle. */
const GooglePlayGlyph = ({ className }) => (
  <svg viewBox="0 0 512 512" className={className} aria-hidden="true">
    <path fill="#00D2FF" d="M31 23c-5 5-8 12-8 21v424c0 9 3 16 8 21l3 2 237-237v-6L34 21z" />
    <path fill="#00F076" d="M349 338l-79-79v-6l79-79 2 1 94 53c27 15 27 40 0 55l-94 53z" />
    <path fill="#FF3A44" d="M351 337 270 256 31 489c9 9 24 11 40 2l280-154" />
    <path fill="#FFCF00" d="M351 175 71 19C55 10 40 12 31 21l239 235z" />
  </svg>
)

/** Apple logo glyph for the App Store badge. */
const AppleGlyph = ({ className }) => (
  <svg viewBox="0 0 384 512" className={className} fill="currentColor" aria-hidden="true">
    <path d="M318 268c0-56 46-83 48-84-26-38-67-43-81-44-35-3-67 20-85 20s-46-20-76-19c-39 1-75 23-95 58-41 70-10 174 29 231 19 28 42 59 72 58 29-1 40-19 75-19s45 19 76 18c31-1 51-28 70-57 22-32 31-63 32-65-1 0-60-23-61-91zM260 72c16-19 27-46 24-72-23 1-51 15-67 34-15 17-28 44-25 70 25 2 51-13 68-32z" />
  </svg>
)

const mergeLandingContent = (fallback, data) => {
  if (!data) return fallback
  const merged = { ...fallback, ...data }
  for (const key of Object.keys(fallback)) {
    if (Array.isArray(fallback[key])) {
      merged[key] = Array.isArray(data[key]) && data[key].length > 0 ? data[key] : fallback[key]
    } else if (data[key] === undefined || data[key] === null || data[key] === "") {
      merged[key] = fallback[key]
    }
  }
  return merged
}

const FudronLogo = ({ companyName = "Fudron", dark = false, size = "md" }) => {
  const logoUrl = getAppLogo("user")
  return (
    <div className="flex items-center gap-2.5 select-none">
      {logoUrl ? (
        <img
          src={resolveLandingAsset(logoUrl)}
          alt={companyName}
          className={`object-contain ${size === "sm" ? "h-8 w-8" : "h-10 w-10"}`}
        />
      ) : (
        <div
          className={`relative flex items-center justify-center rounded-xl text-white shadow-md ${
            size === "sm" ? "size-8" : "size-10"
          }`}
          style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
        >
          <span className={`font-black italic leading-none ${size === "sm" ? "text-lg" : "text-xl"}`}>F</span>
        </div>
      )}
      <div className="leading-none">
        <span
          className={`block font-black tracking-tight ${size === "sm" ? "text-lg" : "text-2xl"} ${
            dark ? "text-white" : "text-[#181B24]"
          }`}
        >
          {companyName}
        </span>
        <span className={`block text-[10px] font-bold tracking-wide ${dark ? "text-rose-400" : "text-[#E61B23]"}`}>
          Food. Delivered. Fast.
        </span>
      </div>
    </div>
  )
}

const Section = ({ children, className = "", id, style }) => {
  const reduceMotion = useReducedMotion()
  return (
    <motion.section
      id={id}
      style={style}
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.section>
  )
}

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
        className="flex snap-x gap-5 overflow-x-auto scroll-smooth py-2 scrollbar-hide"
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => scrollByAmount(-1)}
        aria-label="Scroll left"
        className="absolute left-0 top-1/2 hidden size-9 -translate-x-4 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-md transition-transform hover:scale-110 hover:text-[#E61B23] md:flex"
      >
        <ArrowLeft className="size-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollByAmount(1)}
        aria-label="Scroll right"
        className="absolute right-0 top-1/2 hidden size-9 translate-x-4 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-md transition-transform hover:scale-110 hover:text-[#E61B23] md:flex"
      >
        <ArrowRight className="size-4" />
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
  const [activeNav, setActiveNav] = useState("top")
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const { scrollY } = useScroll()
  const settings = getCachedSettings() || {}
  const companyName = getCompanyName() || "Fudron"

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(latest > 20)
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
    setActiveNav(id)
    setMobileNavOpen(false)
    if (id === "top") {
      window.scrollTo({ top: 0, behavior: "smooth" })
      return
    }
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

  const socialLinks = [
    { icon: Facebook, url: settings?.socialLinks?.facebook || "https://facebook.com", label: "Facebook", bg: "#1877F2" },
    { icon: Instagram, url: settings?.socialLinks?.instagram || "https://instagram.com", label: "Instagram", bg: "linear-gradient(135deg, #F58529, #DD2A7B, #8134AF, #515BD4)" },
    { icon: Youtube, url: settings?.socialLinks?.youtube || "https://youtube.com", label: "YouTube", bg: "#FF0000" },
    { icon: Twitter, url: settings?.socialLinks?.twitter || "https://twitter.com", label: "Twitter", bg: "#000000" },
  ]

  const headlineParts = (() => {
    const words = String(content.heroHeadline || "Delicious Food Delivered Fast!").trim().split(/\s+/)
    if (words.length <= 2) return { top: words[0] || "", bottom: words.slice(1).join(" ") }
    const splitAt = Math.ceil(words.length / 2)
    return {
      top: words.slice(0, splitAt).join(" "),
      bottom: words.slice(splitAt).join(" "),
    }
  })()

  const fallbackRestaurants = [
    {
      _id: "sample-1",
      restaurantName: "McDonald's",
      rating: 4.5,
      totalRatings: "12k+",
      estimatedDeliveryTime: "30-40 min",
      profileImage: "/uploads/food/marketing-landing/hero-food.webp",
      badgeColor: "#DA291C",
      shortCode: "M",
    },
    {
      _id: "sample-2",
      restaurantName: "Domino's",
      rating: 4.4,
      totalRatings: "10k+",
      estimatedDeliveryTime: "30-35 min",
      profileImage: "/uploads/food/marketing-landing/decor-pizza.webp",
      badgeColor: "#006491",
      shortCode: "D",
    },
    {
      _id: "sample-3",
      restaurantName: "Pizza Hut",
      rating: 4.6,
      totalRatings: "15k+",
      estimatedDeliveryTime: "25-40 min",
      profileImage: "/uploads/food/marketing-landing/decor-biryani.webp",
      badgeColor: "#EE3A43",
      shortCode: "P",
    },
    {
      _id: "sample-4",
      restaurantName: "KFC",
      rating: 4.5,
      totalRatings: "8k+",
      estimatedDeliveryTime: "30-40 min",
      profileImage: "/uploads/food/marketing-landing/food-chicken.webp",
      badgeColor: "#A3080C",
      shortCode: "KFC",
    },
  ]

  const displayRestaurants = restaurants.length > 0 ? restaurants : fallbackRestaurants

  return (
    <div id="top" className="min-h-screen overflow-x-hidden bg-white text-slate-900 antialiased">
      {/* Top Navbar */}
      <nav
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled ? "bg-white/95 shadow-sm backdrop-blur-md" : "bg-white/85 backdrop-blur-sm"
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 md:px-8">
          <button type="button" onClick={() => scrollToSection("top")} className="text-left">
            <FudronLogo companyName={companyName} />
          </button>

          <div className="hidden items-center gap-7 lg:flex">
            {navLinks.map((link) => {
              const isActive = activeNav === link.id
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => scrollToSection(link.id)}
                  className={`relative py-1 text-sm font-semibold transition-colors ${
                    isActive ? "text-[#E61B23]" : "text-slate-700 hover:text-[#E61B23]"
                  }`}
                >
                  {link.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#E61B23]" />
                  )}
                </button>
              )
            })}
          </div>

          <div className="hidden lg:block">
            <motion.button
              whileHover={reduceMotion ? undefined : { scale: 1.04 }}
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              onClick={() => navigate("/food/user")}
              className="inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(230,27,35,0.35)] ring-4 ring-rose-100"
              style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
            >
              {content.heroCtaText} <ArrowRight className="size-4" />
            </motion.button>
          </div>

          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-700 lg:hidden"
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
              className="overflow-hidden border-t border-slate-100 bg-white shadow-md lg:hidden"
            >
              <div className="flex flex-col gap-1 px-6 py-4">
                {navLinks.map((link) => (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => scrollToSection(link.id)}
                    className="rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-rose-50 hover:text-[#E61B23]"
                  >
                    {link.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => navigate("/food/user")}
                  className="mt-2 inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white shadow-md"
                  style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                >
                  {content.heroCtaText} <ArrowRight className="size-4" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Hero Section */}
      <header className="relative overflow-hidden bg-[radial-gradient(ellipse_120%_80%_at_50%_-10%,#FFEFE8_0%,#FFF9F5_45%,#FFFFFF_100%)] pt-28 pb-24 md:pt-36 md:pb-32">
        {/* Soft ambient glow blobs */}
        <div className="pointer-events-none absolute -right-24 -top-24 size-[32rem] rounded-full bg-gradient-to-br from-[#FF6B22]/20 to-[#E11622]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-[#FFD9A8]/40 blur-3xl" />

        <div className="relative mx-auto flex max-w-7xl flex-col items-center gap-14 px-5 md:px-8 lg:flex-row lg:gap-10">
          {/* Left Hero Column */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="flex-1 text-center lg:max-w-[52%] lg:text-left"
          >
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-200/80 bg-white px-4 py-1.5 text-xs font-bold text-[#7A3510] shadow-sm">
              <Zap className="size-3.5 fill-amber-500 text-amber-500" />
              {content.heroBadgeText}
            </span>

            <h1 className="text-[2.6rem] font-black leading-[1.05] tracking-tight text-[#181B24] sm:text-5xl lg:text-[3.85rem]">
              {headlineParts.top}
              {headlineParts.bottom && (
                <span className="relative mt-1 block text-[#E61B23]">
                  {headlineParts.bottom}
                  <svg
                    viewBox="0 0 320 18"
                    className="mx-auto mt-2 h-3.5 w-56 lg:mx-0 lg:w-72"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M4 12C82 3 210 2 316 10"
                      stroke="#E61B23"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              )}
            </h1>

            <p className="mx-auto mt-5 max-w-lg text-base font-medium leading-relaxed text-slate-600 lg:mx-0 lg:text-lg">
              {content.heroSubheadline}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
              <motion.button
                whileHover={reduceMotion ? undefined : { scale: 1.04 }}
                whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                onClick={() => navigate("/food/user")}
                className="inline-flex items-center gap-2.5 rounded-full px-8 py-4 text-sm font-bold text-white shadow-[0_14px_32px_rgba(230,27,35,0.4)]"
                style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
              >
                <UtensilsCrossed className="size-4" />
                {content.heroCtaText}
                <ArrowRight className="size-4" />
              </motion.button>

              <motion.button
                whileHover={reduceMotion ? undefined : { scale: 1.04 }}
                whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                onClick={() => {
                  if (content.heroVideoUrl) {
                    window.open(content.heroVideoUrl, "_blank", "noopener,noreferrer")
                  } else {
                    scrollToSection("how-it-works")
                  }
                }}
                className="inline-flex items-center gap-2.5 rounded-full border border-slate-200 bg-white px-6 py-4 text-sm font-bold text-slate-800 shadow-sm transition-colors hover:border-rose-200 hover:bg-rose-50/40"
              >
                <span className="flex size-5 items-center justify-center rounded-full bg-[#E61B23] text-white">
                  <Play className="ml-0.5 size-2.5 fill-current" />
                </span>
                {content.heroSecondaryCtaText}
              </motion.button>
            </div>

            {/* Trusted by avatars */}
            <div className="mt-9 flex items-center justify-center gap-3.5 lg:justify-start">
              <div className="flex -space-x-2.5">
                {content.testimonials.slice(0, 3).map((t, i) =>
                  t.avatarUrl ? (
                    <img
                      key={i}
                      src={resolveLandingAsset(t.avatarUrl)}
                      alt={t.name}
                      className="size-10 rounded-full border-2 border-white object-cover shadow-sm"
                    />
                  ) : (
                    <div
                      key={i}
                      className="flex size-10 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white shadow-sm"
                      style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                    >
                      {t.name?.[0] || "F"}
                    </div>
                  )
                )}
              </div>
              <div className="text-left leading-tight">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="size-3 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="mt-0.5 text-sm font-extrabold text-[#181B24]">
                  {content.statsHighlights?.[0]?.value || "1M+"}{" "}
                  <span className="font-semibold text-slate-500">
                    {content.statsHighlights?.[0]?.label || "Happy Customers"}
                  </span>
                </p>
              </div>
            </div>
          </motion.div>

          {/* Right Hero Food Composition */}
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="relative flex flex-1 items-center justify-center lg:justify-end"
          >
            <div className="absolute -z-10 size-[26rem] rounded-full bg-gradient-to-br from-[#FFD9A8] via-[#FFB199]/70 to-transparent blur-2xl sm:size-[30rem]" />

            <div className="relative w-full max-w-[440px]">
              <div className="overflow-hidden rounded-[2rem] shadow-[0_30px_70px_rgba(230,27,35,0.22)] ring-8 ring-white">
                <img
                  src={resolveLandingAsset(content.heroImageUrl)}
                  alt={companyName}
                  className="h-[320px] w-full object-cover sm:h-[380px]"
                />
              </div>

              {/* Delivery time pill */}
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -left-5 top-7 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 shadow-[0_14px_32px_rgba(15,23,42,0.14)] sm:-left-8"
              >
                <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Clock3 className="size-4.5" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-extrabold text-[#181B24]">20-30 min</p>
                  <p className="text-[11px] font-semibold text-slate-500">Avg. delivery</p>
                </div>
              </motion.div>

              {/* Rating pill */}
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, 7, 0] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
                className="absolute -right-4 bottom-8 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 shadow-[0_14px_32px_rgba(15,23,42,0.14)] sm:-right-7"
              >
                <span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                  <Star className="size-4.5 fill-amber-400" />
                </span>
                <div className="leading-tight">
                  <p className="text-sm font-extrabold text-[#181B24]">4.8 Rating</p>
                  <p className="text-[11px] font-semibold text-slate-500">10k+ reviews</p>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </header>

      {/* Overlapping 4-Feature Strip */}
      <Section id="features" className="relative z-20 -mt-14 px-5 md:-mt-16 md:px-8">
        <div className="mx-auto max-w-6xl rounded-[1.75rem] border border-slate-100 bg-white p-2 shadow-[0_20px_54px_rgba(15,23,42,0.1)]">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {content.featureHighlights.slice(0, 4).map((item, idx) => {
              const Icon = FEATURE_ICON_MAP[item.icon] || Zap
              return (
                <div
                  key={idx}
                  className="flex items-center gap-3.5 rounded-2xl px-5 py-4 transition-colors hover:bg-rose-50/60"
                >
                  <div
                    className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                    style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                  >
                    <Icon className="size-6" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#181B24]">{item.title}</p>
                    <p className="text-xs font-medium text-slate-500">{item.subtitle}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </Section>

      {/* Why Choose Fudron? Section */}
      <Section id="why-choose" className="relative overflow-hidden py-20 md:py-28">
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-14 px-5 md:px-8 lg:grid-cols-12">
          {/* Left copy */}
          <div className="lg:col-span-5">
            <div className="mb-3 flex items-center gap-2.5 text-sm font-bold text-[#E61B23]">
              <span className="h-0.5 w-6 bg-[#E61B23]" />
              <span>{content.whyChooseEyebrow}</span>
            </div>

            <h2 className="text-3xl font-black leading-tight tracking-tight text-[#181B24] sm:text-4xl">
              {content.whyChooseHeadline}
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
              {content.whyChooseDescription}
            </p>

            <div className="mt-7 space-y-3.5">
              {content.whyChoosePoints.map((point, idx) => (
                <div key={idx} className="flex items-center gap-3 rounded-xl bg-rose-50/60 px-4 py-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#E61B23] text-white shadow-xs">
                    <Check className="size-3.5 stroke-[3]" />
                  </span>
                  <span className="text-sm font-semibold text-slate-800">{point}</span>
                </div>
              ))}
            </div>

            <motion.button
              whileHover={reduceMotion ? undefined : { scale: 1.04 }}
              whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              onClick={() => navigate("/food/user")}
              className="mt-8 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-bold text-white shadow-[0_12px_28px_rgba(230,27,35,0.35)]"
              style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
            >
              {content.whyChooseCtaText} <ArrowRight className="size-4" />
            </motion.button>
          </div>

          {/* Right: Delivery Rider Portrait with floating stat cards */}
          <div className="relative flex items-center justify-center lg:col-span-7">
            <div className="absolute size-80 rounded-full bg-gradient-to-br from-rose-100 to-orange-50 sm:size-[26rem]" />

            <div className="relative overflow-hidden rounded-[2rem] shadow-[0_28px_60px_rgba(15,23,42,0.18)]">
              <img
                src={resolveLandingAsset(content.whyChooseImageUrl)}
                alt="Fudron delivery partner"
                className="h-[320px] w-[260px] object-cover sm:h-[400px] sm:w-[320px]"
              />
            </div>

            {/* Floating Card: Track Your Order Live */}
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, -7, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -left-2 top-6 z-20 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 shadow-[0_14px_32px_rgba(15,23,42,0.14)] sm:left-0"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-rose-50 text-[#E61B23]">
                <MapPin className="size-4.5" />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-extrabold text-[#181B24]">Track Order</p>
                <p className="text-[11px] font-semibold text-slate-500">Live, in real time</p>
              </div>
            </motion.div>

            {/* Floating Card: Exclusive Offers */}
            <motion.div
              animate={reduceMotion ? undefined : { y: [0, 8, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
              className="absolute -right-2 bottom-8 z-20 flex items-center gap-2.5 rounded-2xl bg-white px-4 py-3 shadow-[0_14px_32px_rgba(15,23,42,0.14)] sm:right-0"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                <Gift className="size-4.5" />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-extrabold text-[#181B24]">Flat 50% Off</p>
                <p className="text-[11px] font-semibold text-slate-500">On first order</p>
              </div>
            </motion.div>
          </div>
        </div>
      </Section>

      {/* How It Works? Section */}
      <Section id="how-it-works" className="relative overflow-hidden py-16 md:py-20" style={{ backgroundColor: BRAND.blush }}>
        {/* Left & Right Food Edge Decorations */}
        {content.howItWorksLeftDecorUrl && (
          <img
            src={resolveLandingAsset(content.howItWorksLeftDecorUrl)}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-1/2 hidden size-56 -translate-y-1/2 rounded-full object-cover mix-blend-multiply lg:block xl:-left-16 xl:size-64"
          />
        )}
        {content.howItWorksRightDecorUrl && (
          <img
            src={resolveLandingAsset(content.howItWorksRightDecorUrl)}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 top-1/2 hidden size-56 -translate-y-1/2 rounded-full object-cover mix-blend-multiply lg:block xl:-right-16 xl:size-64"
          />
        )}

        <div className="relative mx-auto max-w-6xl px-5 md:px-8">
          <div className="mb-14 text-center">
            <div className="mb-2 inline-flex items-center gap-3 text-sm font-bold text-[#E61B23]">
              <span className="h-0.5 w-7 bg-[#E61B23]" />
              <span>{content.howItWorksEyebrow}</span>
              <span className="h-0.5 w-7 bg-[#E61B23]" />
            </div>
            <h2 className="text-3xl font-black tracking-tight text-[#181B24] sm:text-4xl">
              {content.howItWorksHeadline}
            </h2>
          </div>

          <div className="relative grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="absolute top-8 right-[16.5%] left-[16.5%] hidden border-t-2 border-dashed border-rose-200 md:block" />
            {content.howItWorksSteps.slice(0, 3).map((step, idx) => (
              <div key={idx} className="relative flex flex-col items-center rounded-3xl bg-white p-7 text-center shadow-[0_10px_34px_rgba(15,23,42,0.06)]">
                <div className="relative mb-5">
                  {step.imageUrl ? (
                    <img
                      src={resolveLandingAsset(step.imageUrl)}
                      alt={step.title}
                      className="size-16 object-contain"
                    />
                  ) : (
                    <div
                      className="flex size-16 items-center justify-center rounded-2xl text-white shadow-md"
                      style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                    >
                      <UtensilsCrossed className="size-7" />
                    </div>
                  )}
                  <span className="absolute -right-2 -top-2 flex size-7 items-center justify-center rounded-full border-2 border-white bg-[#181B24] text-xs font-extrabold text-white">
                    {idx + 1}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-[#181B24]">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* Popular Restaurants / Top Picks for You */}
      <Section id="restaurants" className="bg-white py-20 md:py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2.5 text-sm font-bold text-[#E61B23]">
                <span className="h-0.5 w-6 bg-[#E61B23]" />
                <span>{content.popularRestaurantsEyebrow}</span>
              </div>
              <h2 className="text-3xl font-black tracking-tight text-[#181B24] sm:text-4xl">
                {content.popularRestaurantsHeadline}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => navigate("/food/user")}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-xs font-bold text-[#181B24] shadow-xs transition-colors hover:border-[#E61B23] hover:text-[#E61B23]"
            >
              {content.popularRestaurantsCtaText} <ArrowRight className="size-3.5" />
            </button>
          </div>

          <ScrollCarousel ariaLabel="Popular restaurants">
            {displayRestaurants.map((r, idx) => (
              <motion.div
                key={r._id || r.restaurantId || idx}
                whileHover={reduceMotion ? undefined : { y: -6 }}
                onClick={() => navigate("/food/user")}
                className="w-[250px] shrink-0 cursor-pointer snap-start overflow-hidden rounded-[1.5rem] border border-slate-100 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.06)] transition-shadow hover:shadow-[0_18px_40px_rgba(15,23,42,0.12)]"
              >
                <div className="relative h-36 w-full overflow-hidden bg-slate-50">
                  {r.profileImage ? (
                    <img
                      src={resolveLandingAsset(r.profileImage)}
                      alt={r.restaurantName}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-white"
                      style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                    >
                      <UtensilsCrossed className="size-8" />
                    </div>
                  )}
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-slate-800 shadow-sm">
                    <Star className="size-3 fill-amber-400 text-amber-400" />
                    {toFiniteNumber(r.rating) > 0 ? Number(r.rating).toFixed(1) : "4.5"}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="truncate text-sm font-extrabold text-[#181B24]">{r.restaurantName}</h3>
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-400">
                      {r.totalRatings ? `${r.totalRatings} ratings` : "New"}
                    </span>
                    <div className="flex items-center gap-1 font-bold text-slate-600">
                      <Clock3 className="size-3.5 text-[#E61B23]" />
                      <span>{r.estimatedDeliveryTime || "30-40 min"}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </ScrollCarousel>
        </div>
      </Section>

      {/* Testimonials / Loved by Millions */}
      {content.testimonials?.length > 0 && (
        <Section className="py-20 md:py-24" style={{ backgroundColor: BRAND.blush }}>
          <div className="mx-auto max-w-7xl px-5 md:px-8">
            <div className="mb-10">
              <div className="mb-2 flex items-center gap-2.5 text-sm font-bold text-[#E61B23]">
                <span className="h-0.5 w-6 bg-[#E61B23]" />
                <span>{content.testimonialsEyebrow}</span>
              </div>
              <h2 className="text-3xl font-black tracking-tight text-[#181B24] sm:text-4xl">
                {content.testimonialsHeadline}
              </h2>
            </div>

            <ScrollCarousel ariaLabel="Customer testimonials">
              {content.testimonials.map((t, idx) => (
                <div
                  key={idx}
                  className="relative w-[320px] shrink-0 snap-start rounded-[1.5rem] bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.06)]"
                >
                  <span className="absolute right-5 top-5 font-serif text-5xl font-black leading-none text-rose-100">
                    “
                  </span>
                  <div className="relative flex items-center gap-3.5">
                    {t.avatarUrl ? (
                      <img
                        src={resolveLandingAsset(t.avatarUrl)}
                        alt={t.name}
                        className="size-12 rounded-full object-cover ring-2 ring-rose-50"
                      />
                    ) : (
                      <div
                        className="flex size-12 items-center justify-center rounded-full text-sm font-bold text-white"
                        style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                      >
                        {t.name?.[0] || "F"}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-extrabold text-[#181B24]">{t.name}</p>
                      <div className="mt-0.5 flex items-center gap-0.5">
                        {Array.from({ length: t.rating || 5 }).map((_, i) => (
                          <Star key={i} className="size-3.5 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="relative mt-4 text-sm leading-relaxed text-slate-600">{t.quote}</p>
                </div>
              ))}
            </ScrollCarousel>
          </div>
        </Section>
      )}

      {/* Download Fudron App Today! Banner */}
      <Section id="download-app" className="bg-white py-14 md:py-20">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div
            className="relative isolate flex flex-col items-center gap-10 overflow-hidden rounded-[2.25rem] px-8 py-12 text-white shadow-[0_28px_64px_rgba(230,27,35,0.32)] md:flex-row md:justify-between md:px-16 md:py-14"
            style={{ background: `linear-gradient(120deg, ${BRAND.dark} 0%, ${BRAND.red} 55%, ${BRAND.orange} 100%)` }}
          >
            <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-white/10 blur-sm" />
            <div className="pointer-events-none absolute -bottom-24 left-1/4 size-80 rounded-full bg-black/10 blur-sm" />
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage: "radial-gradient(circle, #fff 1px, transparent 1px)",
                backgroundSize: "18px 18px",
              }}
            />

            <div className="relative z-10 text-center md:max-w-sm md:text-left">
              <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-bold backdrop-blur-sm">
                <Gift className="size-3.5" /> Flat 50% off on your first order
              </span>
              <h2 className="text-2xl font-black leading-tight tracking-tight sm:text-4xl">
                {content.downloadAppHeadline}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/85 sm:text-base">
                {content.downloadAppDescription}
              </p>

              <div className="relative z-10 mt-7 flex flex-wrap items-center justify-center gap-3 md:justify-start">
                {content.playStoreUrl && (
                  <a
                    href={content.playStoreUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-white shadow-lg transition-transform hover:scale-105"
                  >
                    <GooglePlayGlyph className="size-6 shrink-0" />
                    <div className="text-left leading-tight">
                      <span className="block text-[9px] uppercase tracking-wider text-white/70">GET IT ON</span>
                      <span className="block text-sm font-bold">Google Play</span>
                    </div>
                  </a>
                )}
                {content.appStoreUrl && (
                  <a
                    href={content.appStoreUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-3 rounded-xl border border-white/15 bg-black px-4 py-2.5 text-white shadow-lg transition-transform hover:scale-105"
                  >
                    <AppleGlyph className="size-6 shrink-0" />
                    <div className="text-left leading-tight">
                      <span className="block text-[9px] text-white/70">Download on the</span>
                      <span className="block text-sm font-bold">App Store</span>
                    </div>
                  </a>
                )}
              </div>
            </div>

            {/* App Preview — admin-set image, or a designed fallback card */}
            <div className="relative z-10 hidden shrink-0 lg:block">
              {content.downloadAppImageUrl ? (
                <div className="w-56 overflow-hidden rounded-[1.75rem] border-4 border-white/20 shadow-2xl">
                  <img
                    src={resolveLandingAsset(content.downloadAppImageUrl)}
                    alt="Fudron app preview"
                    className="h-72 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-44 -rotate-6 rounded-[1.75rem] border-[6px] border-[#1B1E28] bg-white p-3 shadow-2xl">
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
                  <FudronLogo companyName={companyName} size="sm" />
                  <div
                    className="mt-3 rounded-xl p-3 text-left text-white shadow-md"
                    style={{ background: `linear-gradient(135deg, ${BRAND.red}, ${BRAND.orange})` }}
                  >
                    <p className="text-xs font-black leading-tight">Flat 50% OFF</p>
                    <p className="text-[9px] text-white/90">First order only</p>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-rose-100 text-[#E61B23]">
                      <UtensilsCrossed className="size-3.5" />
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-16 rounded-full bg-slate-200" />
                      <div className="h-1.5 w-10 rounded-full bg-slate-200" />
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 rounded-lg bg-slate-50 p-2">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-amber-100 text-amber-600">
                      <Star className="size-3.5 fill-amber-500" />
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-14 rounded-full bg-slate-200" />
                      <div className="h-1.5 w-12 rounded-full bg-slate-200" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Section>

      {/* Dark Navy Footer */}
      <footer id="contact" style={{ backgroundColor: BRAND.navy }} className="text-slate-300">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 py-14 sm:grid-cols-2 md:px-8 lg:grid-cols-12">
          <div className="lg:col-span-3">
            <FudronLogo companyName={companyName} dark />
            <p className="mt-5 text-xs font-semibold text-white">Follow Us:</p>
            <div className="mt-3 flex items-center gap-2.5">
              {socialLinks.map((social, idx) => (
                <a
                  key={idx}
                  href={social.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={social.label}
                  style={{ background: social.bg }}
                  className="flex size-8 items-center justify-center rounded-full text-white shadow-sm transition-transform hover:scale-110"
                >
                  <social.icon className="size-4" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <p className="mb-3.5 text-sm font-bold text-white">Quick Links</p>
            <div className="flex flex-col gap-2 text-xs text-slate-300">
              <button type="button" onClick={() => scrollToSection("top")} className="text-left hover:text-white">
                Home
              </button>
              <button type="button" onClick={() => scrollToSection("why-choose")} className="text-left hover:text-white">
                About
              </button>
              <button type="button" onClick={() => scrollToSection("restaurants")} className="text-left hover:text-white">
                Restaurants
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
            <p className="mb-3.5 text-sm font-bold text-white">Support</p>
            <div className="flex flex-col gap-2 text-xs text-slate-300">
              <button type="button" onClick={() => scrollToSection("contact")} className="text-left hover:text-white">
                Help Center
              </button>
              <button type="button" onClick={() => navigate("/profile/terms")} className="text-left hover:text-white">
                Terms & Conditions
              </button>
              <button type="button" onClick={() => navigate("/profile/privacy")} className="text-left hover:text-white">
                Privacy Policy
              </button>
            </div>
          </div>

          <div className="lg:col-span-3">
            <p className="mb-3.5 text-sm font-bold text-white">Contact Us</p>
            <div className="flex flex-col gap-2.5 text-xs text-slate-300">
              <a href={`tel:${content.contactPhone}`} className="inline-flex items-center gap-2 hover:text-white">
                <Phone className="size-3.5 text-slate-400" /> {content.contactPhone}
              </a>
              <a href={`mailto:${content.contactEmail}`} className="inline-flex items-center gap-2 hover:text-white">
                <Mail className="size-3.5 text-slate-400" /> {content.contactEmail}
              </a>
            </div>
          </div>

          <div className="flex items-center lg:col-span-2 lg:justify-end">
            <p className="font-serif text-xl font-bold italic leading-tight text-white/90">
              {content.footerTagline?.split(",")[0] || "Good Food"},
              <br />
              {content.footerTagline?.split(",")[1]?.trim() || "Good Mood!"}
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 bg-black/20">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-5 py-4 text-xs text-slate-400 sm:flex-row md:px-8">
            <p>
              © {new Date().getFullYear()}{" "}
              <span className="font-semibold text-slate-200">{companyName}</span>. All Rights Reserved.
            </p>
            <p className="flex items-center gap-1.5">
              Made with <span className="text-rose-500">❤️</span> in India <span>🇮🇳</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}

const toFiniteNumber = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}
