"use client";

// Skeleton state, kept in the browser (localStorage) so the app works with no backend yet.
// In later milestones each part moves to the server: accounts (Auth.js), cart and orders
// (PostgreSQL), payments and ID checks (provider webhooks).
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { filterMessage } from "@/lib/chatFilter";
import type { CartLine } from "@/lib/fees";
import { atLocalTime } from "@/lib/hours";
import type { SavedCard } from "@/lib/providers";
import { lineKey } from "@/lib/pricing";
import type { ChatMessage, Fulfilment, Order, OrderStatus } from "@/lib/types";

interface State {
  /** Real vendor products in the cart: ids and amounts only. Prices always come from the server. */
  /** choices: ids of the product choices ticked (size, extras…), sorted. */
  basket: { productId: string; qty: number; choices?: string[] }[];
  /** Old sample-shop cart (sample shops can't be ordered from any more). Kept so old saved data still loads. */
  cart: CartLine[];
  fulfilment: Fulfilment;
  openOnly: boolean;
  user: { name: string; email: string } | null;
  phone: string | null;
  card: SavedCard | null;
  kyc: { status: "verified" | "rejected" | "needs_review"; nameOnId: string } | null;
  plus: boolean;
  orders: Order[];
  searchLog: { q: string; results: number; at: string }[];
  /** Demo only: pretend St. Vincent clock time in minutes, or null for the real time. */
  demoMinutes: number | null;
}

const INITIAL: State = {
  basket: [],
  cart: [],
  fulfilment: "delivery",
  openOnly: true,
  user: null,
  phone: null,
  card: null,
  kyc: null,
  plus: false,
  orders: [],
  searchLog: [],
  demoMinutes: 23 * 60 + 40,
};

const KEY = "afta10-skeleton-v1";

function useStoreValue() {
  const [state, setState] = useState<State>(INITIAL);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved) setState({ ...INITIAL, ...JSON.parse(saved) });
    } catch {
      /* storage unavailable: start fresh */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state, ready]);

  const patch = useCallback((p: Partial<State> | ((s: State) => Partial<State>)) => {
    setState((s) => ({ ...s, ...(typeof p === "function" ? p(s) : p) }));
  }, []);

  const addToCart = useCallback(
    (itemId: string, qty = 1) =>
      patch((s) => {
        const line = s.cart.find((l) => l.itemId === itemId);
        const cart = line
          ? s.cart.map((l) => (l.itemId === itemId ? { ...l, qty: l.qty + qty } : l)).filter((l) => l.qty > 0)
          : qty > 0
            ? [...s.cart, { itemId, qty }]
            : s.cart;
        return { cart };
      }),
    [patch],
  );

  /**
   * Add (or with a negative amount, remove) a real product with the choices ticked. The same product with other choices
   * is its own line. Amounts are capped at 20; the server checks everything again.
   */
  const addToBasket = useCallback(
    (productId: string, qty = 1, choices: string[] = []) =>
      patch((s) => {
        const picked = [...new Set(choices)].sort();
        const key = lineKey({ productId, choices: picked });
        const line = s.basket.find((l) => lineKey(l) === key);
        const basket = line
          ? s.basket.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(20, l.qty + qty) } : l)).filter((l) => l.qty > 0)
          : qty > 0
            ? [...s.basket, picked.length ? { productId, qty: Math.min(20, qty), choices: picked } : { productId, qty: Math.min(20, qty) }]
            : s.basket;
        return { basket };
      }),
    [patch],
  );

  /** Removes one cart line, by lineKey (product id plus its choices). */
  const removeFromBasket = useCallback((key: string) => patch((s) => ({ basket: s.basket.filter((l) => lineKey(l) !== key) })), [patch]);
  const clearBasket = useCallback(() => patch({ basket: [] }), [patch]);

  const setOrderStatus = useCallback(
    (id: string, status: OrderStatus) =>
      patch((s) => ({
        orders: s.orders.map((o) =>
          o.id === id
            ? {
                ...o,
                status,
                chat:
                  status === "accepted"
                    ? [...o.chat, { from: "vendor", text: "Got your order, starting it now.", at: new Date().toISOString() } as ChatMessage]
                    : o.chat,
              }
            : o,
        ),
      })),
    [patch],
  );

  /** Every chat message passes through the filter. Returns true if something was hidden. */
  const sendChat = useCallback(
    (orderId: string, from: "customer" | "vendor", text: string) => {
      const result = filterMessage(text);
      const now = new Date().toISOString();
      const msgs: ChatMessage[] = [{ from, text: result.clean, original: result.flagged ? text : undefined, flagged: result.flagged, at: now }];
      if (result.flagged)
        msgs.push({ from: "system", text: "Contact details were hidden. Deals made outside Afta 10 lose buyer protection.", at: now });
      patch((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, chat: [...o.chat, ...msgs] } : o)) }));
      return result.flagged;
    },
    [patch],
  );

  const logSearch = useCallback(
    (q: string, results: number) =>
      patch((s) =>
        s.searchLog[0]?.q === q ? {} : { searchLog: [{ q, results, at: new Date().toISOString() }, ...s.searchLog].slice(0, 50) },
      ),
    [patch],
  );

  const reset = useCallback(() => setState(INITIAL), []);

  return { state, ready, patch, addToCart, addToBasket, removeFromBasket, clearBasket, setOrderStatus, sendChat, logSearch, reset };
}

type Store = ReturnType<typeof useStoreValue>;
const Ctx = createContext<Store | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside AppStoreProvider");
  return s;
}

/** Current time (or the demo time). `null` until the page has loaded in the browser. */
export function useNow(): Date | null {
  const { state, ready } = useStore();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  return useMemo(() => {
    if (!ready) return null;
    void tick;
    return state.demoMinutes == null ? new Date() : atLocalTime(state.demoMinutes);
  }, [ready, state.demoMinutes, tick]);
}
