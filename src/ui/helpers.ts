// helpers.ts
// Small formatting functions shared by the components.

// 12345 -> "12,345"
export function formatNumber(value: number): string {
    return value.toLocaleString("en-US");
}

// Milliseconds -> "00:04:18"
export function formatElapsed(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const two = (n: number) => String(n).padStart(2, "0");
    return `${two(hours)}:${two(minutes)}:${two(seconds)}`;
}

// Cut text to at most `max` characters. Adds "…" when something was cut.
// truncate("abcdefgh", 5) -> "abcd…"
export function truncate(text: string, max: number): string {
    return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

// One fact from the injected memory, split into its parts.
export interface InjectedFact {
    kind: string;        // "VERIFIED", "UNTESTED", "FAILURE_CAUTION". "" when unknown
    confidence: string;  // "0.7". "" when unknown
    text: string;        // the fact itself
}

// The memory engine sends the injected memory as one string, like this:
//
//   [active | VERIFIED | confidence=0.7] first fact
//   * [active | UNTESTED | confidence=0.7] second fact
//
// This splits that string into one object per fact, so the UI can show
// "VERIFIED" and "0.7" in their own columns instead of the raw brackets.
export function parseInjectedFacts(context: string): InjectedFact[] {
    if (!context.trim()) return [];

    // Facts are separated by a new line followed by "* ".
    const parts = context.split("\n* ");

    return parts.map((part) => {
        // match: [status | kind | confidence=number] text
        const match = part.match(/^\[(.+?) \| (.+?) \| confidence=(.+?)\] ([\s\S]*)$/);

        // Unknown format: show the text as it is.
        if (!match) return { kind: "", confidence: "", text: oneLine(part) };

        return { kind: match[2] ?? "", confidence: match[3] ?? "", text: oneLine(match[4] ?? "") };
    });
}

// Replace line breaks with spaces so a value always fits on one row.
function oneLine(text: string): string {
    return text.replace(/\s+/g, " ").trim();
}
