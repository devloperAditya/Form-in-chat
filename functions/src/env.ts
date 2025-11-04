/**
 * Environment configuration for Firebase Functions
 * Uses Firebase Functions params API for type-safe configuration
 * Set these via Firebase secrets or environment variables
 */
import { defineString, defineInt } from "firebase-functions/params";

// AWS Bedrock configuration
const awsAccessKeyIdParam = defineString("AWS_ACCESS_KEY_ID", {
  default: "",
  description: "AWS Access Key ID",
});

const awsSecretAccessKeyParam = defineString("AWS_SECRET_ACCESS_KEY", {
  default: "",
  description: "AWS Secret Access Key",
});

const awsRegionParam = defineString("AWS_REGION", {
  default: "us-east-1",
  description: "AWS Region for Bedrock",
});

const bedrockModelIdParam = defineString("BEDROCK_MODEL_ID", {
  default: "anthropic.claude-3-sonnet-20240229-v1:0",
  description: "AWS Bedrock model ID to use",
});

// Integer parameter
const sessionTtlMinutesParam = defineInt("SESSION_TTL_MINUTES", {
  default: 60,
  description: "Session TTL in minutes",
});

// Boolean parameter for transcript persistence
const persistTranscriptsParam = defineString("PERSIST_TRANSCRIPTS", {
  default: "true",
  description: "Whether to persist transcripts to Firestore",
});

export const config = {
  get awsAccessKeyId() {
    return awsAccessKeyIdParam.value();
  },
  get awsSecretAccessKey() {
    return awsSecretAccessKeyParam.value();
  },
  get awsRegion() {
    return awsRegionParam.value();
  },
  get bedrockModelId() {
    return bedrockModelIdParam.value();
  },
  get sessionTtlMinutes() {
    return sessionTtlMinutesParam.value();
  },
  get persistTranscripts() {
    return persistTranscriptsParam.value() !== "false";
  },
};

let configValidated = false;

/**
 * Validate config at runtime (when function is called)
 * Don't validate at module load time to avoid calling .value() during deployment
 */
export function validateConfig(): void {
  if (configValidated) {
    return;
  }

  const errors: string[] = [];

  try {
    const accessKeyId = config.awsAccessKeyId;
    if (!accessKeyId) {
      errors.push("AWS_ACCESS_KEY_ID is required");
    }
  } catch (error) {
    errors.push("AWS_ACCESS_KEY_ID is required");
  }

  try {
    const secretAccessKey = config.awsSecretAccessKey;
    if (!secretAccessKey) {
      errors.push("AWS_SECRET_ACCESS_KEY is required");
    }
  } catch (error) {
    errors.push("AWS_SECRET_ACCESS_KEY is required");
  }


  if (errors.length > 0) {
    const errorMessage = `Configuration errors: ${errors.join(", ")}`;
    console.error(errorMessage);
    console.error(
      "Please set environment variables using Firebase secrets or defineString/defineSecret parameters."
    );
    throw new Error(errorMessage);
  }

  configValidated = true;
}

/**
 * Validate config and return a user-friendly error message if invalid
 * This can be used in API handlers to return proper error responses
 */
export function validateConfigOrThrow(): void {
  validateConfig();
}

/**
 * Export the secret parameters so they can be referenced in function definitions
 * This allows Firebase Functions to automatically inject secrets
 */
