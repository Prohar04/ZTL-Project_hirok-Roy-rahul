/** A year of spend, purchasing records, performance and monitoring history. */
import { addMonths } from "@/lib/domain/dates";
import { convert } from "@/lib/domain/money";

import type { Seed } from "./builder";
import { rates } from "./contracts";
import type { VendorSpec } from "./vendors";

const spending = ["active", "under_review", "suspended", "offboarding", "offboarded"];
const annual = (spec: VendorSpec) => convert(spec.value, rates[spec.currency ?? "USD"]);
const firstOfMonth = (seed: Seed, offset: number) =>
  addMonths(`${seed.today.slice(0, 7)}-01`, offset);

export function addSpend(
  seed: Seed,
  specs: VendorSpec[],
  vendorIds: Record<string, string>,
  departments: Record<string, string>,
  months = 12,
) {
  const byDepartment: Record<string, number> = {};
  specs
    .filter((s) => spending.includes(s.status))
    .forEach((spec, index) => {
      for (let month = 0; month < months; month++) {
        if (spec.status === "offboarded" && month < 2) continue;
        const amount = Math.round(
          (annual(spec) / 12) * (0.9 + ((index * 7 + month * 3) % 21) / 100),
        );
        byDepartment[spec.dept] = (byDepartment[spec.dept] ?? 0) + amount;
        seed.add("spend_records", {
          vendor_id: vendorIds[spec.key],
          department_id: departments[spec.dept],
          category: spec.category,
          period: firstOfMonth(seed, -month),
          amount,
          source: "invoice",
        });
      }
    });
  const year = Number(seed.today.slice(0, 4));
  for (const [name, total] of Object.entries(byDepartment)) {
    // Marketing is deliberately over budget.
    seed.add("budgets", {
      department_id: departments[name],
      fiscal_year: year,
      amount: Math.round((total * (name === "Marketing" ? 0.9 : 1.08)) / 1000) * 1000,
    });
  }
}

export function addPurchasing(
  seed: Seed,
  vendorIds: Record<string, string>,
  departments: Record<string, string>,
  staff: Record<string, string>,
  contractIds: Record<string, string>,
) {
  for (const [currency, rate] of Object.entries(rates)) {
    for (const ago of [0, 30])
      seed.add("exchange_rates", { currency, rate_to_base: rate, rate_date: seed.day(-ago) });
  }

  // vendor, department, description, quantity, unit price, currency, status, requester, days ago, off contract
  const orders = [
    [
      "cobaltline",
      "Technology",
      "Committed hosting capacity, quarterly",
      3,
      40_000,
      "USD",
      "approved",
      "procurement",
      75,
      false,
    ],
    [
      "ledgerpeak",
      "Finance",
      "Payment processing fees, quarterly",
      1,
      91_250,
      "USD",
      "approved",
      "finance",
      60,
      false,
    ],
    [
      "palisade",
      "Technology",
      "Managed detection, six months",
      6,
      8_000,
      "USD",
      "closed",
      "procurement",
      190,
      false,
    ],
    [
      "orchard",
      "Marketing",
      "Additional CRM seats",
      40,
      420,
      "EUR",
      "approved",
      "procurement",
      45,
      false,
    ],
    [
      "lattice",
      "Finance",
      "Additional advisory days",
      18,
      1_400,
      "USD",
      "approved",
      "finance",
      33,
      true,
    ],
    [
      "cinderpath",
      "Marketing",
      "Spring campaign design",
      1,
      18_500,
      "EUR",
      "pending_approval",
      "requester",
      3,
      false,
    ],
  ] as const;
  const orderIds: Record<string, string> = {};
  orders.forEach(
    ([vendor, dept, description, quantity, price, currency, status, by, ago, off], index) => {
      const total = quantity * price;
      const order = seed.add("purchase_orders", {
        vendor_id: vendorIds[vendor],
        contract_id: off ? null : (contractIds[vendor] ?? null),
        department_id: departments[dept],
        number: `PO-${String(1001 + index).padStart(5, "0")}`,
        description,
        status,
        total,
        currency,
        fx_rate: rates[currency],
        fx_date: seed.day(-ago),
        base_total: convert(total, rates[currency]),
        requested_by: staff[by],
        off_contract: off,
        idempotency_key: `seed-po-${index + 1}`,
        created_at: seed.ago(ago),
      });
      seed.add("purchase_order_items", {
        po_id: order.id,
        description,
        quantity,
        unit_price: price,
      });
      orderIds[vendor] = order.id;
    },
  );

  // vendor, number, amount, currency, days ago, status, duplicate, off contract, linked order
  const invoices = [
    ["cobaltline", "INV-CL-4410", 120_000, "USD", 40, "matched", false, false, true],
    ["ledgerpeak", "INV-LP-0932", 91_250, "USD", 28, "matched", false, false, true],
    ["palisade", "INV-PS-118", 48_000, "USD", 100, "matched", false, false, true],
    ["orchard", "INV-OC-2207", 16_800, "EUR", 20, "matched", false, false, true],
    ["lattice", "INV-LR-77", 25_200, "USD", 12, "flagged", false, true, true],
    ["kestrel", "INV-2291", 4_500, "USD", 18, "recorded", false, false, false],
    ["kestrel", "INV-2291A", 4_500, "USD", 11, "flagged", true, false, false],
    ["marlowe", "INV-MD-55", 7_900, "USD", 9, "flagged", false, true, false],
    ["mosaic", "INV-MH-301", 5_650, "GBP", 15, "recorded", false, false, false],
  ] as const;
  for (const [vendor, number, amount, currency, ago, status, duplicate, off, linked] of invoices) {
    seed.add("invoices", {
      vendor_id: vendorIds[vendor],
      po_id: linked ? orderIds[vendor] : null,
      number,
      amount,
      currency,
      fx_rate: rates[currency],
      fx_date: seed.day(-ago),
      base_amount: convert(amount, rates[currency]),
      invoice_date: seed.day(-ago),
      status,
      duplicate_suspected: duplicate,
      off_contract: off,
      source: "simulation",
    });
  }

  for (const [vendor, amount, selected, notes] of [
    ["tessellate", 164_000, true, "Incumbent. Includes migration support."],
    ["cobaltline", 188_000, false, "Bundled with hosting; higher egress charges."],
    ["marlowe", 172_000, false, "Two-year term required."],
  ] as const) {
    seed.add("quotes", {
      vendor_id: vendorIds[vendor],
      request_title: "Data warehouse capacity for next year",
      amount,
      currency: "EUR",
      term_months: 12,
      notes,
      valid_until: seed.day(45),
      selected,
    });
  }

  for (const [vendor, title, baseline, achieved, method, ago] of [
    [
      "orchard",
      "Removed unused CRM seats",
      132_000,
      118_000,
      "Previous annual price minus renegotiated annual price",
      120,
    ],
    [
      "ferrow",
      "Consolidated delivery routes",
      236_000,
      212_000,
      "Prior twelve months of charges minus new contracted rate",
      210,
    ],
    [
      "thornbury",
      "Insurance premium re-tender",
      46_000,
      39_000,
      "Incumbent renewal quote minus accepted quote",
      300,
    ],
  ] as const) {
    seed.add("savings_records", {
      vendor_id: vendorIds[vendor],
      title,
      baseline,
      achieved,
      method,
      recorded_on: seed.day(-ago),
    });
  }
}

export function addPerformance(
  seed: Seed,
  specs: VendorSpec[],
  vendorIds: Record<string, string>,
  staff: Record<string, string>,
) {
  specs
    .filter((s) => spending.includes(s.status))
    .forEach((spec, index) => {
      const base = spec.key === "tidewater" ? 2 : (spec.risk ?? 40) < 30 ? 5 : 4;
      for (const offset of [-6, -3]) {
        seed.add("performance_reviews", {
          vendor_id: vendorIds[spec.key],
          period: firstOfMonth(seed, offset),
          quality: base,
          delivery: Math.max(1, base - (index % 2)),
          support: Math.max(1, base - ((index + offset + 9) % 2)),
          comment:
            spec.key === "tidewater" ? "Answer times repeatedly missed the agreed level." : null,
          reviewer_id: staff.procurement,
        });
      }
    });

  // vendor, metric, target, actuals for the last six months (oldest first); higher is better
  const slas = [
    ["cobaltline", "Availability %", 99.9, [99.97, 99.95, 99.99, 99.92, 99.98, 99.96]],
    ["ledgerpeak", "Availability %", 99.95, [99.98, 99.97, 99.96, 99.93, 99.99, 99.98]],
    ["silverfen", "Availability %", 99.5, [99.7, 99.4, 99.8, 99.9, 99.6, 99.7]],
    ["mosaic", "Tickets answered in time %", 95, [97, 96, 96, 95, 98, 97]],
    ["tidewater", "Calls answered in time %", 85, [86, 81, 79, 72, 84, 69]],
  ] as const;
  for (const [vendor, metric, target, actuals] of slas) {
    if (!vendorIds[vendor]) continue;
    actuals.forEach((actual, i) => {
      seed.add("sla_metrics", {
        vendor_id: vendorIds[vendor],
        metric,
        period: firstOfMonth(seed, i - 6),
        target,
        actual,
        breached: actual < target,
      });
    });
  }

  for (const [vendor, title, severity, status, ago] of [
    ["veriforge", "Disclosed breach of a support system", "high", "open", 6],
    ["tidewater", "Call handling outage lasting half a day", "high", "resolved", 34],
    ["silverfen", "Data centre link failure", "medium", "resolved", 120],
    ["cobaltline", "Regional storage latency", "low", "resolved", 210],
    ["kestrel", "Campaign sent to an outdated list", "medium", "open", 22],
  ] as const) {
    if (!vendorIds[vendor]) continue;
    seed.add("incidents", {
      vendor_id: vendorIds[vendor],
      title,
      severity,
      status,
      occurred_on: seed.day(-ago),
      description: `${title}. Logged from the supplier notification.`,
    });
  }
}

export function addMonitoring(seed: Seed, vendorIds: Record<string, string>) {
  // vendor, type, severity, title, detail, match status, confidence, days ago, actions, reason
  const events = [
    [
      "veriforge",
      "breach",
      "high",
      "Breach disclosure: support system accessed",
      "The supplier disclosed unauthorised access to a support system holding session tokens.",
      "confirmed",
      0.97,
      6,
      ["Score recalculated", "Finding opened", "Reassessment started", "Owner notified"],
      null,
    ],
    [
      "ferrow",
      "financial_downgrade",
      "medium",
      "Credit rating lowered two notches",
      "A simulated ratings feed lowered the supplier's financial rating.",
      "confirmed",
      0.93,
      30,
      ["Score recalculated", "Finding opened"],
      null,
    ],
    [
      "tidewater",
      "sla_breach",
      "high",
      "Fourth service level miss in six months",
      "Answer time fell below the contracted level again.",
      "confirmed",
      1,
      14,
      ["Score recalculated", "Task created"],
      null,
    ],
    [
      "tessellate",
      "certificate_expiry",
      "medium",
      "ISO/IEC 27001 certificate expired",
      "The certificate on file passed its expiry date.",
      "confirmed",
      1,
      40,
      ["Finding opened", "Task created"],
      null,
    ],
    [
      "oakmere",
      "sanctions_hit",
      "high",
      "Possible sanctions list name match",
      "A simulated screening list contains a similar name. A person must confirm or dismiss it.",
      "possible",
      0.81,
      7,
      ["Waiting for a person to decide"],
      null,
    ],
    [
      "marlowe",
      "adverse_media",
      "low",
      "Article mentions a similarly named firm",
      "A simulated news item about data scraping.",
      "dismissed",
      0.44,
      50,
      [],
      "Different company: address and registration number do not match.",
    ],
  ] as const;
  const ids: Record<string, string> = {};
  events.forEach(
    ([vendor, type, severity, title, detail, match, confidence, ago, actions, reason], index) => {
      if (!vendorIds[vendor]) return;
      ids[vendor] = seed.add("monitoring_events", {
        vendor_id: vendorIds[vendor],
        provider: "simulator",
        provider_event_id: `seed-event-${index + 1}`,
        type,
        severity,
        title,
        detail,
        payload: { seeded: true },
        match_status: match,
        match_confidence: confidence,
        match_reason: reason,
        status: "processed",
        actions: [...actions],
        simulated: true,
        created_at: seed.ago(ago),
      }).id;
    },
  );
  return ids;
}
