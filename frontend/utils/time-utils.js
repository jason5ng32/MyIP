// Time & date helpers, grouped by concern: UTC offsets & zone wall-clock time
// (IP cards, analytics), relative time & durations (Pulse widgets, DNS TTLs), and
// absolute date rendering (changelog, achievements). Intl owns all wording so
// every viewer reads their own locale; only tier rules and CJK spacing are
// decided locally.

/* ------------------------------------------------------------------ */
/* UTC offsets & zone wall-clock time                                  */
/* ------------------------------------------------------------------ */

// Format a UTC offset given in minutes (east-positive) as "+08:00" / "-05:00".
// 480 → "+08:00", -300 → "-05:00", 0 → "+00:00".
export const formatUtcOffset = (offsetMinutes) => {
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMinutes);
    const hh = String(Math.floor(abs / 60)).padStart(2, '0');
    const mm = String(abs % 60).padStart(2, '0');
    return `${sign}${hh}:${mm}`;
};

// Current UTC offset of an IANA zone in east-positive minutes
// ("Asia/Singapore" → 480), null for a missing or unrecognized zone. The
// backend sends geo results the zone name alone — offsets are computed here,
// per view, because those routes sit behind a 24h edge cache that would keep
// serving a pre-DST offset after the switch.
//
// `at` exists so tests can pin an instant; callers pass nothing and get now.
export const getZoneUtcOffsetMinutes = (timezone, at = new Date()) => {
    if (!timezone) return null;

    let label = '';
    try {
        label = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
            .formatToParts(at)
            .find((part) => part.type === 'timeZoneName')?.value || '';
    } catch {
        // Unknown zone name — Intl throws rather than falling back.
        return null;
    }

    // Intl spells the offset "GMT+08:00" / "GMT-03:30", and a bare "GMT" at zero.
    const match = label.match(/^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/);
    if (!match) return null;

    const [, sign, hours, minutes] = match;
    if (!sign) return 0;

    const total = Number(hours) * 60 + Number(minutes || 0);
    return sign === '-' ? -total : total;
};

// Same offset formatted for display ("Asia/Singapore" → "+08:00"), '' for a
// missing or unrecognized zone.
export const getZoneUtcOffset = (timezone, at = new Date()) => {
    const minutes = getZoneUtcOffsetMinutes(timezone, at);
    return minutes == null ? '' : formatUtcOffset(minutes);
};

// Wall-clock time in an IANA zone right now, localized for the viewer
// ("Aug 12, 2026, 5:30 PM" / "2026年8月12日 17:30"), '' for a missing or
// unrecognized zone. The date rides along because it is the half most likely
// to differ from the viewer's own.
export const getZoneLocalTime = (timezone, locale = 'en', at = new Date()) => {
    if (!timezone) return '';

    try {
        return new Intl.DateTimeFormat(locale || undefined, {
            timeZone: timezone,
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(at);
    } catch {
        return '';
    }
};

// Read the browser's timezone
export const getTimezoneInfo = () => {
    let timezone = '';
    let offset = '';
    try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch { /* leave empty */ }
    try {
        // getTimezoneOffset() is UTC-minus-local in minutes; negate it so the
        // result is east-positive, matching how offsets are written (+08:00).
        offset = formatUtcOffset(-new Date().getTimezoneOffset());
    } catch { /* leave empty */ }
    return { timezone, offset };
};

// Monday-first localized weekday abbreviations ("Mon" / "周一"), built by
// formatting a fixed known-Monday week (2024-01-01, UTC) so Intl owns the
// wording. Used for the traffic heatmap's row labels.
export const getWeekdayNames = (locale) => {
    try {
        const fmt = new Intl.DateTimeFormat(locale || undefined, { weekday: 'short', timeZone: 'UTC' });
        return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2024, 0, 1 + i))));
    } catch {
        return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    }
};

/* ------------------------------------------------------------------ */
/* Relative time & durations (Pulse widgets)                           */
/* ------------------------------------------------------------------ */

// `short`, not `narrow`: narrow renders French / Russian as a bare "-3 min",
// while short keeps the natural "il y a 3 min" / "3 мин. назад" and puts a
// space between the number and its unit in every Latin / Cyrillic locale.
const RELATIVE_STYLE = 'short';

const HOUR = 60;
const DAY = 24 * HOUR;
const DAY_TIER = 2 * DAY; // below two days, hours read better than "2 days ago"

// Intl packs Chinese as "3小时前" / "2天3小时"; CJK typography wants a space on
// both sides of a numeral. Kana / Hangul are in range too — they follow the
// same rule if those locales ever ship.
const CJK = '\\u3400-\\u9fff\\u3040-\\u30ff\\uac00-\\ud7af';
const DIGIT_THEN_CJK = new RegExp(`(\\d)([${CJK}])`, 'g');
const CJK_THEN_DIGIT = new RegExp(`([${CJK}])(\\d)`, 'g');

const spaceNumerals = (text) => text
    .replace(DIGIT_THEN_CJK, '$1 $2')
    .replace(CJK_THEN_DIGIT, '$1 $2');

// Minutes inside the hour, hours up to two days, days beyond.
// Falls back to "-42m" where Intl.RelativeTimeFormat is unavailable.
export const relativeTimeFromMinutes = (minutesAgo, locale) => {
    if (!Number.isFinite(minutesAgo)) return '';
    const minutes = Math.max(0, Math.round(minutesAgo));
    try {
        const rtf = new Intl.RelativeTimeFormat(locale, { style: RELATIVE_STYLE });
        if (minutes >= DAY_TIER) return spaceNumerals(rtf.format(-Math.round(minutes / DAY), 'day'));
        if (minutes >= HOUR) return spaceNumerals(rtf.format(-Math.floor(minutes / HOUR), 'hour'));
        return spaceNumerals(rtf.format(-minutes, 'minute'));
    } catch {
        return `-${minutes}m`;
    }
};

// Same output, from an absolute timestamp (anything Date.parse accepts).
export const relativeTimeSince = (date, locale) =>
    relativeTimeFromMinutes((Date.now() - Date.parse(date)) / 60000, locale);

// Compact duration ("2d 3h" / "2 天 3 小时") from a millisecond span, via
// Intl.DurationFormat with a plain d/h/m fallback. Two largest units only —
// enough at bulletin granularity.
export const formatDuration = (ms, locale) => {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const totalMinutes = Math.round(ms / 60000);
    const days = Math.floor(totalMinutes / DAY);
    const hours = Math.floor((totalMinutes % DAY) / HOUR);
    const minutes = totalMinutes % HOUR;
    const parts = days > 0
        ? { days, hours }
        : (hours > 0 ? { hours, minutes } : { minutes });
    try {
        return spaceNumerals(new Intl.DurationFormat(locale, { style: 'narrow' }).format(parts));
    } catch {
        return [
            parts.days ? `${parts.days}d` : null,
            parts.hours ? `${parts.hours}h` : null,
            parts.minutes ? `${parts.minutes}m` : null,
        ].filter(Boolean).join(' ') || '0m';
    }
};

// Compact duration from whole seconds ("1h 5m" / "45s" / "1 小时 5 分钟"),
// two largest units, down to seconds — for TTLs, often under a minute.
export const formatDurationSeconds = (seconds, locale) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '';
    const total = Math.round(seconds);
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const parts = days > 0 ? { days, hours }
        : hours > 0 ? { hours, minutes }
            : minutes > 0 ? { minutes, seconds: secs } : { seconds: secs };
    try {
        // Seconds alone always show, so 0 reads "0s" rather than nothing.
        const options = total < 60 ? { style: 'narrow', secondsDisplay: 'always' } : { style: 'narrow' };
        return spaceNumerals(new Intl.DurationFormat(locale || undefined, options).format(parts));
    } catch {
        return [
            parts.days ? `${parts.days}d` : null,
            parts.hours ? `${parts.hours}h` : null,
            parts.minutes ? `${parts.minutes}m` : null,
            parts.seconds ? `${parts.seconds}s` : null,
        ].filter(Boolean).join(' ') || '0s';
    }
};

// Sub-minute tenths ("12.9s" / "12.9 秒") and minute+second spans ("1m 25s" /
// "1 分钟 25 秒") from a millisecond runtime, localized for run diagnostics.
export const formatElapsedSeconds = (ms, locale) => {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    if (ms < 59_950) {
        const tenths = Math.max(0.1, Math.round(ms / 100) / 10);
        try {
            return spaceNumerals(new Intl.NumberFormat(locale || undefined, {
                style: 'unit',
                unit: 'second',
                unitDisplay: 'narrow',
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
            }).format(tenths));
        } catch {
            return `${tenths.toFixed(1)}s`;
        }
    }
    const totalSec = Math.round(ms / 1000);
    const minutes = Math.floor(totalSec / 60);
    const seconds = totalSec % 60;
    try {
        return spaceNumerals(
            new Intl.DurationFormat(locale || undefined, { style: 'narrow', secondsDisplay: 'always' })
                .format({ minutes, seconds }),
        );
    } catch {
        return `${minutes}m ${seconds}s`;
    }
};

/* ------------------------------------------------------------------ */
/* Absolute dates                                                      */
/* ------------------------------------------------------------------ */

// Localized absolute date ("Jan 1, 2024" / "2024年1月1日") from a Unix
// millisecond timestamp (number or numeric string), rendered in the viewer's
// own zone. `locale` is the app UI language; omitted → browser locale. '' for
// an unusable timestamp.
export const unixToDateTime = (timestamp, locale) => {
    // Number(null) / Number('') coerce to 0 — treat "no data" as unusable, not epoch.
    if (timestamp == null || timestamp === '') return '';
    const ms = Number(timestamp);
    if (!Number.isFinite(ms)) return '';
    try {
        return new Intl.DateTimeFormat(locale || undefined, { dateStyle: 'medium' })
            .format(new Date(ms));
    } catch {
        return '';
    }
};

// Localized date + time ("Aug 15, 2026, 3:04 PM" / "2026年8月15日 15:04") from
// an ISO 8601 instant (anything Date.parse accepts), rendered in the viewer's
// own zone — the shared report's generated / expiry / per-section stamps.
// '' for a missing or unparseable input.
export const isoToDateTime = (iso, locale) => {
    const ms = Date.parse(iso ?? '');
    if (!Number.isFinite(ms)) return '';
    try {
        return new Intl.DateTimeFormat(locale || undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(ms);
    } catch {
        return '';
    }
};

// Localized clock time ("3:04 PM" / "15:04") of an instant (a Date, epoch ms
// or anything Date.parse accepts), in the viewer's own zone — the 24-hour
// limit's reset moment. '' for a missing or unparseable input.
export const formatClockTime = (date, locale) => {
    // new Date(null) is the epoch — treat "no data" as unusable, not 00:00 UTC.
    if (date == null || date === '') return '';
    const ms = new Date(date).getTime();
    if (!Number.isFinite(ms)) return '';
    try {
        return new Intl.DateTimeFormat(locale || undefined, { timeStyle: 'short' }).format(ms);
    } catch {
        return '';
    }
};

// Localized absolute date ("Nov 6, 2020" / "2020年11月6日") from an ISO
// "YYYY-MM-DD" string — the changelog and every date-only ISO surface
// (OONI windows). Formatted in UTC so the calendar date never shifts a day
// for west-of-UTC viewers; non-ISO strings (the changelog's "Beta"
// placeholder) pass through untouched. Formatters are cached per locale.
const isoDateFormatters = new Map();

export const formatIsoDate = (isoDate, locale) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
    if (!match) return isoDate || '';

    const [, year, month, day] = match;
    const key = locale || '';
    try {
        if (!isoDateFormatters.has(key)) {
            isoDateFormatters.set(key, new Intl.DateTimeFormat(locale || undefined, {
                dateStyle: 'medium',
                timeZone: 'UTC',
            }));
        }
        return isoDateFormatters.get(key)
            .format(new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))));
    } catch {
        return isoDate;
    }
};
