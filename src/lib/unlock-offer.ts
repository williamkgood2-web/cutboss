import { create } from "zustand";

/**
 * The unlock offer opens right where the person is standing (Sticks, Sheets, Jobs),
 * on top of their work, instead of sending them to another page.
 */
interface UnlockOfferState {
  open: boolean;
  /** Why the offer came up, in plain words. */
  reason: string | null;
}

export const useUnlockOffer = create<UnlockOfferState>(() => ({ open: false, reason: null }));

export function showUnlockOffer(reason?: string): void {
  useUnlockOffer.setState({ open: true, reason: reason ?? null });
}

export function hideUnlockOffer(): void {
  useUnlockOffer.setState({ open: false });
}
