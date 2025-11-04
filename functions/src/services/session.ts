/**
 * Firestore session store service
 * Manages sessions, messages, and slots with TTL
 */
import { getFirestore } from "./firebase";
import { config } from "../env";
import {
  SessionData,
  SlotData,
  Message,
  MessageRole,
} from "../../../shared/zodTypes";

const db = getFirestore();

/**
 * Creates or retrieves a session
 */
export async function ensureSession(
  sessionId: string,
  userId: string
): Promise<SessionData> {
  const sessionRef = db.collection("sessions").doc(sessionId);
  const sessionSnap = await sessionRef.get();

  if (sessionSnap.exists) {
    const data = sessionSnap.data() as SessionData;
    // Convert Firestore timestamps to Date
    return {
      ...data,
      createdAt: (data.createdAt as any)?.toDate?.() || data.createdAt,
      updatedAt: (data.updatedAt as any)?.toDate?.() || data.updatedAt,
      ttlExpiresAt:
        (data.ttlExpiresAt as any)?.toDate?.() || data.ttlExpiresAt,
    };
  }

  const now = new Date();
  const ttlExpiresAt = new Date(
    now.getTime() + config.sessionTtlMinutes * 60 * 1000
  );

  const newSession: SessionData = {
    userId,
    createdAt: now,
    updatedAt: now,
    ttlExpiresAt,
  };

  await sessionRef.set({
    ...newSession,
    createdAt: new Date(),
    updatedAt: new Date(),
    ttlExpiresAt: new Date(newSession.ttlExpiresAt.getTime() + config.sessionTtlMinutes * 60 * 1000),
  });

  return newSession;
}

/**
 * Updates session updatedAt timestamp
 */
export async function updateSessionTimestamp(
  sessionId: string
): Promise<void> {
  const sessionRef = db.collection("sessions").doc(sessionId);
  await sessionRef.update({
    updatedAt: new Date(),
  });
}

/**
 * Sets session intent and slot summary
 */
export async function updateSessionMetadata(
  sessionId: string,
  intent?: string,
  slotSummary?: Record<string, unknown>
): Promise<void> {
  const sessionRef = db.collection("sessions").doc(sessionId);
  const updates: Record<string, unknown> = {
    updatedAt: new Date(),
  };
  if (intent !== undefined) updates.intent = intent;
  if (slotSummary !== undefined) updates.slotSummary = slotSummary;
  await sessionRef.update(updates);
}

/**
 * Saves a message to the session
 */
export async function saveMessage(
  sessionId: string,
  role: MessageRole,
  content: string
): Promise<string> {
  if (!config.persistTranscripts) {
    return ""; // Skip if transcripts disabled
  }

  const messagesRef = db
    .collection("sessions")
    .doc(sessionId)
    .collection("messages");
  const messageData = {
    role,
    content,
    ts: new Date(),
  };

  const docRef = await messagesRef.add(messageData);
  return docRef.id;
}

/**
 * Retrieves last N messages from session
 */
export async function getMessages(
  sessionId: string,
  limit = 8
): Promise<Message[]> {
  if (!config.persistTranscripts) {
    return [];
  }

  const messagesRef = db
    .collection("sessions")
    .doc(sessionId)
    .collection("messages")
    .orderBy("ts", "desc")
    .limit(limit);

  const snapshot = await messagesRef.get();
  const messages: Message[] = [];

  snapshot.forEach((doc) => {
    const data = doc.data();
    messages.push({
      role: data.role as MessageRole,
      content: data.content,
      ts: data.ts as unknown as Date,
    });
  });

  // Reverse to get chronological order
  return messages.reverse();
}

/**
 * Upserts a slot value
 */
export async function upsertSlot(
  sessionId: string,
  slot: SlotData
): Promise<void> {
  const slotsRef = db
    .collection("sessions")
    .doc(sessionId)
    .collection("slots")
    .doc(slot.name);

  await slotsRef.set({
    name: slot.name,
    type: slot.type,
    value: slot.value,
    confidence: slot.confidence,
    ts: slot.ts,
  });
}

/**
 * Retrieves all slots for a session
 */
export async function getSlots(sessionId: string): Promise<SlotData[]> {
  const slotsRef = db
    .collection("sessions")
    .doc(sessionId)
    .collection("slots");

  const snapshot = await slotsRef.get();
  const slots: SlotData[] = [];

  snapshot.forEach((doc) => {
    const data = doc.data();
    slots.push({
      name: data.name,
      type: data.type,
      value: data.value,
      confidence: data.confidence,
      ts: data.ts as unknown as Date,
    });
  });

  return slots;
}

/**
 * Retrieves session history (messages + slots)
 */
export async function getSessionHistory(sessionId: string): Promise<{
  messages: Message[];
  slots: SlotData[];
}> {
  const [messages, slots] = await Promise.all([
    getMessages(sessionId),
    getSlots(sessionId),
  ]);

  return { messages, slots };
}
