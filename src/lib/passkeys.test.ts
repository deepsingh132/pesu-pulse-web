import { describe, expect, it } from "vitest";

import {
  base64UrlToBuffer,
  bufferToBase64Url,
  passkeyErrorMessage,
  serializeAssertionCredential,
  serializeRegistrationCredential,
  toPublicKeyCreationOptions,
  toPublicKeyRequestOptions,
} from "./passkeys";

function bytes(...values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

describe("passkey encoding helpers", () => {
  it("round-trips base64url without padding", () => {
    const raw = bytes(0, 1, 2, 251, 252, 253, 254, 255);
    const encoded = bufferToBase64Url(raw);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(new Uint8Array(base64UrlToBuffer(encoded))).toEqual(
      new Uint8Array(raw),
    );
  });

  it("decodes server creation options and keeps credential algorithms", () => {
    const options = toPublicKeyCreationOptions({
      rp: { id: "pesupulse.mandeep.app", name: "PESU Pulse" },
      user: { id: "dXNlcg", name: "a@example.com", displayName: "A" },
      challenge: "Y2hhbGxlbmdl",
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      excludeCredentials: [
        { id: "a2V5", type: "public-key", transports: ["internal"] },
      ],
      authenticatorSelection: {
        residentKey: "required",
        userVerification: "required",
      },
    });
    expect(options.rp.id).toBe("pesupulse.mandeep.app");
    expect(new Uint8Array(options.challenge as ArrayBuffer)).toEqual(
      new Uint8Array([..."challenge"].map((char) => char.charCodeAt(0))),
    );
    expect(options.excludeCredentials?.[0].id).toEqual(
      base64UrlToBuffer("a2V5"),
    );
    expect(options.authenticatorSelection?.residentKey).toBe("required");
  });

  it("decodes request options for usernameless discovery", () => {
    const options = toPublicKeyRequestOptions({
      challenge: "Y2hhbGxlbmdl",
      rpId: "pesupulse.mandeep.app",
      allowCredentials: [],
      userVerification: "required",
    });
    expect(options.rpId).toBe("pesupulse.mandeep.app");
    expect(options.userVerification).toBe("required");
    expect(options.allowCredentials).toEqual([]);
  });
});

describe("passkey credential serialization", () => {
  it("serializes registration responses to base64url JSON", () => {
    const credential = {
      id: "cred-id",
      rawId: bytes(1, 2, 3),
      type: "public-key",
      authenticatorAttachment: "platform",
      response: {
        clientDataJSON: bytes(4, 5),
        attestationObject: bytes(6, 7),
        getTransports: () => ["internal"],
      },
    } as unknown as PublicKeyCredential;
    expect(serializeRegistrationCredential(credential)).toEqual({
      id: "cred-id",
      rawId: "AQID",
      type: "public-key",
      authenticatorAttachment: "platform",
      response: {
        clientDataJSON: "BAU",
        attestationObject: "Bgc",
        transports: ["internal"],
      },
    });
  });

  it("serializes assertion responses including userHandle when present", () => {
    const credential = {
      id: "cred-id",
      rawId: bytes(1, 2, 3),
      type: "public-key",
      response: {
        clientDataJSON: bytes(4),
        authenticatorData: bytes(5),
        signature: bytes(6),
        userHandle: bytes(7, 8),
      },
    } as unknown as PublicKeyCredential;
    expect(serializeAssertionCredential(credential)).toEqual({
      id: "cred-id",
      rawId: "AQID",
      type: "public-key",
      response: {
        clientDataJSON: "BA",
        authenticatorData: "BQ",
        signature: "Bg",
        userHandle: "Bwg",
      },
    });
  });
});

describe("passkey error messages", () => {
  it("maps WebAuthn DOM errors and preserves API messages", () => {
    expect(passkeyErrorMessage(new DOMException("cancel", "NotAllowedError"))).toBe(
      "Passkey request was cancelled or timed out.",
    );
    expect(
      passkeyErrorMessage(new DOMException("already", "InvalidStateError")),
    ).toBe("This passkey is already registered on this device.");
    expect(
      passkeyErrorMessage(new DOMException("insecure", "SecurityError")),
    ).toBe("Passkeys need a secure connection and a supported browser.");
    expect(passkeyErrorMessage(new Error("No passkey found"))).toBe(
      "No passkey found",
    );
    expect(passkeyErrorMessage("nope")).toBe(
      "Passkey request failed. Try again or use your password.",
    );
  });
});
