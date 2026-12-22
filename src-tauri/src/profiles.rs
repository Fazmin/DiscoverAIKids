//! Child profiles. A profile holds a nickname and an age band, never a real name or birth date.

use rusqlite::{Connection, Row, params};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::db;
use crate::error::{AppError, AppResult, invalid};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ThemePref {
    #[default]
    System,
    Light,
    Dark,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum TextSize {
    S,
    #[default]
    M,
    L,
    Xl,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum MotionPref {
    #[default]
    System,
    Reduced,
    Full,
}

/// The voice Bit reads aloud in. Explorer narration is recorded in both; the computer's
/// own voice (Innovators, and any line without a recording) picks the matching accent.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum BitVoice {
    /// Alice, British English.
    #[default]
    British,
    /// Jessica, American English.
    American,
}

/// Bit as this child has dressed it up. Parts are cosmetic item ids (see
/// `content/cosmetics.yaml`); `None` is Bit's plain look.
#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, optional_fields)]
pub struct Avatar {
    pub color: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub hat: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub antenna: Option<String>,
    /// Tier 1 adventure-map theme.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub map: Option<String>,
}

impl Avatar {
    pub fn plain(color: &str) -> Self {
        Self { color: color.into(), ..Self::default() }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", default)]
#[ts(export)]
pub struct ProfileSettings {
    pub narration: bool,
    pub sound: bool,
    pub text_size: TextSize,
    pub motion: MotionPref,
    pub easy_read: bool,
    /// Missing in profiles saved before it existed, which then read in the British voice.
    pub voice: BitVoice,
}

impl Default for ProfileSettings {
    fn default() -> Self {
        Self { narration: true, sound: true, text_size: TextSize::M, motion: MotionPref::System, easy_read: false, voice: BitVoice::British }
    }
}

#[derive(Debug, Clone, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Profile {
    pub id: i64,
    pub nickname: String,
    pub age_band: String,
    pub tier: u8,
    pub avatar: Avatar,
    pub theme: ThemePref,
    pub settings: ProfileSettings,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NewProfile {
    pub nickname: String,
    pub age_band: String,
    pub tier: u8,
    pub avatar: Avatar,
}

#[derive(Debug, Clone, Default, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export, optional_fields)]
pub struct ProfilePatch {
    pub nickname: Option<String>,
    pub avatar: Option<Avatar>,
    pub theme: Option<ThemePref>,
    pub settings: Option<ProfileSettings>,
}

const AGE_BANDS: [&str; 4] = ["7-8", "9-10", "11-12", "13-14"];
const COLUMNS: &str = "id, nickname, age_band, tier, avatar, theme, settings, created_at";

fn from_row(row: &Row) -> rusqlite::Result<Profile> {
    let avatar: String = row.get(4)?;
    let theme: String = row.get(5)?;
    let settings: String = row.get(6)?;
    Ok(Profile {
        id: row.get(0)?,
        nickname: row.get(1)?,
        age_band: row.get(2)?,
        tier: row.get(3)?,
        avatar: serde_json::from_str(&avatar).unwrap_or_else(|_| Avatar::plain("#5B5BD6")),
        theme: serde_json::from_value(serde_json::Value::String(theme)).unwrap_or_default(),
        settings: serde_json::from_str(&settings).unwrap_or_default(),
        created_at: row.get(7)?,
    })
}

fn clean_nickname(raw: &str) -> AppResult<String> {
    let name: String = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    let len = name.chars().count();
    if len == 0 {
        return Err(invalid("Please type a nickname."));
    }
    if len > 20 {
        return Err(invalid("Nicknames can be up to 20 letters."));
    }
    Ok(name)
}

fn check_tier(tier: u8) -> AppResult<()> {
    if tier == 1 || tier == 2 { Ok(()) } else { Err(invalid("tier must be 1 or 2")) }
}

fn check_color(color: &str) -> AppResult<()> {
    let ok = color.len() == 7 && color.starts_with('#') && color[1..].chars().all(|c| c.is_ascii_hexdigit());
    if ok { Ok(()) } else { Err(invalid("colour must look like #5B5BD6")) }
}

fn theme_str(theme: ThemePref) -> String {
    serde_json::to_value(theme).ok().and_then(|v| v.as_str().map(str::to_owned)).unwrap_or_else(|| "system".into())
}

pub fn get(conn: &Connection, id: i64) -> AppResult<Profile> {
    conn.query_row(&format!("SELECT {COLUMNS} FROM profile WHERE id = ?1 AND archived = 0"), params![id], from_row)
        .map_err(|e| match e {
            rusqlite::Error::QueryReturnedNoRows => AppError::NotFound(format!("profile {id}")),
            other => other.into(),
        })
}

pub fn list(conn: &Connection) -> AppResult<Vec<Profile>> {
    let mut stmt = conn.prepare(&format!("SELECT {COLUMNS} FROM profile WHERE archived = 0 ORDER BY created_at, id"))?;
    let rows = stmt.query_map([], from_row)?;
    Ok(rows.collect::<Result<_, _>>()?)
}

pub fn create(conn: &Connection, new: &NewProfile) -> AppResult<Profile> {
    let nickname = clean_nickname(&new.nickname)?;
    check_tier(new.tier)?;
    check_color(&new.avatar.color)?;
    if !AGE_BANDS.contains(&new.age_band.as_str()) {
        return Err(invalid("unknown age band"));
    }
    let settings = ProfileSettings { narration: new.tier == 1, ..ProfileSettings::default() };
    conn.execute(
        "INSERT INTO profile (nickname, age_band, tier, avatar, theme, settings, created_at)
         VALUES (?1, ?2, ?3, ?4, 'system', ?5, ?6)",
        params![
            nickname,
            new.age_band,
            new.tier,
            serde_json::to_string(&Avatar::plain(&new.avatar.color))?,
            serde_json::to_string(&settings)?,
            db::now()
        ],
    )?;
    get(conn, conn.last_insert_rowid())
}

pub fn update(conn: &Connection, id: i64, patch: &ProfilePatch) -> AppResult<Profile> {
    let mut profile = get(conn, id)?;
    if let Some(n) = &patch.nickname {
        profile.nickname = clean_nickname(n)?;
    }
    // Only the colour comes from a patch: parts are earned, and set with `set_avatar_part`.
    if let Some(a) = &patch.avatar {
        check_color(&a.color)?;
        profile.avatar.color = a.color.clone();
    }
    if let Some(t) = patch.theme {
        profile.theme = t;
    }
    if let Some(s) = &patch.settings {
        profile.settings = s.clone();
    }
    conn.execute(
        "UPDATE profile SET nickname = ?2, avatar = ?3, theme = ?4, settings = ?5 WHERE id = ?1",
        params![
            id,
            profile.nickname,
            serde_json::to_string(&profile.avatar)?,
            theme_str(profile.theme),
            serde_json::to_string(&profile.settings)?
        ],
    )?;
    get(conn, id)
}

/// Saves a dressed-up Bit. Callers check that the parts are unlocked.
pub fn set_avatar(conn: &Connection, id: i64, avatar: &Avatar) -> AppResult<Profile> {
    check_color(&avatar.color)?;
    conn.execute("UPDATE profile SET avatar = ?2 WHERE id = ?1", params![id, serde_json::to_string(avatar)?])?;
    get(conn, id)
}

pub fn set_tier(conn: &Connection, id: i64, tier: u8) -> AppResult<Profile> {
    check_tier(tier)?;
    get(conn, id)?;
    conn.execute("UPDATE profile SET tier = ?2 WHERE id = ?1", params![id, tier])?;
    get(conn, id)
}

pub fn archive(conn: &Connection, id: i64) -> AppResult<()> {
    get(conn, id)?;
    conn.execute("UPDATE profile SET archived = 1 WHERE id = ?1", params![id])?;
    Ok(())
}

#[cfg(test)]
pub(crate) fn test_profile(conn: &Connection, tier: u8) -> Profile {
    create(
        conn,
        &NewProfile {
            nickname: "Tester".into(),
            age_band: if tier == 1 { "7-8".into() } else { "11-12".into() },
            tier,
            avatar: Avatar::plain("#5B5BD6"),
        },
    )
    .unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn colour_changes_keep_earned_parts() {
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        let dressed = Avatar { hat: Some("hat-party".into()), antenna: Some("antenna-star".into()), ..p.avatar.clone() };
        set_avatar(&conn, p.id, &dressed).unwrap();
        // The Me page sends only a colour; a patch can never add or remove parts.
        let patch = ProfilePatch { avatar: Some(Avatar { hat: Some("hat-crown".into()), ..Avatar::plain("#FF7A59") }), ..Default::default() };
        let p = update(&conn, p.id, &patch).unwrap();
        assert_eq!(p.avatar.color, "#FF7A59");
        assert_eq!(p.avatar.hat.as_deref(), Some("hat-party"));
        assert_eq!(p.avatar.antenna.as_deref(), Some("antenna-star"));
        // Old profiles saved before parts existed still load.
        conn.execute("UPDATE profile SET avatar = '{\"color\":\"#2BB673\"}' WHERE id = ?1", params![p.id]).unwrap();
        assert_eq!(get(&conn, p.id).unwrap().avatar, Avatar::plain("#2BB673"));
    }

    #[test]
    fn create_update_and_archive() {
        let conn = db::open_in_memory().unwrap();
        let p = test_profile(&conn, 1);
        assert!(p.settings.narration, "Explorers get narration by default");
        assert_eq!(p.theme, ThemePref::System);

        let patch = ProfilePatch { nickname: Some("  Star   Kid ".into()), theme: Some(ThemePref::Dark), ..Default::default() };
        let p = update(&conn, p.id, &patch).unwrap();
        assert_eq!(p.nickname, "Star Kid");
        assert_eq!(p.theme, ThemePref::Dark);

        let p = set_tier(&conn, p.id, 2).unwrap();
        assert_eq!(p.tier, 2);
        archive(&conn, p.id).unwrap();
        assert!(list(&conn).unwrap().is_empty());
    }

    #[test]
    fn rejects_bad_input() {
        let conn = db::open_in_memory().unwrap();
        let mut new = NewProfile { nickname: " ".into(), age_band: "7-8".into(), tier: 1, avatar: Avatar::plain("#5B5BD6") };
        assert!(create(&conn, &new).is_err());
        new.nickname = "Ok".into();
        new.tier = 3;
        assert!(create(&conn, &new).is_err());
        new.tier = 1;
        new.age_band = "1990-01-01".into();
        assert!(create(&conn, &new).is_err());
    }

    #[test]
    fn settings_saved_before_the_voice_choice_read_in_the_british_voice() {
        let old: ProfileSettings = serde_json::from_str(r#"{"narration":true,"sound":false,"textSize":"l","motion":"reduced","easyRead":true}"#).unwrap();
        assert_eq!(old.voice, BitVoice::British);
        assert!(!old.sound);
        let american: ProfileSettings = serde_json::from_str(r#"{"voice":"american"}"#).unwrap();
        assert_eq!(american.voice, BitVoice::American);
    }
}
