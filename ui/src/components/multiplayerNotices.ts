import {useEffect} from "react";
import {toasts} from "./toastStore";

/** Post a multiplayer action's error or a session-switch warning in the page notification stack. */
export function multiplayerNotice(id: string, title: string, message: string, tone: "error" | "warning" = "error") {
  toasts.post({id, title, message, tone, onDismiss: () => toasts.remove(id)});
}

/** A polled problem appears once, can be dismissed, and clears on recovery. */
export function useMultiplayerNotice(id: string, title: string, message?: string | null) {
  useEffect(() => {
    if (message) multiplayerNotice(id, title, message);
    return () => toasts.remove(id);
  }, [id, title, message]);
}
