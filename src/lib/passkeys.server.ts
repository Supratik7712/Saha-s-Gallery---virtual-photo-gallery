import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { resolveRelyingParty, type RelyingParty } from "./passkey-origin";

const RP_NAME = "Saha's Gallery";

export function requireRelyingParty(originHeader: string | null | undefined): RelyingParty {
  const rp = resolveRelyingParty(originHeader);
  if (!rp) throw new Error("Fingerprint sign-in is not available from this address.");
  return rp;
}

async function isAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data != null;
}

async function saveChallenge(
  challenge: string,
  purpose: "register" | "login",
  rpID: string,
  userId: string | null,
): Promise<string> {
  // Clear out stale challenges so the table never grows.
  await supabaseAdmin.from("passkey_challenges").delete().lt("expires_at", new Date().toISOString());
  const { data, error } = await supabaseAdmin
    .from("passkey_challenges")
    .insert({ challenge, purpose, rp_id: rpID, user_id: userId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

/** Reads a challenge once: it is deleted whether or not the check then passes. */
async function consumeChallenge(id: string, purpose: "register" | "login", rpID: string) {
  const { data, error } = await supabaseAdmin
    .from("passkey_challenges")
    .delete()
    .eq("id", id)
    .eq("purpose", purpose)
    .eq("rp_id", rpID)
    .select("challenge,user_id,expires_at")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data || new Date(data.expires_at).getTime() < Date.now()) {
    throw new Error("That attempt expired. Please try again.");
  }
  return data;
}

type Transports = NonNullable<RegistrationResponseJSON["response"]["transports"]>;

function toTransports(values: string[]): Transports {
  return values as Transports;
}

export async function listPasskeys(userId: string, rpID: string) {
  const { data, error } = await supabaseAdmin
    .from("curator_passkeys")
    .select("id,label,rp_id,created_at,last_used_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    label: row.label,
    site: row.rp_id,
    worksHere: row.rp_id === rpID,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
  }));
}

export async function deletePasskey(userId: string, id: string) {
  const { error } = await supabaseAdmin
    .from("curator_passkeys")
    .delete()
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function startRegistration(userId: string, email: string | null, rp: RelyingParty) {
  if (!(await isAdmin(userId))) throw new Error("Forbidden: admin role required");
  const { data: existing, error } = await supabaseAdmin
    .from("curator_passkeys")
    .select("credential_id,transports")
    .eq("user_id", userId)
    .eq("rp_id", rp.rpID);
  if (error) throw new Error(error.message);

  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID: rp.rpID,
    userName: email ?? "curator",
    userDisplayName: "Gallery curator",
    userID: new TextEncoder().encode(userId),
    attestationType: "none",
    excludeCredentials: (existing ?? []).map((row) => ({
      id: row.credential_id,
      transports: toTransports(row.transports),
    })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  const challengeId = await saveChallenge(options.challenge, "register", rp.rpID, userId);
  return { challengeId, options };
}

export async function finishRegistration(
  userId: string,
  rp: RelyingParty,
  challengeId: string,
  response: RegistrationResponseJSON,
  label: string,
) {
  if (!(await isAdmin(userId))) throw new Error("Forbidden: admin role required");
  const stored = await consumeChallenge(challengeId, "register", rp.rpID);
  if (stored.user_id !== userId) throw new Error("That attempt expired. Please try again.");

  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge: stored.challenge,
    expectedOrigin: rp.origin,
    expectedRPID: rp.rpID,
    requireUserVerification: true,
  });
  if (!result.verified || !result.registrationInfo) {
    throw new Error("The fingerprint check could not be confirmed.");
  }
  const { credential } = result.registrationInfo;
  const { error } = await supabaseAdmin.from("curator_passkeys").insert({
    user_id: userId,
    credential_id: credential.id,
    public_key: isoBase64URL.fromBuffer(credential.publicKey),
    counter: credential.counter,
    transports: credential.transports ?? [],
    rp_id: rp.rpID,
    label,
  });
  if (error) throw new Error(error.message);
}

export async function startLogin(rp: RelyingParty) {
  const options = await generateAuthenticationOptions({
    rpID: rp.rpID,
    userVerification: "required",
    allowCredentials: [],
  });
  const challengeId = await saveChallenge(options.challenge, "login", rp.rpID, null);
  return { challengeId, options };
}

/**
 * Confirms a fingerprint check and returns a one-time sign-in token for the
 * curator account the passkey belongs to.
 */
export async function finishLogin(
  rp: RelyingParty,
  challengeId: string,
  response: AuthenticationResponseJSON,
): Promise<string> {
  const failure = new Error("Fingerprint sign-in failed. Use Google or your password instead.");
  const stored = await consumeChallenge(challengeId, "login", rp.rpID);

  const { data: row, error } = await supabaseAdmin
    .from("curator_passkeys")
    .select("id,user_id,credential_id,public_key,counter,transports")
    .eq("credential_id", response.id)
    .eq("rp_id", rp.rpID)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) throw failure;

  let verified = false;
  let newCounter = Number(row.counter);
  try {
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: stored.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.rpID,
      requireUserVerification: true,
      credential: {
        id: row.credential_id,
        publicKey: isoBase64URL.toBuffer(row.public_key),
        counter: Number(row.counter),
        transports: toTransports(row.transports),
      },
    });
    verified = result.verified;
    newCounter = result.authenticationInfo.newCounter;
  } catch (cause) {
    console.error("[passkeys] verification failed", cause);
    throw failure;
  }
  if (!verified) throw failure;
  if (!(await isAdmin(row.user_id))) throw failure;

  await supabaseAdmin
    .from("curator_passkeys")
    .update({ counter: newCounter, last_used_at: new Date().toISOString() })
    .eq("id", row.id);

  const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(
    row.user_id,
  );
  const email = userData.user?.email;
  if (userError || !email) throw failure;

  // The verified passkey is the proof of identity; exchange it for a one-time sign-in token.
  const { data: link, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const tokenHash = link.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("[passkeys] could not issue session", linkError?.message);
    throw failure;
  }
  return tokenHash;
}
