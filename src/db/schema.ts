// Database tables. SQLite (via libsql) for now; the same Drizzle code can move to a hosted
// libsql/Turso database, or be ported to PostgreSQL, when the app goes live.
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey();
const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

/** Every person who signs in: the one master, staff admins, vendors and customers (shoppers). */
export const users = sqliteTable(
  "users",
  {
    id: id(),
    /** Always stored lowercased and trimmed; unique across the whole system. */
    email: text("email").notNull(),
    emailVerifiedAt: integer("email_verified_at", { mode: "timestamp_ms" }),
    passwordHash: text("password_hash").notNull(),
    /** Full name exactly as on the person's ID card or passport. */
    legalName: text("legal_name").notNull(),
    /** YYYY-MM-DD */
    dateOfBirth: text("date_of_birth"),
    role: text("role", { enum: ["master", "admin", "vendor", "customer"] }).notNull(),
    status: text("status", { enum: ["active", "blocked", "removed"] }).notNull().default("active"),
    /** Admins only: what the master allows them to do. JSON of AdminPermissions. */
    permissions: text("permissions", { mode: "json" }).$type<AdminPermissions>(),
    failedLogins: integer("failed_logins").notNull().default(0),
    lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
    /** Set for staff created with a temporary password: they must choose their own before doing anything else. */
    mustChangePassword: integer("must_change_password", { mode: "boolean" }).notNull().default(false),
    passwordChangedAt: integer("password_changed_at", { mode: "timestamp_ms" }),
    statusReason: text("status_reason"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email), index("users_role_idx").on(t.role)],
);

export interface AdminPermissions {
  /** Block and unblock vendor accounts. */
  blockAccounts: boolean;
  /** Remove (close) vendor accounts. */
  removeAccounts: boolean;
  /** Approve new vendors and manage day-to-day operations. */
  manageOperations: boolean;
}

export const vendorProfiles = sqliteTable("vendor_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id),
  businessName: text("business_name").notNull(),
  /** Street and building of the place where the business operates. Never shown publicly. */
  addressLine: text("address_line").notNull(),
  /** Town or district, shown publicly (e.g. Kingstown, Calliaqua). */
  area: text("area").notNull(),
  /** Palette key used as the default background for this vendor's products. */
  storeColor: text("store_color").notNull().default("night"),
  logoPath: text("logo_path"),
  approval: text("approval", { enum: ["pending", "approved", "rejected"] }).notNull().default("pending"),
  /**
   * Opening hours as JSON: "always" (24 hours), or 7 entries Sunday→Saturday, each null (closed) or {open, close} in minutes
   * after midnight, St. Vincent time. close may be above 1440 when the shop closes after midnight. See src/lib/shopHours.ts.
   */
  hours: text("hours").notNull().default('"always"'),
  /** When the vendor last saved their hours; null means they never set them (we remind them). */
  hoursSetAt: integer("hours_set_at", { mode: "timestamp_ms" }),
  offersDelivery: integer("offers_delivery", { mode: "boolean" }).notNull().default(true),
  offersPickup: integer("offers_pickup", { mode: "boolean" }).notNull().default(true),
  /**
   * The shop's own pickup directions (not necessarily its street address). Shown only to a shopper whose pickup order
   * this shop has accepted and not yet completed. See pickupSpotFor in src/lib/orderFlow.ts.
   */
  pickupSpot: text("pickup_spot"),
  /**
   * Where the shop delivers and its fees, as JSON (see src/lib/delivery.ts). Null: never chosen, so the old placeholder
   * applies (every area, EC$5, +EC$3 after midnight) and the shop is reminded to choose.
   */
  deliveryPlan: text("delivery_plan"),
  /** "Pause orders": the shop is visible but takes no new orders until switched back on. */
  paused: integer("paused", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAt(),
});

/** Shopper details. Private: only the shopper (and staff) see them; vendors only ever see a first name and order number. */
export const customerProfiles = sqliteTable("customer_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id),
  /** Saved as typed, normalised to +1 784 … where possible. Not verified until an SMS provider is chosen. */
  phone: text("phone"),
  phoneVerifiedAt: integer("phone_verified_at", { mode: "timestamp_ms" }),
  createdAt: createdAt(),
});

/** A shopper's saved delivery addresses. Typed in for now; a map pin can be added later (lat/lng columns). */
export const addresses = sqliteTable(
  "addresses",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    label: text("label").notNull(),
    line: text("line").notNull(),
    area: text("area").notNull(),
    /** Directions for the driver, e.g. "blue gate opposite the church". */
    notes: text("notes"),
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("addresses_user_idx").on(t.userId)],
);

export const products = sqliteTable(
  "products",
  {
    id: id(),
    vendorId: text("vendor_id")
      .notNull()
      .references(() => users.id),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    category: text("category").notNull(),
    priceCents: integer("price_cents").notNull(),
    /** Palette key, or null to use the vendor's store colour. */
    color: text("color"),
    photoPath: text("photo_path"),
    inStock: integer("in_stock", { mode: "boolean" }).notNull().default(true),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    /** Choices like size and extras: JSON of OptionGroup[] (src/lib/productOptions.ts), or null for none. */
    options: text("options"),
    createdAt: createdAt(),
  },
  (t) => [index("products_vendor_idx").on(t.vendorId)],
);

export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    vendorId: text("vendor_id")
      .notNull()
      .references(() => users.id),
    /** The shopper. Null for generated sample orders. Vendors only ever see the shopper's first name. */
    customerId: text("customer_id").references(() => users.id),
    /** Orders placed together (one per vendor) share this id. */
    checkoutId: text("checkout_id"),
    placedAt: integer("placed_at", { mode: "timestamp_ms" }).notNull(),
    // placed → accepted → ready → completed (or cancelled / refunded). The vendor steps come in task 5 stage 3.
    status: text("status", { enum: ["placed", "accepted", "ready", "completed", "cancelled", "refunded"] }).notNull(),
    fulfilment: text("fulfilment", { enum: ["delivery", "pickup"] }).notNull(),
    subtotalCents: integer("subtotal_cents").notNull(),
    deliveryFeeCents: integer("delivery_fee_cents").notNull().default(0),
    serviceFeeCents: integer("service_fee_cents").notNull().default(0),
    totalCents: integer("total_cents").notNull().default(0),
    /** Copy of the delivery address at the time of the order (later edits to saved addresses don't change it). */
    deliveryAddress: text("delivery_address"),
    deliveryNotes: text("delivery_notes"),
    /** 4-digit code the shopper gives at hand-off, so the vendor knows it's the right person. */
    handoffCode: text("handoff_code"),
    acceptedAt: integer("accepted_at", { mode: "timestamp_ms" }),
    readyAt: integer("ready_at", { mode: "timestamp_ms" }),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }),
    cancelledAt: integer("cancelled_at", { mode: "timestamp_ms" }),
    /** Who cancelled: the shop (declined or couldn't finish), the shopper, or the system (not accepted in time). */
    cancelledBy: text("cancelled_by", { enum: ["vendor", "customer", "system", "staff"] }),
    cancelReason: text("cancel_reason"),
    /** Wrong hand-off codes typed by the shop; completing locks after too many. */
    handoffAttempts: integer("handoff_attempts").notNull().default(0),
    /** When each side last read the order chat (for unread badges). */
    customerReadAt: integer("customer_read_at", { mode: "timestamp_ms" }),
    vendorReadAt: integer("vendor_read_at", { mode: "timestamp_ms" }),
    /** "pretend" while no payment provider is chosen: no money moves. */
    payment: text("payment", { enum: ["pretend", "card"] }),
    /** true for generated sample orders, so they can be cleared before launch. */
    isSample: integer("is_sample", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [index("orders_vendor_time_idx").on(t.vendorId, t.placedAt), index("orders_customer_idx").on(t.customerId)],
);

/**
 * Per-order chat between the shopper and the shop. Every message goes through filterMessage(): `body` is what the
 * other side sees; `original` (only when something was hidden) is for staff review and never shown to the other side.
 */
export const orderMessages = sqliteTable(
  "order_messages",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
    /** Null for Afta 10's own notes (e.g. "contact details were hidden"). */
    senderId: text("sender_id").references(() => users.id),
    senderRole: text("sender_role", { enum: ["customer", "vendor", "system"] }).notNull(),
    body: text("body").notNull(),
    original: text("original"),
    flagged: integer("flagged", { mode: "boolean" }).notNull().default(false),
    /** What was hidden, e.g. "phone number, email address". */
    reasons: text("reasons"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("order_messages_order_idx").on(t.orderId, t.createdAt), index("order_messages_flagged_idx").on(t.flagged, t.createdAt)],
);

export const orderItems = sqliteTable("order_items", {
  id: id(),
  orderId: text("order_id")
    .notNull()
    .references(() => orders.id),
  productId: text("product_id"),
  name: text("name").notNull(),
  qty: integer("qty").notNull(),
  /** Per item, choices included. */
  priceCents: integer("price_cents").notNull(),
  /** Copy of the choices made, as shown ("Large, Goat, Cheese"), so later menu edits don't change old orders. */
  optionsLabel: text("options_label"),
  /** The choice ids, JSON array, for "Order again". */
  choiceIds: text("choice_ids"),
});

export const sessions = sqliteTable("sessions", {
  /** sha256 of the cookie token; the token itself is never stored. */
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: createdAt(),
});

export const emailCodes = sqliteTable("email_codes", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  /** "verify": confirms a new account's email. "reset": lets someone who forgot their password choose a new one. */
  purpose: text("purpose", { enum: ["verify", "reset"] }).notNull().default("verify"),
  codeHash: text("code_hash").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  // Limits on "send me a new code" (only while real email is switched on): when the last code was sent,
  // and how many were sent in the current one-hour window. Carried over when a new code replaces this row.
  sentAt: integer("sent_at", { mode: "timestamp_ms" }),
  windowStartedAt: integer("window_started_at", { mode: "timestamp_ms" }),
  sendsInWindow: integer("sends_in_window").notNull().default(0),
});

/** Every staff action on an account is recorded here and cannot be edited from the app. */
export const auditLog = sqliteTable("audit_log", {
  id: id(),
  actorId: text("actor_id").notNull(),
  action: text("action").notNull(),
  targetId: text("target_id"),
  details: text("details"),
  at: createdAt(),
});

export type User = typeof users.$inferSelect;
export type VendorProfile = typeof vendorProfiles.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;

/**
 * Searches that found nothing in real shops, one row per normalised search (lowercase, single spaces).
 * Only the words and times are kept, never who searched. Staff see them at /admin/searches.
 */
export const searchMisses = sqliteTable(
  "search_misses",
  {
    query: text("query").primaryKey(),
    count: integer("count").notNull().default(1),
    firstAt: integer("first_at", { mode: "timestamp_ms" }).notNull(),
    lastAt: integer("last_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("search_misses_last_idx").on(t.lastAt)],
);

/**
 * Counters for "too many requests" limits (src/lib/rateLimit.ts). `key` is the limit's name plus a scrambled (hashed)
 * connection address or account id, never the address itself. Rows are deleted once their window has passed.
 */
export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    windowStart: integer("window_start", { mode: "timestamp_ms" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("rate_limits_expires_idx").on(t.expiresAt)],
);

/**
 * A shopper's rating of a shop for one completed order (one per order). Only the stars count in the shop's public
 * average; the note is private to the shop and staff. `note` is the filtered text; `noteOriginal` (only when something
 * was hidden) is for staff. Staff can hide a rating (`hidden`, with a reason in the activity log): it then counts nowhere.
 */
export const ratings = sqliteTable(
  "ratings",
  {
    id: id(),
    orderId: text("order_id")
      .notNull()
      .unique()
      .references(() => orders.id),
    vendorId: text("vendor_id")
      .notNull()
      .references(() => users.id),
    customerId: text("customer_id")
      .notNull()
      .references(() => users.id),
    stars: integer("stars").notNull(),
    note: text("note"),
    noteOriginal: text("note_original"),
    flagged: integer("flagged", { mode: "boolean" }).notNull().default(false),
    hidden: integer("hidden", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("ratings_vendor_idx").on(t.vendorId, t.createdAt), index("ratings_created_idx").on(t.createdAt)],
);

/**
 * A device that turned on phone notifications. Tied to the sign-in session it was turned on in: signing out, a password
 * change or reset, or blocking the account ends the session, and notifications to that device stop with it.
 * `endpoint` is the browser's private delivery address; never logged or shown.
 */
export const pushSubscriptions = sqliteTable(
  "push_subscriptions",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    sessionHash: text("session_hash").notNull(),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    /** Short device label for the list, e.g. "Android phone". */
    device: text("device").notNull().default("Device"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("push_user_idx").on(t.userId), index("push_session_idx").on(t.sessionHash)],
);

/**
 * Secrets the site makes for itself, so no person ever has to copy them (e.g. the phone-notification signing keys,
 * `push_keys`). Never shown on any page, logged or returned by an API.
 */
export const appSecrets = sqliteTable("app_secrets", {
  name: text("name").primaryKey(),
  value: text("value").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});
