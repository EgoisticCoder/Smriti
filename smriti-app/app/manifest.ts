import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smriti (স্মৃতি) — Family Memory Archive",
    short_name: "Smriti",
    description:
      "Speak once. Hear them forever. Save family stories in 30 seconds and listen to real voices anytime.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F4EFE6",
    theme_color: "#151624",
    categories: ["lifestyle", "social", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Easy Listen Mode",
        short_name: "Listen",
        url: "/listen",
        description: "Ask about a family memory using your voice",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Family Dashboard",
        short_name: "Dashboard",
        url: "/dashboard",
        description: "See family updates, queries, members, and invites",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Add a Memory",
        short_name: "Add",
        url: "/add",
        description: "Upload a photo and record a 30-second voice story",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
