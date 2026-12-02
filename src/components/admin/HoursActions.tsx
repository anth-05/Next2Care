"use client";

/** "Akkoord" / "Terugsturen" with a note (max 200, hint: no client or health information). B-DBA-8. */
import { useState } from "react";
import { TextArea } from "@/components/ui";
import { translator } from "@/i18n/messages";
import type { Locale } from "@/lib/constants";
import { ActionButton, ConfirmButton } from "./forms";
import type { FormAction } from "./result";

export function HoursActions({ locale, shiftId, approveAction, returnAction }: { locale: Locale; shiftId: string; approveAction: FormAction; returnAction: FormAction }) {
  const t = translator(locale);
  const [note, setNote] = useState("");
  return (
    <div className="adm-btnrow">
      <ActionButton action={approveAction} values={{ shiftId }} label={t("planner.hours.approve")} pendingLabel={t("common.saving")} variant="primary" />
      <ConfirmButton
        action={returnAction}
        values={{ shiftId }}
        trigger={t("planner.hours.return")}
        title={t("planner.hours.return.title")}
        confirmLabel={t("planner.hours.return.submit")}
        confirmVariant="primary"
        backLabel={t("common.back")}
        pendingLabel={t("common.saving")}
        onDone={() => setNote("")}
      >
        <TextArea
          id={`return-${shiftId}`}
          name="note"
          label={t("planner.hours.return.label")}
          hint={`${t("planner.hours.return.hint")} ${t("form.opdracht.notes.counter", { n: note.length })}`}
          maxLength={200}
          required
          rows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </ConfirmButton>
    </div>
  );
}
