import { afterEach, describe, expect, it } from "vitest";
import { resetEnvCacheForTests } from "@/server/env";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as readyGet } from "@/app/api/ready/route";

describe("health and readiness routes", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    resetEnvCacheForTests();
  });

  it("GET /api/health returns 200 ok", async () => {
    const res = await healthGet(new Request("http://localhost:3000/api/health"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.status).toBe("ok");
  });

  it("GET /api/ready returns 503 when DATABASE_URL is not configured", async () => {
    delete process.env.DATABASE_URL;
    resetEnvCacheForTests();
    const res = await readyGet(new Request("http://localhost:3000/api/ready"));
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("SERVICE_UNAVAILABLE");
  });
});
