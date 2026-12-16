/** Navegadores de aplicativo que bloqueiam o login do Google (RN-06). */
export function ehNavegadorEmbutido(userAgent: string | null): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|TikTok|musical_ly|Line\/|Snapchat/i.test(userAgent ?? '');
}
