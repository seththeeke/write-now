/** Rate counters in the Library table (`RATE#<scope>#<subject>` / `<window>`, docs/specs/03-backend.md section 3.2). */
export interface RateDao {
  /**
   * Counts one more use of `scope` by `subject` in `window` and returns false,
   * counting nothing, once the window holds `limit`. The counter expires at `expiresAt`
   * (epoch seconds).
   */
  consume(
    scope: string,
    subject: string,
    window: string,
    limit: number,
    expiresAt: number,
  ): Promise<boolean>;
}
