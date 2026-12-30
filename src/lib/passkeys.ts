import { ApiError, api } from "./api";
import type { PasskeyInfo, User } from "./types";

export interface PasskeyCreationOptionsJSON {
  rp: { name: string; id?: string };
  user: { id: string; name: string; displayName: string };
  challenge: string;
  pubKeyCredParams: Array<{ type: "public-key"; alg: number }>;
  timeout?: number;
  excludeCredentials?: Array<{
    id: string;
    type?: "public-key";
    transports?: AuthenticatorTransport[];
  }>;
  authenticatorSelection?: {
    authenticatorAttachment?: AuthenticatorAttachment;
    requireResidentKey?: boolean;
    residentKey?: ResidentKeyRequirement;
    userVerification?: UserVerificationRequirement;
  };
  attestation?: AttestationConveyancePreference;
}

export interface PasskeyRequestOptionsJSON {
  challenge: string;
  rpId?: string;
  timeout?: number;
  allowCredentials?: Array<{
    id: string;
    type?: "public-key";
    transports?: AuthenticatorTransport[];
  }>;
  userVerification?: UserVerificationRequirement;
}

export function base64UrlToBuffer(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

export function bufferToBase64Url(
  value: ArrayBuffer | ArrayBufferView | null | undefined,
): string {
  if (!value) return "";
  const bytes =
    value instanceof Uint8Array
      ? value
      : ArrayBuffer.isView(value)
        ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
        : new Uint8Array(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function toPublicKeyCreationOptions(
  options: PasskeyCreationOptionsJSON,
): PublicKeyCredentialCreationOptions {
  return {
    rp: options.rp,
    user: {
      id: base64UrlToBuffer(options.user.id),
      name: options.user.name,
      displayName: options.user.displayName,
    },
    challenge: base64UrlToBuffer(options.challenge),
    pubKeyCredParams: options.pubKeyCredParams,
    timeout: options.timeout,
    excludeCredentials: (options.excludeCredentials ?? []).map((item) => ({
      id: base64UrlToBuffer(item.id),
      type: item.type ?? "public-key",
      transports: item.transports,
    })),
    authenticatorSelection: options.authenticatorSelection,
    attestation: options.attestation,
  };
}

export function toPublicKeyRequestOptions(
  options: PasskeyRequestOptionsJSON,
): PublicKeyCredentialRequestOptions {
  return {
    challenge: base64UrlToBuffer(options.challenge),
    rpId: options.rpId,
    timeout: options.timeout,
    allowCredentials: (options.allowCredentials ?? []).map((item) => ({
      id: base64UrlToBuffer(item.id),
      type: item.type ?? "public-key",
      transports: item.transports,
    })),
    userVerification: options.userVerification,
  };
}

export function serializeRegistrationCredential(
  credential: PublicKeyCredential,
): Record<string, unknown> {
  const response = credential.response as AuthenticatorAttestationResponse;
  const transports =
    typeof response.getTransports === "function"
      ? response.getTransports()
      : undefined;
  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      attestationObject: bufferToBase64Url(response.attestationObject),
      ...(transports?.length ? { transports } : {}),
    },
  };
}

export function serializeAssertionCredential(
  credential: PublicKeyCredential,
): Record<string, unknown> {
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    id: credential.id,
    rawId: bufferToBase64Url(credential.rawId),
    type: credential.type,
    ...(credential.authenticatorAttachment
      ? { authenticatorAttachment: credential.authenticatorAttachment }
      : {}),
    response: {
      clientDataJSON: bufferToBase64Url(response.clientDataJSON),
      authenticatorData: bufferToBase64Url(response.authenticatorData),
      signature: bufferToBase64Url(response.signature),
      ...(response.userHandle && response.userHandle.byteLength > 0
        ? { userHandle: bufferToBase64Url(response.userHandle) }
        : {}),
    },
  };
}

export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.credentials) &&
    typeof navigator.credentials.create === "function" &&
    typeof navigator.credentials.get === "function"
  );
}

export function passkeyErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotAllowedError":
      case "AbortError":
        return "Passkey request was cancelled or timed out.";
      case "InvalidStateError":
        return "This passkey is already registered on this device.";
      case "SecurityError":
        return "Passkeys need a secure connection and a supported browser.";
      case "NotSupportedError":
        return "This browser does not support passkeys.";
      default:
        break;
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return "Passkey request failed. Try again or use your password.";
}

export async function signInWithPasskey(): Promise<User> {
  if (!isPasskeySupported()) {
    throw new Error("Passkeys are not supported in this browser.");
  }
  const options = await api.post<PasskeyRequestOptionsJSON>(
    "/auth/passkeys/login/options",
  );
  const credential = await navigator.credentials.get({
    publicKey: toPublicKeyRequestOptions(options),
  });
  if (!credential || credential.type !== "public-key") {
    throw new Error("Passkey sign-in was cancelled.");
  }
  return api.post<User>("/auth/passkeys/login/verify", {
    credential: serializeAssertionCredential(credential as PublicKeyCredential),
  });
}

export async function createPasskey(
  label: string,
  password: string,
): Promise<PasskeyInfo> {
  if (!isPasskeySupported()) {
    throw new Error("Passkeys are not supported in this browser.");
  }
  const options = await api.post<PasskeyCreationOptionsJSON>(
    "/auth/passkeys/register/options",
  );
  const credential = await navigator.credentials.create({
    publicKey: toPublicKeyCreationOptions(options),
  });
  if (!credential || credential.type !== "public-key") {
    throw new Error("Passkey creation was cancelled.");
  }
  const result = await api.post<{ ok: boolean; passkey: PasskeyInfo }>(
    "/auth/passkeys/register/verify",
    {
      credential: serializeRegistrationCredential(
        credential as PublicKeyCredential,
      ),
      label,
      password,
    },
  );
  return result.passkey;
}

export async function removePasskey(
  passkeyId: number,
  password: string,
): Promise<void> {
  await api.del(`/auth/passkeys/${passkeyId}`, { password });
}
