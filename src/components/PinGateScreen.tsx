"use client";

import { useRouter } from "next/navigation";
import { PinGate } from "@/components/PinGate";

export function PinGateScreen() {
  const router = useRouter();
  return <PinGate onSuccess={() => router.refresh()} />;
}
