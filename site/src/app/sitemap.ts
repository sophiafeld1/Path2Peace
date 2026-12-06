import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.pathtopeacepsychotherapy.com";

  const staticPages = [
    "",
    "/our-approach",
    "/therapists",
    "/therapists/robin-feldman",
    "/therapists/robert-alexander",
    "/therapists/anita-madhava",
    "/modalities",
    "/modalities/internal-family-systems",
    "/modalities/deep-brain-reorienting",
    "/modalities/emdr",
    "/modalities/ego-state-therapy",
    "/modalities/aedp",
    "/modalities/sensorimotor-psychotherapy",
    "/modalities/yoga-and-meditation",
    "/fees-and-photos",
    "/faqs",
    "/privacy",
    "/blog",
    "/mens-therapy-group",
    "/mens-therapy-group/tolerating-emotions-building-connections",
    "/mens-therapy-group/capable-men-in-their-20s-feeling-stuck",
    "/contact",
  ];

  return staticPages.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: path === "/blog" ? "weekly" : "monthly",
    priority: path === "" ? 1.0 : 0.8,
  }));
}
