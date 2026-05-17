// ============================================================
// GOOGLE PLACES API (New) — the spine of the audit
// Docs: https://developers.google.com/maps/documentation/places/web-service/overview
// ============================================================

import type { Competitor, PlacesData, ReviewSample } from "../types";

const PLACES_BASE = "https://places.googleapis.com/v1";

function key() {
  const k = process.env.GOOGLE_PLACES_API_KEY;
  if (!k) throw new Error("GOOGLE_PLACES_API_KEY not set");
  return k;
}

/**
 * Text-search for a business by name (+ optional city hint).
 * Returns the top match's placeId.
 */
export async function searchPlace(
  businessName: string,
  cityHint?: string
): Promise<string> {
  const q = cityHint ? `${businessName} ${cityHint}` : businessName;
  const res = await fetch(`${PLACES_BASE}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key(),
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress",
    },
    body: JSON.stringify({ textQuery: q, maxResultCount: 1 }),
  });
  if (!res.ok) throw new Error(`Places searchText failed: ${res.status} ${await res.text()}`);
  const data = (await res.json()) as { places?: { id: string }[] };
  if (!data.places?.[0]?.id) throw new Error(`No Place found for "${q}"`);
  return data.places[0].id;
}

/**
 * Fetch full place details. The field mask controls billing tier;
 * we ask for everything we need in one call to keep cost predictable.
 */
export async function getPlaceDetails(placeId: string): Promise<PlacesData> {
  const fieldMask = [
    "id",
    "displayName",
    "formattedAddress",
    "location",
    "primaryType",
    "types",
    "rating",
    "userRatingCount",
    "priceLevel",
    "websiteUri",
    "nationalPhoneNumber",
    "internationalPhoneNumber",
    "googleMapsUri",
    "photos",
    "reviews",
    "regularOpeningHours",
    "currentOpeningHours",
    "businessStatus",
    // attribute-ish fields
    "delivery",
    "takeout",
    "dineIn",
    "reservable",
    "servesBreakfast",
    "servesLunch",
    "servesDinner",
    "servesVegetarianFood",
    "servesBeer",
    "servesWine",
    "outdoorSeating",
    "liveMusic",
    "menuForChildren",
    "goodForChildren",
    "restroom",
    "accessibilityOptions",
  ].join(",");

  const res = await fetch(`${PLACES_BASE}/places/${placeId}`, {
    headers: {
      "X-Goog-Api-Key": key(),
      "X-Goog-FieldMask": fieldMask,
    },
  });
  if (!res.ok) throw new Error(`Places details failed: ${res.status} ${await res.text()}`);
  const p = await res.json();

  const reviews: ReviewSample[] = (p.reviews ?? []).map((r: any) => ({
    rating: r.rating ?? 0,
    text: r.text?.text ?? r.originalText?.text ?? "",
    authorName: r.authorAttribution?.displayName ?? "Anonymous",
    publishTimeIso: r.publishTime ?? "",
    // Note: Google Places API (New) does not currently expose owner responses
    // in the reviews field mask. To compute response rate, scrape the public
    // listing or use the Business Profile API (requires owner OAuth).
    ownerResponseText: null,
    ownerResponseTimeIso: null,
  }));

  const attrs: Record<string, boolean | string> = {};
  const boolAttrs = [
    "delivery", "takeout", "dineIn", "reservable", "servesBreakfast", "servesLunch",
    "servesDinner", "servesVegetarianFood", "servesBeer", "servesWine",
    "outdoorSeating", "liveMusic", "menuForChildren", "goodForChildren", "restroom",
  ];
  for (const a of boolAttrs) if (typeof p[a] === "boolean") attrs[a] = p[a];

  return {
    placeId: p.id,
    name: p.displayName?.text ?? "",
    formattedAddress: p.formattedAddress ?? "",
    lat: p.location?.latitude ?? 0,
    lng: p.location?.longitude ?? 0,
    primaryCategory: p.primaryType ?? "",
    categories: p.types ?? [],
    rating: typeof p.rating === "number" ? p.rating : null,
    userRatingCount: p.userRatingCount ?? 0,
    priceLevel: typeof p.priceLevel === "number" ? p.priceLevel : null,
    websiteUri: p.websiteUri ?? null,
    phoneNumber: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? null,
    googleMapsUri: p.googleMapsUri ?? "",
    photoCount: (p.photos ?? []).length,
    reviewSample: reviews,
    regularHours: p.regularOpeningHours?.weekdayDescriptions ?? null,
    attributes: attrs,
    isVerified: p.businessStatus === "OPERATIONAL" ? true : null,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Find nearby competitors in the same primary category.
 * Used to compute "you vs the actual top 3 in your map pack".
 */
export async function getNearbyCompetitors(
  lat: number,
  lng: number,
  primaryType: string,
  excludePlaceId: string,
  radiusMeters = 3000
): Promise<Competitor[]> {
  const res = await fetch(`${PLACES_BASE}/places:searchNearby`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key(),
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.rating,places.userRatingCount,places.primaryType,places.location,places.websiteUri",
    },
    body: JSON.stringify({
      includedPrimaryTypes: primaryType ? [primaryType] : undefined,
      maxResultCount: 20,
      locationRestriction: {
        circle: { center: { latitude: lat, longitude: lng }, radius: radiusMeters },
      },
      rankPreference: "POPULARITY",
    }),
  });
  if (!res.ok) throw new Error(`Nearby search failed: ${res.status} ${await res.text()}`);
  const data = await res.json();

  const haversine = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
    const R = 6371000;
    const toRad = (d: number) => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(s));
  };

  return (data.places ?? [])
    .filter((p: any) => p.id !== excludePlaceId)
    .map((p: any) => ({
      placeId: p.id,
      name: p.displayName?.text ?? "",
      rating: typeof p.rating === "number" ? p.rating : null,
      userRatingCount: p.userRatingCount ?? 0,
      primaryCategory: p.primaryType ?? "",
      distanceMeters: Math.round(
        haversine({ lat, lng }, { lat: p.location?.latitude ?? 0, lng: p.location?.longitude ?? 0 })
      ),
      websiteUri: p.websiteUri ?? null,
    }))
    .sort((a: Competitor, b: Competitor) => (b.userRatingCount ?? 0) - (a.userRatingCount ?? 0))
    .slice(0, 10);
}
