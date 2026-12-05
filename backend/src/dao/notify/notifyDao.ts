/** Sent-notification markers (`NOTIFY#<eventId>` / `<channel>#<target>`, section 2.6 rule 3). */
export interface NotifyDao {
  /** Records the send unless recorded already; false means it was sent before and must be skipped. */
  claim(eventId: string, channel: string, target: string, expiresAt: number): Promise<boolean>;
  /** Forgets a claim whose send failed, so a retry sends it. */
  release(eventId: string, channel: string, target: string): Promise<void>;
}
