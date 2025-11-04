/**
 * Main App component
 */
import { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { PrivateRoute } from "./components/PrivateRoute";
import { Login } from "./components/auth/Login";
import { Signup } from "./components/auth/Signup";
import { ChatWindow } from "./components/ChatWindow";
import "./styles/index.css";

function AppContent() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const { currentUser, logout } = useAuth();

  // Load sessionId from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("sessionId");
    if (saved) {
      setSessionId(saved);
    }
  }, []);

  const handleSessionChange = (newSessionId: string) => {
    setSessionId(newSessionId);
    localStorage.setItem("sessionId", newSessionId);
  };

  const handleLogout = async () => {
    try {
      await logout();
      localStorage.removeItem("sessionId");
      setSessionId(null);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <div className="h-screen flex flex-col bg-gradient-to-br from-slate-50 via-purple-50/30 to-orange-50/20 relative overflow-hidden">
              {/* Decorative background elements */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-40 -right-40 w-80 h-80 bg-purple-300/20 rounded-full blur-3xl animate-float"></div>
                <div className="absolute top-1/2 -left-40 w-96 h-96 bg-orange-300/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }}></div>
                <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-pink-300/20 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }}></div>
              </div>
              
              <header className="relative bg-white/70 backdrop-blur-md border-b border-purple-200/50 px-6 py-5 shadow-unique z-10">
                <div className="max-w-7xl mx-auto">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="relative flex items-center justify-center w-14 h-14 bg-gradient-to-br from-purple-600 via-pink-600 to-orange-500 rounded-2xl shadow-unique-lg transform hover:scale-105 hover:rotate-3 transition-all duration-300 animate-pulse-glow">
                        <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded-2xl"></div>
                        <svg className="w-7 h-7 text-white relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <div>
                        <h1 className="text-2xl font-bold text-gradient tracking-tight">Form-in-Chat</h1>
                        <p className="text-sm text-purple-800 font-medium mt-1 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse"></span>
                          Conversational forms that adapt to you
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-purple-900">{currentUser?.displayName || currentUser?.email}</p>
                        <p className="text-xs text-purple-700">Signed in</p>
                      </div>
                      <button
                        onClick={handleLogout}
                        className="px-4 py-2 bg-white/80 backdrop-blur-sm text-purple-700 rounded-xl border-2 border-purple-200 hover:border-purple-300 hover:bg-white focus-ring font-medium text-sm transition-all duration-200 shadow-sm hover:shadow-unique"
                      >
                        Sign Out
                      </button>
                    </div>
                  </div>
                </div>
              </header>
              <main className="flex-1 overflow-hidden">
                <ChatWindow
                  sessionId={sessionId}
                  onSessionChange={handleSessionChange}
                />
              </main>
            </div>
          </PrivateRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
