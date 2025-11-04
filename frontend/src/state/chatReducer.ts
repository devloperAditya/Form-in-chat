/**
 * Chat state reducer
 */
import { Message, FormSpec } from "../lib/types";

export interface ChatState {
  messages: Message[];
  currentForm: FormSpec | null;
  sessionId: string | null;
  isLoading: boolean;
  error: string | null;
}

export type ChatAction =
  | { type: "SET_SESSION"; sessionId: string }
  | { type: "ADD_MESSAGE"; message: Message }
  | { type: "SET_FORM"; form: FormSpec | null }
  | { type: "SET_LOADING"; loading: boolean }
  | { type: "SET_ERROR"; error: string | null }
  | { type: "LOAD_HISTORY"; messages: Message[] }
  | { type: "CLEAR_FORM" };

export function chatReducer(
  state: ChatState,
  action: ChatAction
): ChatState {
  switch (action.type) {
    case "SET_SESSION":
      return { ...state, sessionId: action.sessionId };

    case "ADD_MESSAGE":
      return {
        ...state,
        messages: [...state.messages, action.message],
      };

    case "SET_FORM":
      return { ...state, currentForm: action.form };

    case "SET_LOADING":
      return { ...state, isLoading: action.loading };

    case "SET_ERROR":
      return { ...state, error: action.error };

    case "LOAD_HISTORY":
      return { ...state, messages: action.messages };

    case "CLEAR_FORM":
      return { ...state, currentForm: null };

    default:
      return state;
  }
}

export const initialState: ChatState = {
  messages: [],
  currentForm: null,
  sessionId: null,
  isLoading: false,
  error: null,
};
