"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { CartLine } from "@/lib/products";
import { cartSubtotal } from "@/lib/products";

/**
 * Cart state, persisted in the browser.
 *
 * Lines hold a variant id, the display details, and the unit price at the time
 * of adding. That price is only used to preview the bag; checkout always
 * recomputes from the database, so a stale tab cannot underpay.
 */

export type { CartLine };

type CartContextValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  add: (line: CartLine) => void;
  setQty: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  justAdded: string | null;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "rime-cart-v2";
const MAX_PER_LINE = 20;

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const loaded = useRef(false);

  // Restore from storage once. Anything malformed is dropped rather than
  // trusted, because the shape may have changed between visits.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartLine[];
        if (Array.isArray(parsed)) {
          setLines(
            parsed.filter(
              (line) =>
                line &&
                typeof line.variantId === "string" &&
                typeof line.slug === "string" &&
                typeof line.size === "string" &&
                typeof line.unitPriceCents === "number" &&
                typeof line.quantity === "number" &&
                line.quantity > 0,
            ),
          );
        }
      }
    } catch {
      // Storage can be unavailable in private mode; start empty.
    }
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore quota and private-mode failures.
    }
  }, [lines]);

  // The "added" flash is purely visual; it clears itself.
  useEffect(() => {
    if (!justAdded) return;
    const timer = window.setTimeout(() => setJustAdded(null), 1600);
    return () => window.clearTimeout(timer);
  }, [justAdded]);

  const add = useCallback((line: CartLine) => {
    setLines((current) => {
      const index = current.findIndex((item) => item.variantId === line.variantId);
      if (index === -1) {
        return [...current, { ...line, quantity: Math.min(line.quantity, MAX_PER_LINE) }];
      }
      const next = [...current];
      next[index] = {
        ...next[index],
        quantity: Math.min(next[index].quantity + line.quantity, MAX_PER_LINE),
      };
      return next;
    });
    setJustAdded(line.variantId);
    setIsOpen(true);
  }, []);

  const setQty = useCallback((variantId: string, quantity: number) => {
    setLines((current) =>
      current
        .map((line) =>
          line.variantId === variantId
            ? { ...line, quantity: Math.max(0, Math.min(quantity, MAX_PER_LINE)) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }, []);

  const remove = useCallback((variantId: string) => {
    setLines((current) => current.filter((line) => line.variantId !== variantId));
  }, []);

  const clear = useCallback(() => setLines([]), []);
  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const { count, subtotal } = useMemo(() => {
    return {
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: cartSubtotal(lines),
    };
  }, [lines]);

  const value = useMemo(
    () => ({
      lines,
      count,
      subtotal,
      isOpen,
      openCart,
      closeCart,
      add,
      setQty,
      remove,
      clear,
      justAdded,
    }),
    [lines, count, subtotal, isOpen, openCart, closeCart, add, setQty, remove, clear, justAdded],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside CartProvider");
  return context;
}
