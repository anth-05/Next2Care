"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { approveHoursAction, returnHoursAction } from "@/app/planner/actions";
import { Button, Dialog, TextArea, useToast } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { Locale } from "@/lib/constants";

/** "Akkoord" (primary) and "Terugsturen" (dialog with a required note, max 200, B-DBA-8). */
export function HoursActions({ shiftId, locale, summary }: { shiftId: string; locale: Locale; summary: string }) {
  const t = useMemo(() => translator(locale), [locale]);
  const router = useRouter();
  const toast = useToast();
  const [approving, startApprove] = useTransition();
  const [returning, startReturn] = useTransition();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const busy = approving || returning;
  const errId = `hours-${shiftId}-error`;

  const approve = () =>
    startApprove(async () => {
      setRowError(null);
      const res = await approveHoursAction(shiftId);
      if (!res.ok) return setRowError(t(res.messageKey, res.params));
      toast.show(t("toast.hoursApproved"));
      router.refresh();
    });

  const sendBack = () => {
    if (!note.trim()) {
      setNoteError(t("planner.hours.return.error"));
      document.getElementById(`return-${shiftId}`)?.focus();
      return;
    }
    startReturn(async () => {
      const res = await returnHoursAction(shiftId, note.trim());
      if (!res.ok) return setNoteError(t(res.fields?.note ?? res.messageKey, res.params));
      setOpen(false);
      setNote("");
      toast.show(t("toast.hoursReturned"));
      router.refresh();
    });
  };

  return (
    <div className="hours-actions">
      <div className="row-actions">
        <Button onClick={approve} pending={approving} pendingLabel={t("common.saving")} disabled={busy} aria-describedby={rowError ? errId : undefined}>
          {t("planner.hours.approve")}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(true)} disabled={busy}>
          {t("planner.hours.return")}
        </Button>
      </div>
      {rowError ? (
        <p className="field__error" id={errId} role="alert">
          <span aria-hidden="true">!</span>
          <span>{rowError}</span>
        </p>
      ) : null}
      <Dialog
        open={open}
        onClose={() => !returning && setOpen(false)}
        title={t("planner.hours.return.title")}
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={returning}>
              {t("common.back")}
            </Button>
            <Button onClick={sendBack} pending={returning} pendingLabel={t("common.saving")}>
              {t("planner.hours.return.submit")}
            </Button>
          </>
        }
      >
        <p className="mono">{summary}</p>
        <TextArea
          id={`return-${shiftId}`}
          label={t("planner.hours.return.label")}
          hint={
            <>
              {t("planner.hours.return.hint")} <span className="mono">{t("form.opdracht.notes.counter", { n: note.length })}</span>
            </>
          }
          maxLength={200}
          rows={3}
          value={note}
          onChange={(e) => {
            setNote(e.target.value.slice(0, 200));
            setNoteError(null);
          }}
          error={noteError}
          required
          data-autofocus
        />
      </Dialog>
    </div>
  );
}
