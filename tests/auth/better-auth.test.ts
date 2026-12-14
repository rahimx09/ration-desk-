import { describe, expect, it } from "vitest";
import { closeRationDeskAuth, createRationDeskAuth } from "../../lib/auth";

const secret = "test-only-better-auth-secret-with-enough-entropy";
const baseURL = "http://localhost:3000";

describe("Better Auth integration", () => {
  it("disables public signup and accepts provisioned username/password credentials", async () => {
    const auth = createRationDeskAuth(":memory:", secret, baseURL);
    try {
      const context = await auth.$context;
      await context.runMigrations();

      const signupResponse = await auth.handler(new Request(`${baseURL}/api/auth/sign-up/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: baseURL,
        },
        body: JSON.stringify({
          name: "Made-up Public Signup",
          email: "made-up-signup@ration-desk.invalid",
          password: "made-up-password-123",
          username: "public_try",
        }),
      }));
      expect(signupResponse.status).toBeGreaterThanOrEqual(400);

      const user = await context.internalAdapter.createUser(
        {
          name: "Made-up Staff User",
          email: "made-up-staff@ration-desk.invalid",
          emailVerified: false,
          username: "madeup_staff",
        },
        { method: "admin" },
      );
      const password = await context.password.hash("made-up-password-123");
      await context.internalAdapter.createAccount({
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password,
      });

      const response = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/username`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: baseURL,
        },
        body: JSON.stringify({ username: "madeup_staff", password: "made-up-password-123" }),
      }));
      expect(response.status).toBe(200);
      expect(response.headers.get("set-cookie")).toContain("session_token");

      const invalidResponse = await auth.handler(new Request(`${baseURL}/api/auth/sign-in/username`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: baseURL,
        },
        body: JSON.stringify({ username: "madeup_staff", password: "incorrect-password" }),
      }));
      expect(invalidResponse.status).toBeGreaterThanOrEqual(400);
    } finally {
      closeRationDeskAuth(auth);
    }
  });
});
