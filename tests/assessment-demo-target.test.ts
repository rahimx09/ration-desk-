import { describe, expect, it } from "vitest";
import { isAssessmentDatabaseUrlPair } from "../scripts/assessment-demo-target";

const pooledUrl =
  "postgresql://demo:fake-password@ep-assessment-pooler.c-2.us-east-1.aws.neon.tech/ration_desk_assessment?sslmode=require";
const directUrl =
  "postgresql://demo:fake-password@ep-assessment.c-2.us-east-1.aws.neon.tech/ration_desk_assessment?sslmode=require";

describe("isAssessmentDatabaseUrlPair", () => {
  it("accepts pooled and direct URLs for the same Neon assessment database", () => {
    expect(
      isAssessmentDatabaseUrlPair(
        pooledUrl,
        directUrl,
        "ration_desk_assessment",
      ),
    ).toBe(true);
  });

  it("rejects URLs for different Neon branches", () => {
    expect(
      isAssessmentDatabaseUrlPair(
        pooledUrl,
        directUrl.replace("ep-assessment.", "ep-other."),
        "ration_desk_assessment",
      ),
    ).toBe(false);
  });

  it("rejects a matching Neon host when either URL targets another database", () => {
    expect(
      isAssessmentDatabaseUrlPair(
        pooledUrl.replace("ration_desk_assessment", "neondb"),
        directUrl,
        "ration_desk_assessment",
      ),
    ).toBe(false);
  });
});
