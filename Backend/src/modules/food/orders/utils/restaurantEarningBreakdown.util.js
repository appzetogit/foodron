const num = (v) => Number(v) || 0;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Restaurant-side earning breakdown for one order, taken from the FoodTransaction ledger
 * (the same snapshot payouts are computed from), so every screen shows the same numbers:
 *
 *   restaurantShare = gross (items + packaging)
 *                     − restaurant-funded delivery fee
 *                     − commission
 *                     − restaurant-borne discounts (menu + coupon)
 *                     + realized quick share
 *                     ± adjustments (partial refund scaling / rounding)
 *
 * The admin-borne discount is shown separately: it is funded from admin earning and is
 * NOT deducted from the restaurant.
 */
export function buildRestaurantEarningBreakdown(tx) {
    if (!tx) return null;
    const a = tx.amounts || {};
    const p = tx.pricing || {};

    const gross = r2(num(p.subtotal) + num(p.packagingFee));
    const commission = r2(num(a.restaurantCommission ?? p.restaurantCommission));
    const restaurantDeliveryFee = r2(num(p.restaurantDeliveryFee));
    const menuDiscountRestaurantShare = r2(num(a.menuRestaurantDiscountShare));
    const menuDiscountAdminShare = r2(num(a.menuAdminDiscountShare));
    const couponDiscountRestaurantShare = Math.max(
        0,
        r2(num(a.restaurantDiscountShare) - menuDiscountRestaurantShare)
    );
    const couponDiscountAdminShare = Math.max(
        0,
        r2(num(a.adminDiscountShare) - menuDiscountAdminShare)
    );
    const quickShare = a.quickRestaurantShareRealized ? r2(num(a.quickRestaurantShare)) : 0;
    const gstOnPayout = r2(num(a.restaurantGstOnPayout));
    const gstRate = num(a.restaurantGstRate);
    const netEarning = r2(num(a.restaurantShare));

    // Orders created pre-feature were backfilled with gstOnPayout as an
    // INFORMATIONAL breakdown of the already-settled restaurantShare — the
    // payout itself was never reduced. Detect this case (gstOnPayout present
    // but restaurantShare wasn't actually net of it) so it isn't double
    // counted or misread as a refund/rounding adjustment.
    const calculatedWithGst = Math.max(
        0,
        r2(
            gross -
                restaurantDeliveryFee -
                commission -
                menuDiscountRestaurantShare -
                couponDiscountRestaurantShare +
                quickShare -
                gstOnPayout
        )
    );
    const calculatedWithoutGst = Math.max(
        0,
        r2(
            gross -
                restaurantDeliveryFee -
                commission -
                menuDiscountRestaurantShare -
                couponDiscountRestaurantShare +
                quickShare
        )
    );
    const isRetroactiveGstDisplay =
        gstOnPayout > 0 && Math.abs(netEarning - calculatedWithoutGst) < Math.abs(netEarning - calculatedWithGst);
    const calculated = isRetroactiveGstDisplay ? calculatedWithoutGst : calculatedWithGst;
    const adjustment = r2(netEarning - calculated);

    return {
        gross,
        commission,
        restaurantDeliveryFee,
        menuDiscount: r2(num(a.menuDiscount ?? p.menuDiscount)),
        menuDiscountRestaurantShare,
        menuDiscountAdminShare,
        couponDiscount: r2(num(a.couponDiscount ?? p.couponDiscount)),
        couponDiscountRestaurantShare,
        couponDiscountAdminShare,
        /** Total discount deducted from the restaurant's earning */
        restaurantDiscountShare: r2(menuDiscountRestaurantShare + couponDiscountRestaurantShare),
        /** Total discount funded by admin (not deducted from restaurant) */
        adminDiscountShare: r2(menuDiscountAdminShare + couponDiscountAdminShare),
        quickShare,
        /** GST deducted from restaurant payout (post-commission), and the rate used */
        gstOnPayout,
        gstRate,
        /** True for pre-feature orders where GST is shown for info only — payout wasn't actually reduced. */
        isRetroactiveGstDisplay,
        /** Non-zero only after partial refund scaling / rounding */
        adjustment: Math.abs(adjustment) >= 0.01 ? adjustment : 0,
        netEarning,
    };
}
