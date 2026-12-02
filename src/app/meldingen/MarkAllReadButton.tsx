"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button, useToast } from "@/components/ui";
import { markAllReadAction } from "./actions";

export function MarkAllReadButton({ label, pendingLabel, doneLabel }: { label: string; pendingLabel: string; doneLabel: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      pending={pending}
      pendingLabel={pendingLabel}
      onClick={() =>
        start(async () => {
          const res = await markAllReadAction();
          if (res.ok) toast.show(doneLabel);
          router.refresh();
        })
      }
    >
      {label}
    </Button>
  );
}
