export interface NativeAuthSession {
  authenticate(options: { url: string; callbackUrl: string }): Promise<{ url: string }>;
}
export declare const TunevioAuth: NativeAuthSession;