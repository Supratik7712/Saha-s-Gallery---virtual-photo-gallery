import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fingerprint, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  beginPasskeySetup,
  finishPasskeySetup,
  listMyPasskeys,
  removePasskey,
} from "@/lib/passkeys.functions";
import {
  describeDevice,
  forgetFingerprintDevice,
  rememberFingerprintDevice,
} from "@/lib/passkey-device";

function friendlyError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "NotAllowedError") {
      return "The fingerprint prompt was cancelled or isn't allowed here. Open the gallery in its own browser tab and try again.";
    }
    if (error.name === "InvalidStateError") return "This device is already set up.";
    return error.message;
  }
  return "Fingerprint setup failed.";
}

/** Curator-only: set up and manage fingerprint sign-in for this account. */
export function PasskeyPanel() {
  const queryClient = useQueryClient();
  const fetchPasskeys = useServerFn(listMyPasskeys);
  const beginSetup = useServerFn(beginPasskeySetup);
  const finishSetup = useServerFn(finishPasskeySetup);
  const remove = useServerFn(removePasskey);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const { data: passkeys } = useQuery({
    queryKey: ["passkeys"],
    queryFn: () => fetchPasskeys(),
  });

  const setupMutation = useMutation({
    mutationFn: async () => {
      const { browserSupportsWebAuthn, startRegistration } = await import(
        "@simplewebauthn/browser"
      );
      if (!browserSupportsWebAuthn()) {
        throw new Error("This browser doesn't support fingerprint sign-in.");
      }
      const { challengeId, optionsJSON } = await beginSetup();
      const response = await startRegistration({ optionsJSON: JSON.parse(optionsJSON) });
      await finishSetup({ data: { challengeId, response, label: describeDevice() } });
    },
    onSuccess: () => {
      rememberFingerprintDevice();
      void queryClient.invalidateQueries({ queryKey: ["passkeys"] });
      toast.success("Fingerprint sign-in is ready on this device");
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      setConfirmingId(null);
      if ((passkeys?.filter((item) => item.worksHere).length ?? 0) <= 1) forgetFingerprintDevice();
      void queryClient.invalidateQueries({ queryKey: ["passkeys"] });
      toast.success("Device removed");
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <section className="mb-10 border border-border/50 p-4 sm:p-6 md:p-10">
      <h2 className="font-mono text-xs uppercase tracking-[0.3em] text-accent">
        Fingerprint sign-in
      </h2>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Open this studio with your device's fingerprint, face or screen lock instead of typing a
        password. Set it up once on each phone or computer you use. Your fingerprint never leaves
        your device.
      </p>

      {passkeys && passkeys.length > 0 ? (
        <ul className="mt-6 divide-y divide-border/50 border-y border-border/50">
          {passkeys.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm text-foreground">{item.label}</p>
                <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                  {item.site} · added {new Date(item.createdAt).toLocaleDateString()}
                  {item.lastUsedAt
                    ? ` · last used ${new Date(item.lastUsedAt).toLocaleDateString()}`
                    : ""}
                </p>
              </div>
              {confirmingId === item.id ? (
                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => removeMutation.mutate(item.id)}
                    disabled={removeMutation.isPending}
                    className="min-h-11 font-mono text-[10px] uppercase tracking-[0.2em] text-destructive"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingId(null)}
                    className="min-h-11 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingId(item.id)}
                  aria-label={`Remove ${item.label}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <button
        type="button"
        onClick={() => setupMutation.mutate()}
        disabled={setupMutation.isPending}
        className="mt-6 flex min-h-11 items-center gap-3 bg-primary px-6 py-3 font-mono text-[10px] uppercase tracking-[0.2em] text-primary-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
      >
        {setupMutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Fingerprint className="h-4 w-4" />
        )}
        Set up fingerprint on this device
      </button>
    </section>
  );
}
