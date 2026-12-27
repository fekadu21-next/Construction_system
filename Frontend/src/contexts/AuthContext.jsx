import { createContext, useContext, useState, useEffect } from "react";
import { authService } from "../services/authService.js";

const AuthContext = createContext(null);
let checkAuthInFlight = null;

function isSameUser(a, b) {
  return (
    a?.id === b?.id &&
    a?.role === b?.role &&
    a?.fullName === b?.fullName &&
    a?.email === b?.email &&
    a?.profilePhotoUrl === b?.profilePhotoUrl
  );
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => {
    // If we have an accessToken and a cached user, we can render immediately without blocking
    const token = localStorage.getItem("accessToken");
    const stored = localStorage.getItem("user");
    return !(token && stored);
  });
  const [error, setError] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    const stored = localStorage.getItem("user");
    // With a cached session we render immediately; the first API request validates
    // the token (and triggers a single refresh on 401). Calling /api/auth/me on
    // every mount doubled requests and recreated the user object, causing
    // NotificationProvider and ProjectProvider to re-run all their fetches.
    if (token && stored) return;
    checkAuth();
  }, []);

  const checkAuth = async () => {
    if (checkAuthInFlight) return checkAuthInFlight;

    checkAuthInFlight = (async () => {
      try {
        const token = localStorage.getItem("accessToken");
        if (!token) {
          setLoading(false);
          setUser(null);
          return;
        }

        const userData = await authService.getCurrentUser();
        if (userData) {
          setUser((prev) => {
            if (isSameUser(prev, userData)) return prev;
            localStorage.setItem("user", JSON.stringify(userData));
            return userData;
          });
        }
      } catch (err) {
        // Only clear session if explicitly unauthenticated (401)
        if (err.response?.status === 401 || err.message?.includes("User not found") || err.message?.includes("inactive")) {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("user");
          setUser(null);
        }
      } finally {
        setLoading(false);
      }
    })().finally(() => {
      checkAuthInFlight = null;
    });

    return checkAuthInFlight;
  };

  const login = async (email, password) => {
    try {
      setError(null);
      const result = await authService.login(email, password);
      if (result.success) {
        setUser(result.user);
        if (result.user) {
          localStorage.setItem("user", JSON.stringify(result.user));
        }
        return { success: true, user: result.user };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (err) {
      const message = err.message || "Login failed";
      setError(message);
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      setUser(null);
      localStorage.removeItem("accessToken");
      localStorage.removeItem("user");
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      setError(null);
      const result = await authService.changePassword(currentPassword, newPassword);
      if (result.success) {
        return { success: true, message: result.message };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (err) {
      const message = err.message || "Password change failed";
      setError(message);
      return { success: false, error: message };
    }
  };

  const forgotPassword = async (email) => {
    try {
      setError(null);
      const result = await authService.forgotPassword(email);
      if (result.success) {
        return { success: true, message: result.message, data: result.data };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (err) {
      const message = err.message || "Password reset request failed";
      setError(message);
      return { success: false, error: message };
    }
  };

  const resetPassword = async (token, newPassword) => {
    try {
      setError(null);
      const result = await authService.resetPassword(token, newPassword);
      if (result.success) {
        return { success: true, message: result.message };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (err) {
      const message = err.message || "Password reset failed";
      setError(message);
      return { success: false, error: message };
    }
  };

  const verifyEmail = async (token) => {
    try {
      setError(null);
      const result = await authService.verifyEmail(token);
      if (result.success) {
        return { success: true, message: result.message };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (err) {
      const message = err.message || "Email verification failed";
      setError(message);
      return { success: false, error: message };
    }
  };

  const resendVerificationEmail = async (email) => {
    try {
      setError(null);
      const result = await authService.resendVerificationEmail(email);
      if (result.success) {
        return { success: true, message: result.message };
      } else {
        setError(result.error);
        return { success: false, error: result.error };
      }
    } catch (err) {
      const message = err.message || "Resend verification failed";
      setError(message);
      return { success: false, error: message };
    }
  };

  const updateUserData = (updatedData) => {
    setUser((prev) => {
      const next = prev ? { ...prev, ...updatedData } : updatedData;
      if (next) {
        localStorage.setItem("user", JSON.stringify(next));
      }
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        logout,
        changePassword,
        forgotPassword,
        resetPassword,
        verifyEmail,
        resendVerificationEmail,
        checkAuth,
        updateUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
