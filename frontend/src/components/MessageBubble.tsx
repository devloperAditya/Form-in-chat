/**
 * MessageBubble component - renders chat messages with professional styling
 */
import { Message, FormSpec } from "../lib/types";
import { FormCard } from "./FormCard";

export interface MessageBubbleProps {
  message: Message;
  form?: FormSpec;
  sessionId: string | null;
  onSubmitSuccess?: (messages: any[]) => void;
}

export function MessageBubble({
  message,
  form,
  sessionId,
  onSubmitSuccess,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";

  if (isSystem) {
    return (
      <div className="flex justify-center my-5 animate-fade-in">
        <span className="text-xs text-purple-800 italic px-5 py-2.5 bg-purple-50/80 backdrop-blur-sm rounded-full font-medium border-2 border-purple-200/50 shadow-sm">
          {message.content}
        </span>
      </div>
    );
  }

  return (
    <>
      <div className={`flex my-6 ${isUser ? "justify-end" : "justify-start"} animate-fade-in`}>
        <div
          className={`max-w-[85%] sm:max-w-[75%] px-6 py-4 shadow-unique transition-all duration-300 ${
            isUser
              ? "bg-gradient-to-br from-purple-600 via-pink-600 to-orange-500 text-white rounded-2xl rounded-tr-sm hover:shadow-unique-lg transform hover:scale-[1.02] relative"
              : "bg-white/90 backdrop-blur-sm text-slate-800 border-2 border-purple-100/50 rounded-2xl rounded-tl-sm hover:border-purple-200 hover:shadow-unique-lg relative"
          }`}
        >
          {/* Decorative corner accent */}
          {isUser && (
            <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-purple-600 rounded-bl-full"></div>
          )}
          {!isUser && (
            <div className="absolute -bottom-1 -left-1 w-4 h-4 bg-purple-100 rounded-br-full"></div>
          )}
          <p className="whitespace-pre-wrap leading-relaxed text-[15px] font-normal relative z-10">
            {message.content}
          </p>
        </div>
      </div>
      {form && sessionId && (
        <div className="my-6 w-full max-w-full px-2 sm:px-4 animate-fade-in">
          <FormCard
            formSpec={form}
            sessionId={sessionId}
            onSubmitSuccess={onSubmitSuccess}
          />
        </div>
      )}
    </>
  );
}
