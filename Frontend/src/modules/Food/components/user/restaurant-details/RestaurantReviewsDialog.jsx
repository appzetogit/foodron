import { useEffect, useState } from "react";
import { Star, Loader2, MessageSquare } from "lucide-react";
import { restaurantAPI } from "@food/api";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@food/components/ui/dialog";

const PAGE_SIZE = 20;

const ratingColor = (r) => (r >= 4 ? "bg-green-700" : r >= 3 ? "bg-amber-500" : "bg-red-600");

const formatDate = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

export default function RestaurantReviewsDialog({ open, onOpenChange, restaurantId, restaurantName }) {
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !restaurantId) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    restaurantAPI
      .getPublicRestaurantReviews(restaurantId, { page, limit: PAGE_SIZE })
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data?.data || {};
        setData(payload);
        setReviews((prev) => (page === 1 ? payload.reviews || [] : [...prev, ...(payload.reviews || [])]));
      })
      .catch(() => !cancelled && setError("Could not load reviews. Please try again."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [open, restaurantId, page]);

  // Fresh list every time the dialog is reopened.
  useEffect(() => {
    if (!open) {
      setPage(1);
      setReviews([]);
      setData(null);
    }
  }, [open]);

  const summary = data?.restaurant || {};
  const total = data?.pagination?.total || 0;
  const breakdown = data?.breakdown || {};
  const hasMore = data?.pagination && page < data.pagination.totalPages;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 max-h-[85vh] flex flex-col overflow-hidden bg-white dark:bg-[#1a1a1a]">
        <div className="p-5 pb-4 border-b border-gray-100 dark:border-gray-800">
          <DialogTitle className="text-lg font-bold text-gray-900 dark:text-white pr-8">
            Ratings & Reviews
          </DialogTitle>
          <DialogDescription className="text-xs text-gray-500 mt-1 truncate">
            {restaurantName || summary.restaurantName}
          </DialogDescription>

          {data && (
            <div className="flex items-center gap-5 mt-4">
              <div className="flex flex-col items-center shrink-0">
                <div className={`flex items-center gap-1 text-white font-extrabold text-xl px-3 py-1.5 rounded-lg ${ratingColor(summary.rating || 0)}`}>
                  {summary.rating > 0 ? summary.rating : "New"}
                  <Star className="h-4 w-4 fill-white" />
                </div>
                <span className="text-[11px] text-gray-500 mt-1.5">{total} ratings</span>
              </div>
              <div className="flex-1 space-y-1">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = breakdown[star] || 0;
                  const pct = total ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-[11px] text-gray-600 dark:text-gray-400">
                      <span className="w-3 text-right">{star}</span>
                      <Star className="h-3 w-3 fill-gray-400 text-gray-400" />
                      <div className="flex-1 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                        <div className="h-full bg-green-600 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-6 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3">
          {error && <p className="text-sm text-red-600 text-center py-6">{error}</p>}

          {!error && !loading && data && reviews.length === 0 && (
            <div className="flex flex-col items-center py-10 text-gray-500">
              <MessageSquare className="h-8 w-8 mb-2 text-gray-300" />
              <p className="text-sm">No reviews yet</p>
            </div>
          )}

          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {reviews.map((r) => (
              <li key={r._id} className="py-3.5">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-sm font-bold text-gray-700 dark:text-gray-200 shrink-0">
                    {(r.userName || "?").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">{r.userName}</p>
                    <p className="text-[11px] text-gray-500">{formatDate(r.ratedAt)}</p>
                  </div>
                  <span className={`flex items-center gap-0.5 text-white text-xs font-bold px-2 py-0.5 rounded ${ratingColor(r.rating)}`}>
                    {r.rating}
                    <Star className="h-3 w-3 fill-white" />
                  </span>
                </div>
                {r.comment && (
                  <p className="mt-2 ml-12 text-[13px] text-gray-700 dark:text-gray-300 leading-snug whitespace-pre-line break-words">
                    {r.comment}
                  </p>
                )}
              </li>
            ))}
          </ul>

          {loading && (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
            </div>
          )}

          {!loading && hasMore && (
            <button
              type="button"
              onClick={() => setPage((p) => p + 1)}
              className="w-full my-3 py-2.5 text-sm font-semibold text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
            >
              Load more reviews
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
