import http from "k6/http";
import { check } from "k6";
import { Counter, Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const EVENT_ID = __ENV.EVENT_ID || "replace-with-event-id";
const RATE = Number(__ENV.RATE || 300);
const DURATION = __ENV.DURATION || "30s";
const PRE_ALLOCATED_VUS = Number(__ENV.PRE_ALLOCATED_VUS || 100);
const MAX_VUS = Number(__ENV.MAX_VUS || 400);

// Comma-separated Better Auth session cookies (e.g. "better-auth.session_token=abc,better-auth.session_token=def")
const SESSION_COOKIES = (__ENV.SESSION_COOKIES || __ENV.SESSION_COOKIE || "")
  .split(",")
  .map((c) => c.trim())
  .filter(Boolean);

const regCreated201 = new Counter("reg_created_201");
const regEventFull409 = new Counter("reg_event_full_409");
const regAlreadyRegistered409 = new Counter("reg_already_registered_409");
const regOther4xx = new Counter("reg_other_4xx");
const serverErrorRate = new Rate("server_errors_5xx");

export const options = {
  scenarios: {
    registration_burst: {
      executor: "constant-arrival-rate",
      rate: RATE,
      timeUnit: "1s",
      duration: DURATION,
      preAllocatedVUs: PRE_ALLOCATED_VUS,
      maxVUs: MAX_VUS,
    },
  },
  thresholds: {
    server_errors_5xx: ["rate==0"],
    http_req_duration: ["p(95)<1000", "p(99)<2500"],
  },
};

export default function registrationBurstScenario() {
  const headers = {
    "Content-Type": "application/json",
  };

  if (SESSION_COOKIES.length > 0) {
    headers.Cookie = SESSION_COOKIES[(__VU + __ITER) % SESSION_COOKIES.length];
  }

  const res = http.post(`${BASE_URL}/api/v1/events/${EVENT_ID}/registrations`, null, {
    headers,
    tags: { endpoint: "event_register" },
  });

  serverErrorRate.add(res.status >= 500);

  let errorCode = "";
  if (res.status >= 400 && res.body) {
    try {
      const parsed = JSON.parse(res.body);
      errorCode = parsed?.error?.code || parsed?.code || "";
    } catch {
      errorCode = "";
    }
  }

  if (res.status === 201) {
    regCreated201.add(1);
  } else if (res.status === 409 && errorCode === "EVENT_FULL") {
    regEventFull409.add(1);
  } else if (res.status === 409 && errorCode === "ALREADY_REGISTERED") {
    regAlreadyRegistered409.add(1);
  } else if (res.status >= 400 && res.status < 500) {
    regOther4xx.add(1);
  }

  check(res, {
    "no 5xx server error": (r) => r.status < 500,
    "expected registration status (201 or 409)": (r) => r.status === 201 || r.status === 409,
  });
}
