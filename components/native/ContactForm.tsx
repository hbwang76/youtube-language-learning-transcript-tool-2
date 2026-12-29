"use client";

// The contact form (the platform contract: form[data-shipsite-contact], a
// message field, an email field for the reply, a submit button and a status
// line). It posts to the site's own Worker, which stores the message in D1
// and reports back; the status line says whether the message was stored.
import { useState, type FormEvent } from "react";
import { track } from "@/lib/shipsite-events";
import { uiStringsFor } from "@/lib/ui-strings";

type Ui = ReturnType<typeof uiStringsFor>;

export default function ContactForm({ ui }: { ui: Ui }) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    setPending(true);
    setStatus("");
    track("contact_send", {});
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", accept: "application/json", "x-requested-with": "fetch" },
        body: JSON.stringify({ email, message }),
      });
      const body = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (response.ok && body?.ok) {
        setStatus(ui.contactStatusSent);
        form.reset();
        track("contact_result", { ok: true });
      } else {
        const code = body?.error ?? "error";
        setStatus(
          code === "rate_limited"
            ? ui.contactStatusLimited
            : code === "invalid_message" || code === "invalid_email"
              ? ui.contactStatusInvalid
              : ui.contactStatusError,
        );
        track("contact_result", { ok: false, reason: String(code) });
      }
    } catch {
      setStatus(ui.contactStatusError);
      track("contact_result", { ok: false, reason: "network" });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="ss-form ss-contact" data-shipsite-contact onSubmit={submit}>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-email">{ui.contactEmailLabel}</label>
        <input className="ss-field-control" id="contact-email" name="email" type="email" autoComplete="email" required />
        <p className="ss-field-hint">{ui.contactEmailHint}</p>
      </div>
      <div className="ss-field">
        <label className="ss-field-label" htmlFor="contact-message">{ui.contactMessageLabel}</label>
        <textarea className="ss-field-control" id="contact-message" name="message" rows={7} required />
        <p className="ss-field-hint">{ui.contactMessageHint}</p>
      </div>
      <button className="ss-primary" type="submit" disabled={pending} aria-busy={pending}>
        {pending ? ui.contactSending : ui.contactSubmit}
      </button>
      <p className="ss-form-status" data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}
