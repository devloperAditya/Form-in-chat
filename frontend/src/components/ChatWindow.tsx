/**
 * ChatWindow component - main chat interface
 */
import { useEffect, useRef, useState } from "react";
import { chatTurn, getChatHistory } from "../lib/api";
import { MessageBubble } from "./MessageBubble";
import { Message, FormSpec } from "../lib/types";

export interface ChatWindowProps {
  sessionId: string | null;
  onSessionChange?: (sessionId: string) => void;
}

export function ChatWindow({ sessionId, onSessionChange }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentForm, setCurrentForm] = useState<FormSpec | null>(null);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(sessionId);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (currentSessionId) {
      loadHistory();
    }
  }, [currentSessionId]);

  const loadHistory = async () => {
    if (!currentSessionId) return;
    try {
      const history = await getChatHistory(currentSessionId);
      setMessages(history.messages);
    } catch (error) {
      console.error("Failed to load history:", error);
    }
  };

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, currentForm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const userMessage: Message = {
      role: "user",
      content: inputValue.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      const response = await chatTurn({
        message: userMessage.content,
        sessionId: currentSessionId || undefined,
      });

      const newSessionId = response.sessionId || currentSessionId;
      if (newSessionId && newSessionId !== currentSessionId) {
        setCurrentSessionId(newSessionId);
        onSessionChange?.(newSessionId);
      }

      setMessages((prev) => [...prev, ...response.messages]);
      setCurrentForm(response.form?.spec || null);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I encountered an error. Please try again.",
        },
      ]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleFormSubmitSuccess = (newMessages: Message[]) => {
    setMessages((prev) => [...prev, ...newMessages]);
    setCurrentForm(null);
  };

  return (
    <div className="flex flex-col h-full relative z-0">
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scrollbar relative">
        {messages.length === 0 && (
          <div className="text-center mt-20 max-w-2xl mx-auto animate-fade-in relative">
            <div className="mb-10 relative">
              <div className="inline-flex items-center justify-center w-24 h-24 bg-gradient-to-br from-purple-600 via-pink-600 to-orange-500 rounded-3xl shadow-unique-xl mb-6 transform hover:scale-110 hover:rotate-6 transition-all duration-500 animate-float relative">
                <div className="absolute inset-0 bg-gradient-to-br from-white/30 to-transparent rounded-3xl"></div>
                <svg className="w-12 h-12 text-white relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              {/* Decorative elements */}
              <div className="absolute -top-4 -right-4 w-16 h-16 bg-purple-400/20 rounded-full blur-xl"></div>
              <div className="absolute -bottom-4 -left-4 w-20 h-20 bg-orange-400/20 rounded-full blur-xl"></div>
            </div>
            <h2 className="text-3xl font-bold text-gradient mb-4 tracking-tight">Let's start something amazing</h2>
            <p className="text-lg text-purple-800 leading-relaxed mb-8 max-w-xl mx-auto">
              Just tell me what you need, and I'll create the perfect form for you. No templates, no limits.
            </p>
            <div className="inline-flex items-center gap-3 px-6 py-3 bg-white/60 backdrop-blur-sm border-2 border-purple-200/50 rounded-2xl shadow-unique mb-6">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <span className="text-sm font-semibold text-purple-700">Try: &quot;Plan a trip to New York, March 1-5, $2000 budget&quot;</span>
            </div>
          </div>
        )}
        {messages.map((message, index) => {
          // Only show form on the last assistant message if form exists
          const isLastMessage = index === messages.length - 1;
          const isAssistant = message.role === "assistant";
          const form = isLastMessage && isAssistant && currentForm ? currentForm : undefined;
          return (
            <MessageBubble
              key={index}
              message={message}
              form={form}
              sessionId={currentSessionId}
              onSubmitSuccess={handleFormSubmitSuccess} 
            />
          );
        })}
        {isLoading && (
          <div className="flex justify-start my-5 animate-fade-in">
            <div className="bg-white/80 backdrop-blur-sm border-2 border-purple-200/50 rounded-2xl px-6 py-4 shadow-unique hover:shadow-unique-lg transition-all duration-300">
              <div className="flex items-center space-x-3">
                <div className="flex space-x-2">
                  <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-3 h-3 bg-pink-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-3 h-3 bg-orange-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <span className="text-purple-700 text-sm font-semibold">Crafting your form...</span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="relative border-t-2 border-purple-200/50 bg-white/70 backdrop-blur-md p-4 sm:p-6 shadow-unique-lg z-10"
      >
        <div className="flex gap-3 max-w-4xl mx-auto">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Tell me what you need..."
            disabled={isLoading}
            className="input-unique flex-1 px-5 py-4 rounded-2xl focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed text-base placeholder:text-purple-500"
            aria-label="Chat input"
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            className="btn-primary px-8 py-4 text-white rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-base disabled:transform-none disabled:hover:shadow-none"
            aria-label="Send message"
          >
            <span className="flex items-center">
              {isLoading ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Sending...
                </>
              ) : (
                <>
                  Send
                  <svg className="ml-2 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </>
              )}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
