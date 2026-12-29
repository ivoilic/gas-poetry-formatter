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
 * Docs has no edit trigger, so the panel polls instead. The server commits on the
 * first detection (`"*"`), so a change lands about one poll interval after typing
 * stops; it still re-confirms the write against the authoritative paragraph read
 * before touching the document. Conflicting edits stop the loop.
 */
const COMMIT_IMMEDIATELY = true;
export function useAutoSync({
	active,
	intervalMs = 500,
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
				const commit = COMMIT_IMMEDIATELY ? "*" : (pendingRef.current ?? "");
				const result = await api.autoSync(commit);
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
