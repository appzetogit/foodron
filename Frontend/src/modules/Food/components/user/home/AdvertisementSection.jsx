import React, { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import OptimizedImage from "@food/components/OptimizedImage";
import { trackAdvertisementEvent } from "@food/api";

const seenKey = (id) => `ad_impression_${id}`;

function AdCard({ ad, BACKEND_ORIGIN, onOpen }) {
  const ref = useRef(null);

  // Count one impression per ad per browser session, when at least half the card is visible.
  useEffect(() => {
    const el = ref.current;
    if (!el || !ad?._id) return undefined;
    try {
      if (sessionStorage.getItem(seenKey(ad._id))) return undefined;
    } catch {
      /* storage unavailable: still count once per mount */
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        try {
          sessionStorage.setItem(seenKey(ad._id), "1");
        } catch {
          /* ignore */
        }
        trackAdvertisementEvent(ad._id, "impression");
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ad?._id]);

  return (
    <div
      ref={ref}
      role="link"
      tabIndex={0}
      aria-label={`Open ${ad.restaurantName || ad.title || "restaurant"}`}
      onClick={() => onOpen(ad)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen(ad);
        }
      }}
      className="mb-6 last:mb-0 relative overflow-hidden rounded-2xl shadow-sm border border-gray-100 cursor-pointer"
    >
      <div className="absolute top-3 right-3 z-10 bg-black/60 text-white text-[10px] uppercase font-bold px-2 py-1 rounded backdrop-blur-md">
        Ad
      </div>

      {ad.imageUrl ? (
        <div className="relative aspect-[21/9] w-full bg-gray-100">
          <OptimizedImage
            src={ad.imageUrl}
            backendOrigin={BACKEND_ORIGIN}
            alt={ad.title || "Advertisement"}
            className="w-full h-full object-cover"
          />
        </div>
      ) : null}

      {(ad.title || ad.restaurantName) && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 pt-12">
          <h3 className="text-white font-bold text-lg leading-tight">{ad.title}</h3>
          <p className="text-white/80 text-sm font-medium">{ad.restaurantName}</p>
        </div>
      )}
    </div>
  );
}

export default function AdvertisementSection({ advertisements, BACKEND_ORIGIN }) {
  const navigate = useNavigate();

  if (!advertisements || advertisements.length === 0) {
    return null;
  }

  const openRestaurant = (ad) => {
    if (!ad?.restaurantId) return;
    trackAdvertisementEvent(ad._id, "click");
    navigate(`/user/restaurants/${ad.restaurantId}`);
  };

  return (
    <div className="mx-4 mt-6 mb-2">
      {advertisements.map((ad, index) => (
        <AdCard key={ad._id || index} ad={ad} BACKEND_ORIGIN={BACKEND_ORIGIN} onOpen={openRestaurant} />
      ))}
    </div>
  );
}
