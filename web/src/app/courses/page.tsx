import type { Metadata } from "next";
import { CoursesDirectoryClient } from "@/components/courses/CoursesDirectoryClient";

export const metadata: Metadata = {
  title: "Courses",
  description:
    "Explore SEKO LABS courses and chapter plans for Starter Electronics, Robotics, IoT, and AI & Smart Sensing.",
};

export default function CoursesPage() {
  return <CoursesDirectoryClient />;
}
