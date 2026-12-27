# Reset email: the new template (for later)

Status: NOT used yet. Nothing was changed in Supabase. The owner or Claude chat pastes it when he decides.

## Why
The Forgot screen of design 105 says "We sent a 6-digit code". Today's email holds only a link. The link still works:
it opens `reset-password.html` on "Choose a new password". The code works only after this template is in Supabase.
One email can hold both. Using one of them ends the other, because they are the same one-time token.

## Where
Supabase dashboard, Authentication, Emails, "Reset password".

**Subject**

```
Your NicheInk code: {{ .Token }}
```

**Body**

```html
<h2>Set a new password</h2>
<p>Someone asked for a new password for your NicheInk account.</p>
<p>Your code:</p>
<p style="font-size: 28px; letter-spacing: 6px; font-weight: 600;">{{ .Token }}</p>
<p>Type it on the NicheInk page where you asked for it. Or use this link:</p>
<p><a href="{{ .ConfirmationURL }}">Set a new password</a></p>
<p>The code and the link work once and for 1 hour. NicheInk never asks you for this code by phone or message.</p>
<p>You did not ask for this? Do nothing. Your password stays the same.</p>
```

If the code should not show in a phone's notification, use the subject "Set a new NicheInk password".

## Check these settings before you save it
1. **Email OTP length** (Authentication, Sign In / Providers, Email): must be **6**. The page has 6 boxes.
2. **Email OTP expiration**: the text says 1 hour (3600 seconds). If the setting is different, change the text.
3. **Minimum interval per user**: **60 seconds**. Supabase refuses a second email to the same person before that.
   "Resend in" on the Code screen counts the same 60 seconds. The setting can be changed only with your own mail server
   (SMTP). If you change it, change the page too (`cd: 60` in the 4 log in files).
4. **Redirect URLs**: `https://nicheink.com/reset-password.html` stays in the list (today's link needs it).
   Add `https://nicheink.com/login.html` before sign-ups open: the confirm email leads there.

## Test after the change (test account only)
1. Forgot password, type the code from the email: "Choose a new password" shows.
2. Wait 60 seconds, ask again, use the link in the email: the same screen shows.
3. Use the same code a second time: "That code is wrong or too old. Check it, or ask for a new one." shows under the boxes.
4. Settings, "Change password": the email comes, and its link works.
