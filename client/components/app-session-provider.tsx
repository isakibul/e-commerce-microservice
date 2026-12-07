"use client";

import React, { useEffect } from "react";
import { SessionProvider, signOut, useSession } from "next-auth/react";
import { setClientAccessToken } from "@/lib/api";

function SessionTokenSync() {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.error === "RefreshAccessTokenError") {
      setClientAccessToken(null);
      void signOut({ callbackUrl: "/login" });
      return;
    }

    setClientAccessToken(session?.accessToken ? session.accessToken : null);
  }, [session?.accessToken, session?.error]);

  return null;
}

export function AppSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SessionProvider>
      <SessionTokenSync />
      {children}
    </SessionProvider>
  );
}
