"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") router.replace("/auth/signin");
  }, [status, router]);

  if (status !== "authenticated") return null;
  return children;
}

export function RequireFamily({ children }: { children: ReactNode }) {
  const { data, status } = useSession();
  const router = useRouter();
  const familyId = data?.familyId ?? null;

  useEffect(() => {
    if (status === "authenticated" && !familyId) router.replace("/family");
  }, [status, familyId, router]);

  if (status !== "authenticated" || !familyId) return null;
  return children;
}

export function RequireSuperAdmin({ children }: { children: ReactNode }) {
  const { data, status } = useSession();
  const router = useRouter();
  const allowed = data?.platformRole === "super-admin";

  useEffect(() => {
    if (status === "authenticated" && !allowed) router.replace("/family");
  }, [status, allowed, router]);

  if (status !== "authenticated" || !allowed) return null;
  return children;
}

export function RequireNoFamily({ children }: { children: ReactNode }) {
  const { data, status } = useSession();
  const router = useRouter();
  const familyId = data?.familyId ?? null;

  useEffect(() => {
    if (status === "authenticated" && familyId) router.replace("/family");
  }, [status, familyId, router]);

  if (status !== "authenticated" || familyId) return null;
  return children;
}
