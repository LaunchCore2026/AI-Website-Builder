import { useEffect, useState } from "react";

export function useAuthToken() {
  const [token, setToken] = useState<string | undefined>(() => {
    return sessionStorage.getItem("launchcore_token") || undefined;
  });

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlToken = urlParams.get("token");
    if (urlToken) {
      setToken(urlToken);
      sessionStorage.setItem("launchcore_token", urlToken);
      
      // Clean up URL without triggering reload
      urlParams.delete("token");
      const newUrl = window.location.pathname + (urlParams.toString() ? `?${urlParams.toString()}` : "");
      window.history.replaceState({}, "", newUrl);
    }
  }, []);

  return token;
}
