import { useEffect, useRef, useState } from "react";

import { ApiError, api } from "./gas-api";

type AutoSyncOptions = {
	active: boolean;
	intervalMs?: number;
	onApplied?: (count: number) => void;
	onConflict?: () => void;
	onError?: (message: string) => void;
};

/**
 * Polls the document for linked-line changes while the panel is idle.
 *
 * Docs has no edit trigger, so the panel polls instead. A change is only applied
 * after the same fingerprint is seen on two consecutive polls, which keeps the
 * formatter from writing while the poet is mid-keystroke. Conflicting edits stop
 * the loop and are handed back to the panel for a decision.
 */
export function useAutoSync({
	active,
	intervalMs = 1000,
	onApplied,
	onConflict,
	onError,
}: AutoSyncOptions) {
	const [enabled, setEnabled] = useState(true);
	const pendingRef = useRef<string | null>(null);
	const busyRef = useRef(false);

	useEffect(() => {
		if (!enabled || !active) {
			pendingRef.current = null;
			return;
		}

		let cancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		const schedule = () => {
			if (cancelled) return;
			timer = setTimeout(tick, intervalMs);
		};

		const tick = async () => {
			if (cancelled || busyRef.current) return;
			if (
				typeof document !== "undefined" &&
				document.visibilityState !== "visible"
			) {
				schedule();
				return;
			}

			busyRef.current = true;
			let stop = false;
			try {
				const result = await api.autoSync(pendingRef.current ?? "");
				if (cancelled) return;

				if (result.status === "conflicts") {
					pendingRef.current = null;
					stop = true;
					onConflict?.();
				} else if (result.status === "incomplete") {
					// Mid-edit empty line or a transient layout: keep waiting.
					pendingRef.current = null;
				} else if (result.status === "pending") {
					pendingRef.current = result.fingerprint;
				} else {
					pendingRef.current = null;
					if (result.status === "applied") {
						onApplied?.(result.applied);
					}
				}
			} catch (error) {
				const code = error instanceof ApiError ? error.code : "INTERNAL";
				if (code !== "BUSY") {
					stop = true;
					onError?.(error instanceof Error ? error.message : String(error));
				}
			} finally {
				busyRef.current = false;
				if (!stop) schedule();
			}
		};

		schedule();
		return () => {
			cancelled = true;
			if (timer) clearTimeout(timer);
		};
	}, [enabled, active, intervalMs, onApplied, onConflict, onError]);

	return { enabled, setEnabled };
}
