import { describe, expect, test } from "bun:test";
import { mailboxUpdate, OUTLOOK_MESSAGE_FIELDS, parseOutlookMessage } from "./message-state.ts";

describe("mail sync state", () => {
  test("returned snoozes and follow-ups remain unread across sync until opened", () => {
    expect(mailboxUpdate({is_read:true},true)).not.toHaveProperty('is_read');
    expect(mailboxUpdate({is_read:true},false).is_read).toBe(true);
  });
  test("Outlook requests flags and preserves a mailbox star on sync", () => {
    expect(OUTLOOK_MESSAGE_FIELDS.split(",")).toContain("flag");
    const update = mailboxUpdate(parseOutlookMessage({ flag: { flagStatus: "flagged" }, isRead: true }));
    expect(update.is_starred).toBe(true);
    expect(update.is_read).toBe(true);
  });

  test("unstarred and completed Outlook flags remove the star", () => {
    for (const flagStatus of ["notFlagged", "complete"]) {
      expect(parseOutlookMessage({ flag: { flagStatus } }).is_starred).toBe(false);
    }
  });

  test("custom labels survive repeated syncs from every provider", () => {
    for (const labels of [[], ["Seen", "Flagged"], ["INBOX", "STARRED"]]) {
      const update = mailboxUpdate({ labels, subject: "Nieuwe inhoud", is_starred: true });
      expect(Object.hasOwn(update, "labels")).toBe(false);
      let saved = { labels: ["Klant", "Opvolgen"], subject: "Oud" };
      saved = { ...saved, ...update };
      saved = { ...saved, ...update };
      expect(saved.labels).toEqual(["Klant", "Opvolgen"]);
      expect(saved.subject).toBe("Oud");
    }
  });

  test("sync never restores archived or trashed mail to the inbox", () => {
    const update = mailboxUpdate({ folder: "inbox", is_read: true });
    expect(Object.hasOwn(update, "folder")).toBe(false);
    for (const folder of ["archive", "trash"]) {
      expect({ folder, ...update }.folder).toBe(folder);
    }
  });
  test("existing message content and identities are never rewritten", () => {
    expect(mailboxUpdate({body_html:'large',body_text:'text',subject:'changed',from_email:'sender',to_emails:['a'],message_id:'id',received_at:'date',is_read:false,is_starred:true})).toEqual({is_read:false,is_starred:true});
  });
  test("sparse delta records do not clear omitted flags", () => {
    expect(mailboxUpdate({is_read:true})).toEqual({is_read:true});
    expect(mailboxUpdate({external_id:'id'})).toEqual({});
  });
});