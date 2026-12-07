# Restaurant Ratings & Reviews: Flutter Integration

When a user taps the green rating badge (on the restaurant detail header or on a restaurant card), open a screen or bottom sheet that shows what other customers rated this restaurant and the feedback they wrote.

## Where the data comes from

Nothing new is collected. After a delivered order, the user submits a rating through the existing ratings API, which stores `ratings.restaurant.rating` (1-5) and `ratings.restaurant.comment` on the order. This endpoint lists those ratings for one restaurant.

## Endpoint

```
GET /api/v1/food/restaurant/restaurants/{id}/reviews?page=1&limit=20
```

- **Auth:** none (public, same as the restaurant detail API).
- **`{id}`:** any of the restaurant's Mongo `_id`, its code (for example `REST000003`), or its slug (for example `downtown-cafe`). Prefer `_id`.
- **`page`:** starts at 1. Default 1.
- **`limit`:** 1-50. Default 20.
- **Caching:** the server caches each response for 2 minutes, so a brand-new review can take up to 2 minutes to appear.

### Response 200

```json
{
  "success": true,
  "message": "Reviews fetched successfully",
  "data": {
    "restaurant": {
      "_id": "66f1...",
      "restaurantName": "Downtown Cafe",
      "rating": 4.6,
      "totalRatings": 7
    },
    "breakdown": { "5": 5, "4": 1, "3": 0, "2": 1, "1": 0 },
    "reviews": [
      {
        "_id": "6710...",
        "userName": "Rahul S.",
        "rating": 5,
        "comment": "Pizza was hot and tasty",
        "ratedAt": "2026-12-06T14:22:10.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 7, "totalPages": 1 }
  }
}
```

### Response 404

The restaurant doesn't exist or isn't approved.

```json
{ "success": false, "message": "Restaurant not found" }
```

## Field notes

| Field | Meaning |
|---|---|
| `restaurant.rating` / `totalRatings` | The same average and count shown on the badge. |
| `breakdown` | Count of reviews per star (keys `"1"`-`"5"`), used for the progress bars. Bar width = `breakdown[star] / pagination.total`. |
| `reviews[].userName` | Already masked by the server to first name + last-name initial (`"Rahul S."`). Returns `"Fudron user"` if the customer has no name. Phone, email and full name are never sent. |
| `reviews[].comment` | Can be an empty string. Hide the comment area when it's empty, so the review shows only the stars. |
| `reviews[].ratedAt` | ISO date. Display it like `6 Dec 2026`. |
| `pagination.total` | Number of reviews in this list. It can differ slightly from `restaurant.totalRatings` (older or legacy ratings), so use `total` for the "N ratings" text and the bars. |

Reviews come newest first.

## UI to build (mirrors the web)

1. **Header:** title "Ratings & Reviews", with the restaurant name below it.
2. **Summary row:**
   - **Left:** a big rating chip (`restaurant.rating` + star) with "`total` ratings" under it. Show "New" if the rating is 0.
   - **Right:** five rows, 5★ to 1★, each with a thin progress bar and its count.
3. **List:** for each review:
   - Circle avatar with the first letter of `userName`.
   - `userName` (bold) with the date under it.
   - A small colored rating chip on the right. Color: green when ≥ 4, amber when ≥ 3, red below 3.
   - The `comment` below, only when it isn't empty.
4. **Pagination:** show a "Load more reviews" button (or infinite scroll) while `page < totalPages`. Each new page is appended to the list.
5. **States:**
   - A loader while fetching.
   - "No reviews yet" when `reviews` is empty.
   - "Could not load reviews" with a retry on error.
6. **Entry points:**
   - Detail header badge: always tappable.
   - Restaurant cards in the list: only tappable when `rating > 0`. A tap on the badge opens reviews; a tap anywhere else on the card still opens the restaurant.

## Dart sketch

```dart
Future<Map<String, dynamic>> fetchRestaurantReviews(String id, {int page = 1}) async {
  final res = await dio.get(
    '/food/restaurant/restaurants/$id/reviews',
    queryParameters: {'page': page, 'limit': 20},
  );
  return res.data['data'] as Map<String, dynamic>;
}
```
