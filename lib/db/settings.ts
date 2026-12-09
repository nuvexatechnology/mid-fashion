import "server-only";
import { getDb } from "./client";
import { SiteAnnouncementSettings, DEFAULT_ANNOUNCEMENT_SETTINGS } from "@/types/settings";

const SETTINGS_ROW_ID = "site_announcements";

let inMemorySettings: SiteAnnouncementSettings = DEFAULT_ANNOUNCEMENT_SETTINGS;

export async function getAnnouncementSettings(): Promise<SiteAnnouncementSettings> {
  try {
    const db = await getDb();
    const doc = await db.collection("settings").findOne({ id: SETTINGS_ROW_ID });

    if (!doc?.data) {
      return inMemorySettings;
    }
    return { ...DEFAULT_ANNOUNCEMENT_SETTINGS, ...doc.data };
  } catch {
    return inMemorySettings;
  }
}

export async function saveAnnouncementSettings(
  settings: Partial<SiteAnnouncementSettings>
): Promise<SiteAnnouncementSettings> {
  const current = await getAnnouncementSettings();
  const updated: SiteAnnouncementSettings = {
    ...current,
    ...settings,
    updatedAt: new Date().toISOString(),
  };

  inMemorySettings = updated;

  try {
    const db = await getDb();
    await db.collection("settings").updateOne(
      { id: SETTINGS_ROW_ID },
      {
        $set: {
          id: SETTINGS_ROW_ID,
          data: updated,
          updatedAt: updated.updatedAt,
        },
      },
      { upsert: true }
    );
  } catch (e) {
    console.warn("Settings DB upsert catch:", e);
  }

  return updated;
}