// src/api/adminSecurity.ts - Yönetici Güvenlik Paneli API Fonksiyonları
import { api } from "./client";
import { tokens } from "./tokens";
import type { RiskyClient, SecuritySummary } from "./types";

export const getRiskyClients = () =>
  api.get<RiskyClient[]>("/api/admin/security/risky-clients").then((r) => r.data);

export const getSecuritySummary = (hours: 1 | 24 | 168 = 24) =>
  api
    .get<SecuritySummary>("/api/admin/security/summary", { params: { hours } })
    .then((r) => r.data);

/**
 * Access token içerisindeki rol bilgisinden kullanıcının ADMIN yetkisine sahip olup olmadığını kontrol eder.
 * Gerçek yetki denetimi sunucu tarafında yapılır (403); bu yardımcı yalnızca menü görünürlüğü içindir.
 */
export function hasAdminRole(): boolean {
  const token = tokens.getAccess();
  if (!token) return false;
  try {
    const parts = token.split(".");
    if (parts.length < 2) return false;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64)) as Record<string, unknown>;

    const candidates: string[] = [];
    if (typeof payload.role === "string") candidates.push(payload.role);
    if (Array.isArray(payload.roles)) {
      payload.roles.forEach((r) => typeof r === "string" && candidates.push(r));
    }
    if (Array.isArray(payload.authorities)) {
      payload.authorities.forEach((r) => typeof r === "string" && candidates.push(r));
    }

    return candidates.some((r) => r === "ADMIN" || r === "ROLE_ADMIN");
  } catch {
    return false;
  }
}
