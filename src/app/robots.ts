import type { MetadataRoute } from "next";

/** The whole app is behind login: no indexing (D2). */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
