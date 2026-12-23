import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const responseSchema = z.looseObject({
  id: z.string().min(1).max(1024),
  rawId: z.string().min(1).max(1024),
  type: z.literal("public-key"),
  response: z.looseObject({ clientDataJSON: z.string().min(1) }),
});

/** Public: begins a fingerprint sign-in. Reveals nothing about any account. */
export const beginPasskeyLogin = createServerFn({ method: "POST" }).handler(async () => {
  const { requireRelyingParty, startLogin } = await import("./passkeys.server");
  const { challengeId, options } = await startLogin(requireRelyingParty(getRequestHeader("origin")));
  return { challengeId, optionsJSON: JSON.stringify(options) };
});

/** Public: the signed fingerprint check is the proof of identity. */
export const finishPasskeyLogin = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ challengeId: z.uuid(), response: responseSchema }).parse(input),
  )
  .handler(async ({ data }) => {
    const { requireRelyingParty, finishLogin } = await import("./passkeys.server");
    const tokenHash = await finishLogin(
      requireRelyingParty(getRequestHeader("origin")),
      data.challengeId,
      data.response as unknown as AuthenticationResponseJSON,
    );
    return { tokenHash };
  });

export const listMyPasskeys = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { listPasskeys } = await import("./passkeys.server");
    const { resolveRelyingParty } = await import("./passkey-origin");
    const referer = getRequestHeader("referer");
    const rp = resolveRelyingParty(getRequestHeader("origin") ?? referer);
    return listPasskeys(context.userId, rp?.rpID ?? "");
  });

export const beginPasskeySetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireRelyingParty, startRegistration } = await import("./passkeys.server");
    const email = typeof context.claims["email"] === "string" ? context.claims["email"] : null;
    const { challengeId, options } = await startRegistration(
      context.userId,
      email,
      requireRelyingParty(getRequestHeader("origin")),
    );
    return { challengeId, optionsJSON: JSON.stringify(options) };
  });

export const finishPasskeySetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        challengeId: z.uuid(),
        response: responseSchema,
        label: z.string().trim().min(1).max(60),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { requireRelyingParty, finishRegistration } = await import("./passkeys.server");
    await finishRegistration(
      context.userId,
      requireRelyingParty(getRequestHeader("origin")),
      data.challengeId,
      data.response as unknown as RegistrationResponseJSON,
      data.label,
    );
    return { ok: true };
  });

export const removePasskey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { deletePasskey } = await import("./passkeys.server");
    await deletePasskey(context.userId, data.id);
    return { ok: true };
  });
