/**
 * Common Firebase service
 * Centralized Firebase Admin initialization and service access
 * 
 * IMPORTANT: FIREBASE_AUTH_EMULATOR_HOST must be set BEFORE importing firebase-admin
 * The Firebase Functions emulator should set this automatically, but we ensure it's set here too
 */
import * as admin from "firebase-admin";
import * as path from "path";
import * as fs from "fs";

// CRITICAL: Set FIREBASE_AUTH_EMULATOR_HOST BEFORE Admin SDK initialization
// This must happen before any admin.* calls
// The Firebase Functions emulator sets FUNCTIONS_EMULATOR=true
// We need to ensure FIREBASE_AUTH_EMULATOR_HOST is set to match
if (process.env.FUNCTIONS_EMULATOR === "true") {
  // Always set it explicitly when running in emulator
  // This ensures Admin SDK uses emulator for token verification
  process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
  console.log("✓ Emulator mode - FIREBASE_AUTH_EMULATOR_HOST set to:", process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

// Check if running in emulator mode
const isEmulator =
  process.env.FUNCTIONS_EMULATOR === "true" ||
  process.env.FIREBASE_AUTH_EMULATOR_HOST;

if (isEmulator) {
  console.log("✓ Emulator mode configuration:");
  console.log("  - FUNCTIONS_EMULATOR:", process.env.FUNCTIONS_EMULATOR);
  console.log("  - FIREBASE_AUTH_EMULATOR_HOST:", process.env.FIREBASE_AUTH_EMULATOR_HOST);
  console.log("  - GCLOUD_PROJECT:", process.env.GCLOUD_PROJECT);
}

// Initialize Firebase Admin if not already initialized
if (!admin.apps.length) {
  if (isEmulator) {
    // Use default initialization for emulator (no credentials needed)
    // The emulator will handle authentication internally
    try {
      admin.initializeApp({
        projectId: process.env.GCLOUD_PROJECT || "demo-project",
      });
      
      console.log("Firebase Admin initialized for emulator mode");
      console.log("Auth emulator host:", process.env.FIREBASE_AUTH_EMULATOR_HOST);
    } catch (error: unknown) {
      // If already initialized, that's fine
      if (!admin.apps.length) {
        console.warn(
          "Firebase Admin emulator initialization issue:",
          error instanceof Error ? error.message : String(error)
        );
      }
    }
  } else {
    // Production or local with service account
    try {
      // Try to use service account credentials if available (for local development)
      const serviceAccountPath = path.join(
        __dirname,
        "../../forminchat-firebase-adminsdk-fbsvc-10f1b8218e.json"
      );

      // Use fs.readFileSync for synchronous file reading
      if (fs.existsSync(serviceAccountPath)) {
        const serviceAccount = JSON.parse(
          fs.readFileSync(serviceAccountPath, "utf8")
        );

        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
        console.log(
          "Firebase Admin initialized with service account credentials"
        );
      } else {
        // Service account file not found, use default initialization
        admin.initializeApp();
        console.log("Firebase Admin initialized with default credentials");
      }
    } catch (error: unknown) {
      console.error(
        "Service account initialization failed:",
        error instanceof Error ? error.message : String(error) || "Unknown error"
      );
      // Fallback to default initialization for Firebase Functions environment
      try {
        admin.initializeApp();
        console.log("Firebase Admin initialized with default credentials");
      } catch (fallbackError: unknown) {
        console.error(
          "Default Firebase initialization also failed:",
          fallbackError instanceof Error
            ? fallbackError.message
            : String(fallbackError)
        );
        throw fallbackError;
      }
    }
  }
}

/**
 * Get Firestore database instance
 */
export function getFirestore(): admin.firestore.Firestore {
  return admin.firestore();
}

/**
 * Get Firebase Admin instance
 */
export function getAdmin(): typeof admin {
  return admin;
}

/**
 * Get Firebase Auth instance
 */
export function getAuth(): admin.auth.Auth {
  return admin.auth();
}

/**
 * Verify Firebase ID token from Authorization header
 * Returns decoded token or null if invalid
 * Handles both production and emulator tokens
 */
export async function verifyAuthToken(authHeader: string | undefined): Promise<{ uid: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.split("Bearer ")[1];
  
  // Check if running in emulator mode
  const isEmulator =
    process.env.FUNCTIONS_EMULATOR === "true" ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST;
  
  try {
    if (isEmulator) {
      // CRITICAL: In emulator mode, Admin SDK must use emulator for token verification
      // The emulator issues unsigned tokens that can only be verified by the emulator
      // When FIREBASE_AUTH_EMULATOR_HOST is set, Admin SDK should automatically use it
      // But we need to ensure it's set correctly before this point
      
      // Double-check emulator host is set (should already be set at module load)
      if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
        console.error("ERROR: FIREBASE_AUTH_EMULATOR_HOST not set in verifyAuthToken!");
        process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
      }
      
      // Verify token - Admin SDK will use emulator when FIREBASE_AUTH_EMULATOR_HOST is set
      // Use checkRevoked: false for emulator (emulator doesn't track revocation)
      const decodedToken = await admin.auth().verifyIdToken(token, false);
      console.log("✓ Emulator token verified successfully for user:", decodedToken.uid);
      return {
        uid: decodedToken.uid,
        email: decodedToken.email,
      };
    } else {
      // Production mode - full token verification
      const decodedToken = await admin.auth().verifyIdToken(token);
      return {
        uid: decodedToken.uid,
        email: decodedToken.email,
      };
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("Token verification failed:", errorMessage);
    
    // In emulator mode, log more details for debugging
    if (isEmulator) {
      console.error("Emulator token verification details:", {
        tokenLength: token.length,
        tokenPrefix: token.substring(0, 20),
        authEmulatorHost: process.env.FIREBASE_AUTH_EMULATOR_HOST,
        functionsEmulator: process.env.FUNCTIONS_EMULATOR,
        projectId: process.env.GCLOUD_PROJECT,
      });
    }
    
    return null;
  }
}


