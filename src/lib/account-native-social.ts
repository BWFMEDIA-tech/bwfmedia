import { Capacitor } from "@capacitor/core";
import { TunevioAuth } from "@tunevio/native-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { isNativeApp } from "./native-app";
import { nativeOAuthRequest, nativeOAuthTokens } from "./native-auth-policy";

export function hasNativeSocialAuth() {
  return Capacitor.getPlatform() === "ios" && Capacitor.isPluginAvailable("TunevioAuth");
}

let signingIn = false;

/** Website OAuth stays with the generated helper; installed apps never fall back to external navigation. */
export async function signInAccountSocial(provider: "apple" | "google") {
  if (!isNativeApp()) {
    return lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin + "/login" });
  }
  if (!hasNativeSocialAuth()) throw new Error("Please update Tunevio for in-app social sign-in, or sign in with email.");
  if (signingIn) throw new Error("Sign-in is already in progress.");
  signingIn = true;
  try {
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, "0")).join("");
    const request = nativeOAuthRequest(provider, requestId);
    const result = await TunevioAuth.authenticate(request);
    const tokens = nativeOAuthTokens(result.url, request.callbackUrl);
    const { error } = await supabase.auth.setSession(tokens);
    if (error) throw new Error("Unable to establish your Tunevio session. Please try again.");
    return { error: null };
  } finally {
    signingIn = false;
  }
}