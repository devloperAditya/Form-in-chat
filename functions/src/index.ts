/**
 * Firebase Functions entry point
 * Note: Config validation is done at runtime in the function handlers,
 * not at module load time, to avoid calling params.value() during deployment
 */
import { chatTurn, chatSubmit, chatHistory } from "./routes/chat";

// Export HTTP functions
export const turn = chatTurn;
export const submit = chatSubmit;
export const history = chatHistory;
