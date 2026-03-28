import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@workspace/replit-auth-web";
import { useGetCurrentUser } from "@workspace/api-client-react";

export function useAuthGuard(requireRole: boolean = false) {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [, setLocation] = useLocation();
  
  const { data: userProfile, isLoading: isProfileLoading } = useGetCurrentUser({
    query: {
      enabled: isAuthenticated,
      retry: false,
    },
  });

  const isLoading = isAuthLoading || (isAuthenticated && isProfileLoading);

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      setLocation("/");
      return;
    }

    if (isAuthenticated && !isProfileLoading) {
      if (requireRole && !userProfile?.role) {
        setLocation("/role-select");
      } else if (!requireRole && userProfile?.role) {
        // If they hit a non-role required route but have a role (like hitting root while logged in)
        // Note: We don't auto-redirect everywhere, only if they are on auth entry points. 
        // This logic is mostly consumed by specific pages.
      }
    }
  }, [isAuthenticated, isLoading, isProfileLoading, userProfile, requireRole, setLocation]);

  return {
    isAuthenticated,
    isLoading,
    userProfile,
  };
}
