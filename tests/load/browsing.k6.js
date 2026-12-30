import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";
const TARGET_VUS = Number(__ENV.VUS || 1000);
const RAMP_UP = __ENV.RAMP_UP || "1m";
const HOLD_DURATION = __ENV.HOLD_DURATION || "3m";
const RAMP_DOWN = __ENV.RAMP_DOWN || "30s";

const serverErrorRate = new Rate("server_errors_5xx");

export const options = {
  scenarios: {
    public_browsing: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: RAMP_UP, target: TARGET_VUS },
        { duration: HOLD_DURATION, target: TARGET_VUS },
        { duration: RAMP_DOWN, target: 0 },
      ],
      gracefulRampDown: "15s",
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500", "p(99)<1200"],
    http_req_failed: ["rate<0.01"],
    server_errors_5xx: ["rate==0"],
  },
};

const SEARCH_TERMS = ["summit", "workshop", "meetup", "conference", "demo"];

export default function browsingScenario() {
  // 1. Public event catalog listing (paginated)
  const listRes = http.get(`${BASE_URL}/api/v1/public/events?limit=20&upcomingOnly=true`, {
    tags: { endpoint: "public_events_list" },
  });

  serverErrorRate.add(listRes.status >= 500);
  check(listRes, {
    "public events status is 200": (r) => r.status === 200,
    "public events returns json": (r) =>
      String(r.headers["Content-Type"] || "").includes("application/json"),
  });

  sleep(1 + Math.random() * 2);

  // 2. Simulated search filter
  const term = SEARCH_TERMS[Math.floor(Math.random() * SEARCH_TERMS.length)];
  const searchRes = http.get(
    `${BASE_URL}/api/v1/public/events?limit=20&search=${encodeURIComponent(term)}`,
    { tags: { endpoint: "public_events_search" } }
  );

  serverErrorRate.add(searchRes.status >= 500);
  check(searchRes, {
    "search status is 200": (r) => r.status === 200,
  });

  sleep(1 + Math.random() * 2);

  // 3. Lightweight health probe
  const healthRes = http.get(`${BASE_URL}/api/health`, {
    tags: { endpoint: "health" },
  });

  serverErrorRate.add(healthRes.status >= 500);
  check(healthRes, {
    "health status is 200": (r) => r.status === 200,
  });

  sleep(0.5 + Math.random());
}
