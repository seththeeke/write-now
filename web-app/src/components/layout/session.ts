/** What the layout needs to know about the signed-in user; null when signed out. */
export interface ShellSession {
  displayName: string;
  isAdmin: boolean;
  unreadCount: number;
}
