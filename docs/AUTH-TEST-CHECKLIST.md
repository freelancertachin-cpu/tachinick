# Signed-in production test checklist

Site: https://tachinick-880ab.web.app/
**Status: NOT RUN.** Nothing below has been confirmed with a real signed-in request. Automated tests use fake backends and do not count as proof.

Use test text and a non-sensitive photo. Never paste tokens, keys or passwords into notes or screenshots.
Fill in the Result column with PASS or FAIL, plus the date and device.

## 1. Google sign-in
| # | Step | Expected | Result |
|---|---|---|---|
| 1.1 | Signed out, open AI Translator and submit text | Asks you to sign in; no output | |
| 1.2 | Sign in with Google | Returns signed in; name shown on the account page | |
| 1.3 | Reload, then close and reopen the browser | Still signed in | |
| 1.4 | Sign out | Account data leaves the screen; AI tools ask to sign in again | |
| 1.5 | Repeat 1.2 on a phone | Sign-in completes | |

## 2. Gemini (needs sign-in)
| # | Step | Expected | Result |
|---|---|---|---|
| 2.1 | Translate Bengali to English and back | Correct meaning; names, numbers and links kept | |
| 2.2 | Translate Banglish with auto-detect | Natural output | |
| 2.3 | Translate a long text (about 4,000 characters) | Complete result | |
| 2.4 | Writer: generate, rewrite and grammar, in two tones | Relevant text in the chosen language | |
| 2.5 | Hashtags for two platforms | Related tags, no duplicates, copy works | |
| 2.6 | Turn the network off and submit | Clear error; no old or made-up output | |

## 3. ClearBackdrop (needs sign-in)
| # | Step | Expected | Result |
|---|---|---|---|
| 3.1 | JPG under 8 MB | Transparent PNG result | |
| 3.2 | PNG and WebP | Transparent PNG result | |
| 3.3 | Download and open the file | Background is really transparent | |
| 3.4 | File over 8 MB | Rejected before upload | |

## 4. Limits
| # | Step | Expected | Result |
|---|---|---|---|
| 4.1 | Send more than 20 requests within one minute | "Too many requests" message with a wait time | |

## 5. Account data
| # | Step | Expected | Result |
|---|---|---|---|
| 5.1 | Save a favourite, sign in on a second device | Favourite appears | |
| 5.2 | Sign in as a second user on the same device | The first user's data is not visible | |
| 5.3 | Link in Bio: publish | Expected to say the rules do not allow it until the proposed rules are deployed. Record what happens | |

## Evidence
After the run, check the Cloudflare Worker logs for `tachinick-api`: signed-in calls should show status 200 (429 for test 4.1).
