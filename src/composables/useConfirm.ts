import { ref } from "vue";

export type ConfirmVariant = "primary" | "error" | "warning";

export interface ConfirmRequest {
  message: string;
  title?: string;
  items?: string[];
  confirmLabel: string;
  cancelLabel: string;
  variant: ConfirmVariant;
  /** A third, destructive choice shown on the left (ask() only). */
  discardLabel?: string;
  /** Tacet Forge: set by `choose`: one button per choice instead of the confirm button. */
  choices?: ChooseOption[];
}

/** Tacet Forge: one button of a `choose` dialog. */
export interface ChooseOption<T extends string = string> {
  value: T;
  label: string;
  variant?: ConfirmVariant;
}

export interface ConfirmOptions {
  title?: string;
  items?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  discardLabel?: string;
}

/** What ask() resolves to. Dismissing the dialog (Escape, backdrop) is "cancel". */
export type ConfirmChoice = "confirm" | "cancel" | "discard";

export const confirmButtonClasses: Record<ConfirmVariant, string> = {
  primary: "btn btn-primary",
  error: "btn btn-error",
  warning: "btn btn-warning",
};

const confirmRequest = ref<ConfirmRequest | null>(null);
// What settle() was given: true/false from confirm/cancel, "discard", or a
// `choose` value. Each opener maps it to its own result; a new dialog settles
// the previous one with `false` (cancel / null).
let resolveFn: ((value: boolean | string) => void) | null = null;

export function useConfirm() {
  /** Like confirm(), with an optional discardLabel third choice. */
  function ask(message: string, options: ConfirmOptions = {}): Promise<ConfirmChoice> {
    return new Promise((resolve) => {
      if (resolveFn) {
        resolveFn(false);
      }

      resolveFn = (value) => resolve(value === "discard" ? "discard" : value === true ? "confirm" : "cancel");
      confirmRequest.value = {
        message,
        title: options.title,
        items: options.items,
        confirmLabel: options.confirmLabel ?? "Confirm",
        cancelLabel: options.cancelLabel ?? "Cancel",
        variant: options.variant ?? "primary",
        discardLabel: options.discardLabel,
      };
    });
  }

  async function confirm(message: string, options: ConfirmOptions = {}): Promise<boolean> {
    return (await ask(message, { ...options, discardLabel: undefined })) === "confirm";
  }

  /**
   * Tacet Forge: asks the user to pick one of several actions. Resolves with
   * the chosen value, or null when the dialog is cancelled or dismissed.
   */
  function choose<T extends string>(
    message: string,
    options: Omit<ConfirmOptions, "confirmLabel" | "variant" | "discardLabel"> & { choices: ChooseOption<T>[] },
  ): Promise<T | null> {
    return new Promise((resolve) => {
      if (resolveFn) {
        resolveFn(false);
      }

      resolveFn = (value) => resolve(typeof value === "string" && value !== "discard" ? (value as T) : null);
      confirmRequest.value = {
        message,
        title: options.title,
        items: options.items,
        confirmLabel: "",
        cancelLabel: options.cancelLabel ?? "Cancel",
        variant: "primary",
        choices: options.choices,
      };
    });
  }

  function settle(result: boolean | string) {
    const resolve = resolveFn;
    resolveFn = null;
    confirmRequest.value = null;
    resolve?.(result);
  }

  return { confirmRequest, confirm, ask, choose, settle };
}
