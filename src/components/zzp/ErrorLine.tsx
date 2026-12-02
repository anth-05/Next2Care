import { Icon } from "./icons";

/** Inline error under a control or at the top of a dialog (role="alert"; never colour only). */
export function ErrorLine({ message, id }: { message: string | null; id?: string }) {
  if (!message) return null;
  return (
    <p className="zerror" role="alert" id={id}>
      <Icon name="circle-alert" size={16} />
      <span>{message}</span>
    </p>
  );
}
