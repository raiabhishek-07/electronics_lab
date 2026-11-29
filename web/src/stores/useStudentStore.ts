"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getKitById } from "@/data/catalog";

export interface CartItem {
  readonly kitId: string;
  readonly quantity: number;
}

interface StudentState {
  cart: CartItem[];
  unlockedKitIds: string[];
  unlockedCourseSlugs: string[];
  completedChapters: Record<string, string[]>;

  addToCart: (kitId: string, quantity?: number) => void;
  removeFromCart: (kitId: string) => void;
  updateQuantity: (kitId: string, quantity: number) => void;
  clearCart: () => void;
  completeDemoCheckout: () => string[];
  toggleChapterComplete: (courseSlug: string, chapterId: string) => void;
}

export const useStudentStore = create<StudentState>()(
  persist(
    (set, get) => ({
      cart: [],
      unlockedKitIds: [],
      unlockedCourseSlugs: [],
      completedChapters: {},

      addToCart: (kitId, quantity = 1) =>
        set((state) => {
          const existing = state.cart.find((item) => item.kitId === kitId);
          if (existing) {
            return {
              cart: state.cart.map((item) =>
                item.kitId === kitId
                  ? { ...item, quantity: item.quantity + quantity }
                  : item
              ),
            };
          }
          return { cart: [...state.cart, { kitId, quantity }] };
        }),

      removeFromCart: (kitId) =>
        set((state) => ({
          cart: state.cart.filter((item) => item.kitId !== kitId),
        })),

      updateQuantity: (kitId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { cart: state.cart.filter((item) => item.kitId !== kitId) };
          }
          return {
            cart: state.cart.map((item) =>
              item.kitId === kitId ? { ...item, quantity } : item
            ),
          };
        }),

      clearCart: () => set({ cart: [] }),

      completeDemoCheckout: () => {
        const { cart, unlockedKitIds, unlockedCourseSlugs } = get();
        const nextKits = new Set(unlockedKitIds);
        const nextCourses = new Set(unlockedCourseSlugs);
        const newlyUnlockedCourses: string[] = [];

        for (const item of cart) {
          nextKits.add(item.kitId);
          const kit = getKitById(item.kitId);
          if (kit?.pairedCourseSlug) {
            if (!nextCourses.has(kit.pairedCourseSlug)) {
              newlyUnlockedCourses.push(kit.pairedCourseSlug);
            }
            nextCourses.add(kit.pairedCourseSlug);
          }
        }

        set({
          cart: [],
          unlockedKitIds: Array.from(nextKits),
          unlockedCourseSlugs: Array.from(nextCourses),
        });

        return newlyUnlockedCourses;
      },

      toggleChapterComplete: (courseSlug, chapterId) =>
        set((state) => {
          const current = state.completedChapters[courseSlug] ?? [];
          const exists = current.includes(chapterId);
          const next = exists
            ? current.filter((id) => id !== chapterId)
            : [...current, chapterId];
          return {
            completedChapters: {
              ...state.completedChapters,
              [courseSlug]: next,
            },
          };
        }),
    }),
    {
      name: "seko-labs-student-v1",
    }
  )
);
