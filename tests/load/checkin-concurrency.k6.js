import http from "k6/http";
import { check } from "k6";
import { Counter, Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const EVENT_ID = __ENV.EVENT_ID || "replace-with-event-id";
const VUS = Number(__ENV.VUS || 20);
const DURATION = __ENV.DURATION || "30s";

// Comma-separated CHECKIN_STAFF session cookies
const STAFF_COOKIES = (__ENV.STAFF_COOKIES || __ENV.STAFF_COOKIE || "")
  .split(",")
  .map((c) => c.trim())
  .filter(Boolean);

// Comma-separated opaque QR ticket tokens; smaller pool than iterations forces intentional collisions
const TICKET_TOKENS = (__ENV.TICKET_TOKENS || "sample-token-1,sample-token-2")
  .split(",")
  .map((t) => t.trim())
  .filter(Boolean);

const checkinAccepted201 = new Counter("checkin_accepted_201");
const checkinDuplicate409 = new Counter("checkin_duplicate_409");
const checkinOther4xx = new Counter("checkin_other_4xx");
const serverErrorRate = new Rate("server_errors_5xx");

export const options = {
  scenarios: {
    concurrent_scanners: {
      executor: "constant-vus",
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    server_errors_5xx: ["rate==0"],
    http_req_duration: ["p(95)<600", "p(99)<1500"],
  },
};

export default function checkinConcurrencyScenario() {
  const headers = {
    "Content-Type": "application/json",
  };

  if (STAFF_COOKIES.length > 0) {
    headers.Cookie = STAFF_COOKIES[__VU % STAFF_COOKIES.length];
  }

  // Intentionally cycle through a bounded token pool so multiple scanners hit the same ticket concurrently
  const token = TICKET_TOKENS[(__VU + __ITER) % TICKET_TOKENS.length];
  const payload = JSON.stringify({ token });

  const res = http.post(`${BASE_URL}/api/v1/events/${EVENT_ID}/check-ins`, payload, {
    headers,
    tags: { endpoint: "event_checkin" },
  });

  serverErrorRate.add(res.status >= 500);

  if (res.status === 201) {
    checkinAccepted201.add(1);
  } else if (res.status === 409) {
    checkinDuplicate409.add(1);
  } else if (res.status >= 400 && res.status < 500) {
    checkinOther4xx.add(1);
  }

  check(res, {
    "no 5xx server error": (r) => r.status < 500,
    "expected check-in status (201 or 409)": (r) => r.status === 201 || r.status === 409,
  });
}
