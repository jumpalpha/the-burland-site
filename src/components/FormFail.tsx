import { SITE } from "@/lib/site";

// Shown when a form can't be sent. The visitor's typing stays in the form, and these buttons
// let them send it another way in one tap.
export function FormFail({ msg, mailto }: { msg: string; mailto?: string }) {
  return (
    <div className="notice err" role="alert">
      <p style={{ margin: "0 0 10px" }}>{msg}</p>
      <div className="fail-actions">
        {mailto && <a className="btn btn-dark btn-sm" href={mailto}>Email my details</a>}
        <a className="btn btn-line btn-sm" href={`sms:${SITE.phoneE164}`}>Text us</a>
        <a className="btn btn-line btn-sm" href={`tel:${SITE.phoneE164}`}>Call {SITE.phone}</a>
      </div>
    </div>
  );
}
