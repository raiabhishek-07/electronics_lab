import type { Metadata } from "next";
import { StoreCatalogClient } from "@/components/store/StoreCatalogClient";

export const metadata: Metadata = {
  title: "Hardware Store",
  description:
    "Shop SEKO LABS hands-on kits for Starter Electronics, Robotics, IoT, and AI & Smart Sensing.",
};

export default function StorePage() {
  return <StoreCatalogClient />;
}
