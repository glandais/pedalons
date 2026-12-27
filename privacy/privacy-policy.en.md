# Privacy Policy

**Last updated: December 27, 2026**

This privacy policy describes how Pedalons ("we", "our", "us") collects, uses, and protects your personal data when you use our platform (website, mobile app, GPS device extensions).

For any questions about your personal data, you can contact us at: **privacy@pedalons.fr**

---

## 1. Data We Collect

### Account Data

When you create an account, we collect:

- **Email address**: for authentication and service-related communications
- **Display name**: chosen by you, visible to your team members
- **Profile picture** (optional). In the mobile app, you pick it with the system picker: the app receives only that photo, and has no access to the camera or to the rest of your library.
- **Preferences**: units, theme, language, time zone, notification settings, and whether other members may write to you about your classified ads (yes by default, can be turned off under **Profile → Privacy**). Units, theme, language and time zone are stored in your account only once you choose them; until then, your browser's or device's setting applies. We use your language and time zone to write and date our emails and notifications (failing that: the language of the page you made the request from or the sender's language, and Paris time).
- **Acceptance of the terms of service**: the date on which you accepted them at sign-up, kept as proof of that acceptance
- **Account status data**: whether your email address has been verified and the date of that verification, the date your account was created and last modified, the site (domain) your account belongs to, and — for the small number of accounts that administer the platform — an administrator role flag.
- **Team memberships**: your teams, your role in each (member, organiser, administrator) and the date you joined. Who can see the member list: see "Visibility Within the Platform" in section 4.

### Teams Coming from Biketeam

A Biketeam team administrator can transfer their team to Pedalons. Our server then fetches the team's content directly from Biketeam: pages (including the contact details they show), places, routes, rides, trips, publications and images. **No member data is transferred**: no accounts, memberships, registrations or comments. The Pedalons account that confirms the transfer becomes the team's administrator and the author of everything imported; members then join the team through the usual invitation link. For each transfer request we record the account that confirmed it, the Biketeam team concerned, the dates and the outcome.

### Authentication Data

To secure access to your account, we process:

- **Password** (if you set one): stored only as an irreversible hash, never in plain text, and never sent by email.
- **Passkeys**: the private key stays on your device and is never transmitted to us. We keep the public key and its technical data (including the authenticator model), the device label you give it, and the dates it was created and last used.
- **Sessions**: a sign-in token, hashed on our servers, valid for 30 days, or 90 days for a Karoo or Garmin GPS head unit, which is not connected continuously. Where it is stored on your device: see "Data Stored Locally on Your Device".
- **One-time passwords (OTP)**: hashed, valid for 5 minutes, and invalidated after 5 wrong attempts.
- **Links sent by email** (sign-up verification, email change, password reset): hashed, single-use tokens, valid for 24 hours (1 hour for a password reset). At sign-up, your email address, your name and the date you accepted the terms are held pending: the account is only created, with the password you choose on the page the link opens, once you follow that link, and a new address is only applied once you follow its own.
- **GPS device pairing codes**: temporary codes (10 minutes) to connect a Karoo or a Garmin.
- **Failed attempts**: each wrong password and each unknown pairing code is recorded with its date, to block repeated guesses for a few minutes. We record neither the password nor the code tried, nor your email address in clear (only an irreversible fingerprint), nor your IP address; for a pairing code entered while signed in, your account's technical identifier.
- **Calendar token**: if you subscribe to the calendar, a random token embedded in your feed address, which expires after 90 days without your calendar application fetching it. It is stored in readable form so that your calendar application can use it; you can regenerate it at any time (see "Calendar subscriptions" in section 4).
- **Signing in from a team's site**: on the site of a team that has its own domain name, signing in happens on the main site: it learns which team site you come from and which page you return to. A single-use code, valid for 2 minutes, brings your sign-in back to the team's site; the session opened this way is only valid on that site.
- **Applications you declare** (if you develop an application that connects to Pedalons): its name, its identifier, its return addresses and its dates. Its name and identifier are shown to anyone it asks for access; your name never is. The platform's administrators can see who declared it.
- **Applications you authorise**: for each one, the application, the permissions you gave it (for example "Read your teams"), and the dates of your agreement and of its last use. They are used so that we do not ask for your agreement again as long as the application asks for nothing more.

### Session Data

Each time you sign in, we record:

- **IP address** and **user agent** (browser/device type): for account security and suspicious activity detection.
- **Last login date** and **last session usage time**.
- **Server logs**: date and time, IP address, browser or device, requested page and response code, sometimes your email address and technical identifiers. They are used only for security, abuse detection and troubleshooting — never for profiling or advertising. Your location and your sign-in tokens are never written to them. The website's audience measurement requests are not in them (see "Website Audience Measurement" below). Kept for 14 days (see section 6).

### Website Audience Measurement

On the website, we count page views, to know which sites and which pages of the platform are used, with an audience measurement tool we host ourselves. The mobile app and the GPS device extensions do not measure audience.

- **What is counted**: page views, not visits or visitors. For each page view: the site (its domain name); the type of page (for example "ride details") and whether that type of page is open to everyone or members only; for a team page, the team's identifier (the one in its address on pedalons.fr), private teams included, even on a club's own domain; for the first page displayed only, the site you came from, reduced to its domain name; your browser's family and major version, your system, your screen's size category (phone, tablet, computer, large screen; never its exact width) and your country.
- **What is never counted**: the page's full address, the ride, route, post or page you viewed, the address's parameters (invitation links, sign-in links…), the page title, your account, your teams, or whether you are signed in.
- **No cookie, no identifier**: no cookie is set and no visitor or session identifier is computed: two page views cannot be linked to each other, neither on the same site nor from one club's site to another.
- **Your IP address is not kept**: it is used for a few seconds, in memory, to work out your country on our servers, with no third-party service, and to filter out bots and abuse; it is never written to the statistics.
- **Counters, not a record per page view**: for each page we keep hourly or daily totals, and each characteristic (browser, system, screen, country, referring site) is counted separately. Only the data controller looks at these statistics; they are shared with no one, and not cross-referenced with the platform's other data.
- **Duration**: 24 months (see section 6). Requests recognised as coming from bots are not counted.
- **Objecting**: see section 7.

### Location and GPS Data

When you create or view routes:

- **GPS tracks**: coordinates (latitude, longitude, altitude) taken from GPX files you import or from routes you draw with our route planner (where your site or team has turned it on). The points you place are sent to our self-hosted routing engine.
- **GPX files you import**: we keep only the track and its waypoints (position and name). Timestamps, sensor measurements (heart rate, cadence, power, temperature) and the file's metadata (author, email address, device) are removed before anything is stored, and so appear in none of the files we keep, offer for download or send to your GPS services. The same goes for a GPX or FIT file attached to a post as a plain attachment: we keep only the track and its points, and a FIT file is rewritten as a course (without laps, sessions or device information).
- **Waypoints**: names and coordinates of places you add.
- **Team location** (optional): geographic point representing your team's location.
- **Ad and meeting-place locations**: the address or map point you attach to a classified ad or to a meeting place. The map point of an ad is shown to other members only as an approximate area (see "Classified ads" below). For a location entered as text, choose a nearby landmark rather than your home if you do not want your address visible to your team.

We do not continuously track your movements, and we never store a location history. Two features read your current position:

- **Garmin Edge app**: when its main screen is shown, it sends the device's position to our server to sort your team's routes by distance. It requires the Garmin "Positioning" permission, granted at installation.
- **iOS/Android app**: only if you tap "Around me" in the routes list. It then reads your approximate position once, never in the background, and sends it with the route-list requests while that filter is on. It does not save it on your phone.

These coordinates are used only for that sorting and filtering: they are not stored in your account, in our database, or in our logs. Our website and our Hammerhead Karoo extension do not access your device location.

### GPX Analysis Tool

Our GPX tool lets you analyse a GPX file, or a route you draw, without attaching it to a team; it requires an account. For each file analysed we store the file (cleaned as described above), its derived files (simplified GPX, FIT, map image), its statistics, its name and a link to your account, to show you your history in "My files". These files are deleted automatically after **30 days**, or sooner if you delete them.

**Anyone who has the link can see the file.** Each analysed file gets a long random address that is impossible to guess. Anyone holding it — including without an account — can view the track on a map, see its statistics and download it as a GPX or FIT file. Only you can modify or delete it. Share the link only with people you want to give the track to, and delete the file if the link has been shared more widely than you intended.

### Content You Create

- **Rides**: title, description, date and time, pace groups, associated route, meeting and finish places, publication status (draft, published, cancelled) and scheduled publication date.
- **Trips**: multi-day trips and their stages (title, description, dates, routes, start and finish places).
- **Sign-ups (participations)**: the ride or trip, the pace group you chose, and the date of your registration. Your display name and profile picture then appear in the participant list, visible to the members of the team. Anyone who is not a member of the team, logged in or not, only sees the number of participants, even when the ride or trip is public. Cancelling your registration deletes the record.
- **Roll call at the start**: if your team's administrators turn this feature on (it is off by default), your group's captain or the organizers can tick that you are present at the start of a ride you signed up for. We store the time of that tick with your registration, without recording who made it. Only the team's organizers, your group's captain and the platform's administrators see it; other members and external applications do not. It is erased 30 days after the start, or as soon as you leave the group, and is used for no statistics.
- **After a ride**: for each group, a short text about who came (120 characters at most) and a free text about the ride (2,000 characters at most), written by the group's captain or by the organizers. They may be about you. Only the team's members and the platform's administrators read them, with the name and picture of the last person who wrote them; they are not sent as notifications, to the team's chat channel or to external applications. You can report a text; the report keeps a copy of it. The team's administrators can turn this feature off: the texts already written are then hidden, but kept.
- **Posts**: title and text in Markdown format.
- **Comments**: text attached to a post, ride, trip or route.
- **Discussion messages**: if messaging is on in your team, see "Messaging" below.
- **Classified ads**: title, description, photos, type (sale, purchase, rental), price, rental period, and the location you enter (free text and/or a point on the map). Ads are only visible to signed-in members of your team, never publicly. We store exactly the point you place, but only you and the platform administrators see it exactly; other members see only an area about 1 km across. Location text you type is shown as you typed it. Attached photos carry no GPS position (see "Photos and images").
- **Messages about a classified ad**: "Reply to the ad" emails your message (up to 2,000 characters) to the ad's author, along with your display name, the ad's title and a link to it. Your email address is set as the reply address: the author sees it and can reply to you; theirs is never shown to you. We do not keep the text of the message: we record only that you wrote about that ad, and when, to limit abuse (at most 10 messages per hour).
- **Team pages**: the "about" page and any additional pages your team publishes.
- **Ride templates**: reusable ride models (title, description, pace groups) saved by your team's organisers.
- **Places**: names, postal addresses, links and coordinates of meeting and finish points you save for your team.
- **Routes**: name, distance, elevation gain and loss, hilliness, surface type, GPS tracks and waypoints, and two derived files (simplified GPX and FIT) for sending to a GPS device.
- **Photos and images**: the files you upload, with their original file name, format and dimensions. Before storing an image (photo, avatar, logo, attachment), we re-encode it: only the picture itself is kept, and all the metadata added by your device or software is gone, including the GPS position where the photo was taken, the date and the device model. Re-encoding may slightly lower the quality; some formats are converted to JPEG, and an image we cannot re-encode is refused. Other attached files (PDFs, documents…) are kept as you upload them, with their metadata. Videos are not accepted: they carry the place and time they were filmed, sometimes the whole path recorded by the camera, and we cannot reliably strip them of it.

Every item above is stored together with the identity of the account that created it and the creation and last-modification dates.

### Team Invitations

A team administrator can invite someone by email address, whether or not that person has an account. We store the invited address, the team, the role offered, the inviting administrator, the invitation's status and dates, and who accepted or revoked it; the link sent is stored only as a hash. The invitation email shows the administrator's display name and the team name; the number of invitation emails a single address can receive per day is limited. Nobody joins a team without accepting, and creating an account does not accept an invitation. The team's administrators can see the invitations sent, with each address and its status. Validity and retention periods: see section 6.

A team administrator can also create an invitation link, to share themselves: no email is sent, and anyone who has the link can join the team with the Member role. We store this link in readable form, so that it can be copied again, with the team, the person who created it and its dates. It is deleted as soon as it is revoked or replaced, or after its end date.

### Requests to Join a Team

You can ask to join a visible team that is not open to everyone. We store the team, the date, the status of the request and the optional message you add (280 characters at most). The team's administrators, and the platform's administrators, see your display name, your picture and your message, even though you are not a member; the other members, organizers included, do not. The team's administrators receive a notification with your name, without your message, in their inbox and, depending on their settings, as a push notification; it is sent neither by email nor to the team's chat channel. Applications they have authorised do not receive it.

You can withdraw your request while it awaits an answer. You receive the answer in your inbox and, depending on your settings, as a push notification, without the name of the person who decided; after a refusal, you can send a new request after 30 days. Your message is erased from the request as soon as it is accepted, declined or withdrawn. The administrators' notification, with your name, is removed from their inbox if you withdraw your request, if it stays unanswered for 90 days or if the team becomes private; otherwise it stays there, like any notification, for up to 90 days.

A team administrator, or a platform administrator, can report a pending request. The report then keeps its own copy of your name and message, even after the request is answered or withdrawn, and follows the rules in "Reports and Blocks".

### Messaging

If messaging is on in your team (off by default), each ride has a discussion, in place of the comments, and each group can have its own.

- **What we store**: the text of your messages (at most 5,000 characters), their date, the message you are replying to, whether you edited or deleted it; for each discussion, how far you have read and your notification setting. Other members do not see what you have read.
- **Who reads**: a ride's discussion is read by the team's members. A group's discussion is read by the people registered in that group, its captain and the team's organizers; leaving the group removes the access. Someone who joins also reads the earlier messages. The input field always says who will read.
- **Encryption**: the text is encrypted in our database and its backups, with a key held by our server. This is not end-to-end encryption: the server decrypts messages to show them to the people allowed to read them.
- **Platform administrators**: they have no special access to discussions in the service. They only read those of the teams and groups they belong to, and reported messages.
- **Reporting**: reporting a message sends its text and up to five messages before it, as you see them, with their authors' names. They are read by the team's organizers and administrators and by the platform administrators, and encrypted like the messages.
- **Notifications**: a push notification says who wrote and in which discussion, never the text. Messages are sent neither by email nor to the team's external chat channel.
- **Existing comments**: when messaging is turned on, the comments on the team's rides become messages, with their author and date. If it is turned off, the messages of ride discussions become comments again; those of groups stay encrypted and nobody can read them in the service any more.

### Notifications

When something happens in your teams — a new ride, trip or post, a change to or cancellation of a ride you signed up for, a reminder before a ride, a sign-up to a ride you organise, a comment or reply, an invitation, a request to join a team and its answer, a report to moderate — we create a notification for you. It keeps its type, the dates it was created and read, and a copy of what it is about, taken when it was created: the name of the member who triggered it, the team's name, the title and date of the item concerned, and, for a comment, an extract of up to 280 characters.

Every notification appears in your inbox, on the website and in the app; depending on your settings, per type and per channel, it can also be sent to you by email or as a push notification. You can also receive your non-urgent emails as a daily digest, and mute a team (its announcements no longer reach you, while notifications that concern you personally still do). We store these choices, as well as the channel, status and date of each email or push send.

If you allow push notifications, we store, for each phone or browser: a push token issued by Google Firebase Cloud Messaging that identifies the installation or the browser, not you as a person; the platform; the device name or model (on the website, the browser and the system); the app version; and the dates it was registered and last seen. Permission is only requested when you choose, never at launch, and you can withdraw it at any time in your device's, browser's or notification settings.

**Number of people who can be reached.** So that a team knows whether to tell people another way, we count, at the time of display, the people who have a device registered for push and have not turned off that type of notification. Someone cancelling a ride sees this number for the people registered in it; team administrators see it for all the members, leaving out the people who muted the team. We only show a number rounded down to ten, never who, and nothing below 10 people, or when fewer than 3 people can, or cannot, be reached, or once a group of the ride with people registered in it has left. This number is not kept and is not passed on to external applications.

Push notifications show their title and text on your device, and, depending on your settings, on the lock screen; for a comment, this text includes its author's name and an extract. If you do not want it visible, change your lock-screen settings or turn off push for these types.

**Messages to the people registered in a ride.** Someone who can edit a ride can write a short message (280 characters at most) to the people registered in it. We keep the text, its author, the ride and the date for 90 days. Only the recipients receive it, in their inbox and, depending on their settings, as a push notification; the text of that push notification is then the message. It is sent neither by email nor to the team's chat channel. An application you authorised to read your notifications can read it.

**Team chat channels**: a team's administrators can connect it to a chat channel (Slack, Discord, Mattermost) or to any HTTPS address of their choice. The team's announcements (a ride, trip or post published, a ride or trip cancelled or changed) are then posted there, with the name of the member who triggered them, the team's name, the title and date of the item, what changed, and a link. Everyone with access to the channel can read them, and the service keeps them under its own rules. They can connect a second channel, where the text of the comments left on the team's rides and trips is posted, with the title and date of the item and a link, without the name of whoever wrote them; everyone with access to that channel can read them, even for a private team. We record whether each message was delivered, and when.

### Reports and Blocks

To make moderation possible (see section 6 of the terms of service), we record:

- **Your reports**: who reported (you), what is reported (the content or the member, and the team concerned), the author of the content or the member concerned, the reason you chose, the optional message you add, a **copy of the reported text** (at most 1,000 characters; a text written after a ride is kept whole), and the decision taken (content removed or report dismissed, by whom and when). The copy lets the decision be checked even if the content has since been edited or deleted.
- **Your blocks**: who blocked whom, and since when.

Who can see them:

- **Your identity as a reporter** is visible **to the Pedalons team only**. It is never shown to the team's organizers, to the author of the content, or to the reported member.
- **The team's organizers and administrators** see the reported content, its author, the reasons, and the messages added, but not who reported it. A message can identify you by what it says: write it knowing they will read it. An organizer who is the subject of a report does not see it.
- **A report about a request to join a team** is visible, within the team, to its administrators only: organizers do not see it.
- **Your blocks** are visible to you only. The blocked person is not told, and nothing in the service reveals it to them.

Content reported by at least three members is hidden from members until a moderator has decided. The notification that alerts moderators to a report contains only the team's name, never the reported content or the reporter's identity.

**Publication filter**: when you publish, your text is compared with a short list of abusive or hateful terms. If it contains one, publication is refused and the text is not stored; the refusal has no other consequence for your account.

### Problem Reports and Error Reports

To fix bugs, we receive:

- **Your problem reports or suggestions** ("Report a problem", on the website or in the app): the text you write, the platform and the app version, and, if you leave the "Attach technical information" box checked, the page or screen displayed, the team you are viewing, the device's system and model or the browser, the language, the time zone, and a log of your last actions in the app (pages visited, failed requests, errors). The form shows you exactly what will be sent.
- **Automatic error reports** (on the website and in the mobile app): when the app hits an unexpected error, it sends the technical description of the error, the same technical information and the log of your last actions. You can turn this off in **Profile → Privacy** or, without an account, at the top of this page, on the website as in the app.

On the website as in the app, both also work **without signing in**. In that case, all we keep is: the text you write and the description of the error, in which our servers mask e-mail addresses, phone numbers, IP addresses and web addresses before anything is stored; on the website, your browser's name and major version and your system; in the app, your system and its major version (for example "Android 15") and the app's version, but neither the device model, nor its build number, nor your time zone; the language; the type of page or screen displayed (for example "/teams/…"); and, among your last actions, the failed requests only. The app shows you what will be sent before any report. An error report made without signing in in the app but sent later, once a session is open on that phone, goes out under that session, with the full information described above. Your IP address is used, in memory and for at most one hour after you last sent something, to limit how many reports are sent; it is neither kept with the report nor sent to GitHub (it appears in the server logs described above, as for any request). A name you write in the text cannot be detected: please do not include any.

The log contains no password, no form content and no web address parameter; any sign-in token or e-mail address found in it is masked by our servers before anything is stored. This information reaches the Pedalons team as tickets in a **private** GitHub repository (see section 4), where you are designated by a technical identifier, never by your name or e-mail address.

### Android App Testing

Until our Android app is published on Google Play, you can ask to test it from the Apps page while signed in. We record your request, linked to your account: its date, the language of our emails, and the dates on which your access was opened and the link sent. An internal email tells the Pedalons team, with your display name and email address. We then add your address, by hand, to the testers' Google group (Google Groups), which opens access to the test on Google Play; Google processes it under its own privacy policy. The link is sent to you by email. To withdraw your request and leave the group, write to privacy@pedalons.fr.

### Third-Party GPS Service Connections

If you connect an external GPS service (Hammerhead, Garmin, Wahoo):

- **OAuth access tokens**: encrypted before storage. We never store your credentials (username/password) for these services.
- **External user ID**: where the service provides one (Hammerhead and Garmin do, Wahoo does not), to link it to your Pedalons account.
- **What we send**: a route's track and name to your account on the service, in two cases only:
  - **on request**, when you choose to send a route; it then stays on your account on the service;
  - **automatically**, if you turn on "automatic sending" for that service (off by default, set service by service): the route of each ride you are signed up for that starts within 7 days, named after the date, the group and the route, and that of each stage of the trips you are signed up for that starts within 7 days, named after the date, the trip's name and the stage's name. We update it if the route changes, and remove it from your account on the service 24 hours after the start, if you withdraw, if the ride or trip is cancelled or no longer concerns you, and as soon as you turn automatic sending off, disconnect the service or delete your Pedalons account.

  Wahoo also receives the start point, distance, climb and descent, and a fingerprint of the file (to avoid duplicates). Connecting Wahoo asks for permission to read your profile (Wahoo requires it) and to create routes; we do not read your Wahoo profile or activities.
- **Sending record**: for each route sent, the identifier the service gave it, a fingerprint of what was sent and the sending dates, so that we update or remove it rather than create a duplicate.
- **No activity data, no AI**: we do not read your Garmin activities or health data. No data received from Garmin is processed by an artificial intelligence system, or used to train, evaluate or improve one.

### Data Stored Locally on Your Device

**In your web browser**: the cookies and local storage used by the website are listed in section 8. In addition, the log of your last actions (200 entries at most) is kept in memory while the page is open, for a possible problem report; it only leaves your device in the cases described in "Problem Reports and Error Reports".

**In the mobile app:**

- **Your session token**: held in your device's secure storage, and deleted when you sign out. The app does not use cookies.
- **Display preferences**: a copy of your theme, language and units (the value saved in your account takes precedence), plus your map settings and the layout of the routes list.
- **Image and map caches**: the photos and avatars displayed (including your teams' private photos) and the map images, kept in the app's storage so they do not have to be downloaded again, and cleared when you uninstall the app or clear its data.
- **Files you download**: a route or an attachment you download is saved in the app's temporary folder, then handed to the share sheet; it stays there until the system clears it or you uninstall the app.
- **Push token**: the Firebase Cloud Messaging component keeps an installation identifier and a push token on the device. They remain after you sign out, because they identify the installation rather than you, but our server then stops using them for your account.
- **Log of your last actions and error reports**: your last actions (200 entries at most), the error reports not yet sent and your automatic-error-report setting. None of this leaves your phone except in the cases described in "Problem Reports and Error Reports".
- **Messages not sent yet**: a discussion message written without a network stays in the device's encrypted storage and is sent once the network is back. If it could not be sent within 24 hours, the app asks you to send it again or erase it.
- **Roll-call ticks not sent yet**: if you call the roll without a network, the people's identifiers (never their names) and your ticks stay on the device until they are sent, for 30 days at most, even after you sign out; past that, they are erased as soon as you open the app again. If some ticks could not be sent, only their number is kept, until you close the message that says so.
- **No backup**: on Android, the app's data is excluded from cloud backup and from transfer to a new device.

**On your GPS device (Karoo, Garmin)**: the Pedalons extension stores only your session tokens and their expiry (plus, during pairing, the temporary code), in its private storage, without additional encryption: anyone with access to the unlocked device or to a backup of it could read them. No ride or route content is kept on it. Signing out on the device erases the tokens from the device only: the session stays valid on our servers until it expires (90 days). To end it immediately, for example if you lose the device, use "Sign out of every device" under **Profile → Sign-in and security**, on the website or in the mobile app.

---

## 2. How We Collect Your Data

- **Directly from you**: when you create an account, fill in your profile, import GPX files, create content, or connect a GPS service.
- **Automatically**: IP address and user agent during sign-in; session cookie to maintain your authentication; server logs as described in section 1; on the website, audience measurement as described in section 1 ("Website Audience Measurement"); and, unless you turn them off, automatic error reports, signed in or not (see "Problem Reports and Error Reports").
- **From the platform Pedalons succeeds**: a Biketeam team administrator can have their team's content transferred from Biketeam's server, as described in section 1 ("Teams Coming from Biketeam").
- **From other members**: a team administrator who invites you gives us your email address (see "Team Invitations"); a member who reports you or your content gives us the reason, their message and a copy of the reported text (see "Reports and Blocks").

Apart from these cases, **we do not collect data from third parties**: we never buy or rent data, and we collect nothing from social networks.

---

## 3. Why We Use Your Data

For each purpose, the legal basis (GDPR) it rests on:

- **Provide the service (account, authentication, navigation)**: Performance of contract
- **Display your team's routes, rides, trips and other content**: Performance of contract
- **Send verification emails and sign-in codes**: Performance of contract
- **Show notifications about your teams in your inbox on the website and in the app**: Performance of contract
- **Send you notifications by email, according to your notification settings**: Performance of contract (adjustable at any time, per type)
- **Notify you on your phone or in your browser (push notifications)**: Consent (permission granted on the phone or in the browser); you can withdraw it in your device's or browser's settings, or turn push off per type in your notification settings
- **Post the team's announcements and, if it chooses, the comments on its rides and trips to the chat channel its administrators connected**: Legitimate interest (the team's interest in informing its members)
- **Relay messages about classified ads**: Performance of contract
- **Deliver and show discussion messages, if messaging is on in your team**: Performance of contract
- **Roll call at the start, if the team turns it on**: Legitimate interest (knowing who left with the group); you can object by asking the team or writing to us
- **Tell a team how many people get its push notifications**: Legitimate interest (telling the others another way); you can object by writing to us
- **Team invitations**: Legitimate interest (the team's interest in inviting its members)
- **Requests to join a team**: Performance of contract (handling the request you make)
- **Moderate content: handle reports, apply your blocks, filter abusive terms at publication**: Performance of contract (terms of service) and legitimate interest (protecting members)
- **Keep proof that you accepted the terms of service**: Legitimate interest
- **Secure your account (suspicious session detection)**: Legitimate interest
- **Sync your routes with connected GPS devices**: Consent (voluntary connection; for automatic sending, turning it on, service by service, which you can withdraw at any time by turning it off)
- **Display maps (map backgrounds downloaded by your device from the chosen provider)**: Legitimate interest
- **Approximate location ("Around me", optional, mobile app)**: Consent, given through the operating-system permission prompt; you can withdraw it in your device settings
- **Provide your personal calendar feed to the calendar app you choose**: Consent (voluntary subscription)
- **Give you access to the Android app's test**: Consent (voluntary request)
- **Handle your problem reports and fix the app's errors**: Legitimate interest (reliability of the service; automatic reports can be turned off)
- **Measure the website's audience, anonymously and in aggregate**: Legitimate interest (exempt from consent); you can object, see section 7
- **Continue the service for teams coming from the previous platform**: Legitimate interest
- **Operate and support the platform**: Legitimate interest

We **never** use your data for:
- Targeted advertising
- Selling, renting or sharing it for commercial purposes
- Automated profiling or automated decision-making
- Tracking you across sites, or usage statistics tied to your account

---

## 4. Data Sharing

### Visibility Within the Platform

- **Team content** ("team"): visible to the members of that team. Drafts and unpublished items are visible only to the team's organisers and administrators.
- **Unlisted content** ("unlisted"): not shown in public lists, search results or directories, but readable by anyone who has the link, including people without an account. Treat an unlisted link as semi-public: we cannot prevent it from being forwarded.
- **Public content** ("public"): content set to "public" in a public team is accessible to anyone on the internet, without an account and without logging in. Such pages may be indexed by search engines and displayed as link previews in social networks and messaging apps. They show the number of participants of rides and trips, never their names or profile pictures, which are reserved for the members of the team.
- **A team's member list**: administrators see all of it (display name, picture, role, join date) and can search it by email address; organisers see names and pictures, so that they can choose a group leader; other members see it only if the administrators turn on the member directory (off by default). Email addresses are never shown to other members. Administrators can also download it as a file (display name, role, join date, without email addresses); the team is then responsible for that file, which we can neither update nor erase, even if you leave the team or delete your account.
- **Your display name and profile picture** are visible to the members of your teams, wherever they appear (participant list, leader of a group, posts you sign, comments, messages, texts written after a ride). Someone who is not a member of the team does not see them, even on public content. Four exceptions: the person you invite to a team sees your name; the administrators of a team you ask to join see your name and picture (see "Requests to Join a Team"); the announcements sent to the team's chat channel name the member who triggered them (see "Team chat channels" below); and your picture file is served from an address that does not require logging in: anyone who has that address can open it. Choose your picture accordingly; you can remove your picture at any time.
- **GPX tool files**: accessible to anyone who has the link, without an account (see "GPX Analysis Tool" in section 1).
- **Link previews**: when a link to a route, a ride or an analysed GPX file is pasted into a messaging app, a social network or a chat tool, that platform fetches the preview image we publish — for a track, a map of the track with its name, distance and elevation — even if nobody clicks. Do not share the link if the track starts at your home.
- **Images hosted elsewhere**: the text of a ride, a post or a page can show an image by its address on another site, instead of an image uploaded to Pedalons. Your browser or the app then downloads it directly from that site, which receives your IP address, the time and the image's address, as for any image on the web; no information from your account is sent to it. That site is not a Pedalons processor and applies its own rules.
- **Calendar subscriptions (ICS)**: your personal calendar link works without logging in: anyone who obtains it can read the rides and trips you can see, including team-only ones. A hosted calendar service (Google Calendar, Apple Calendar, Outlook, …) fetches the feed on its own servers and stores its content (titles, dates and links of rides and stages, your team names); we have no control over what it does with it. Treat the feed address as a password: it stays valid as long as a calendar application fetches it; it expires after 90 days without a fetch, and regenerating it immediately invalidates the old one.
- **Team chat channels**: if your team's administrators have connected one (see "Notifications" in section 1), the team's announcements, with the name of the member who triggered them, are posted there, and, where applicable, so are the comments, without the name of their author. The team chooses the service, which receives them as a recipient acting under its own terms, not as our provider.
- **External applications you authorise**: an application published by a third party can ask for access to your account. There are three cases, and the authorisation page says which one applies: a person registered on Pedalons declared the application, and the page shows the name and identifier registered; the application (for example an online AI assistant) describes itself in a document published on its own site, and the page shows the name it gives itself and the site that answers for it; or it is "Pédalons MCP", our own program, which you run yourself on your computer to connect an AI assistant. The return address must always be one of those the application announced, and nothing is opened to it without your agreement. The authorisation page lists, in plain words, what the application asks for: to recognise you, access your profile, your email address, read your teams, take part, organise or administer. It receives only what you accept, and never more than your role allows in each team. An application that asks to recognise you also learns the time of the sign-in you authorise it with, and may ask you to sign in again. Pedalons remembers your agreement and asks again only if the application asks for more, and always for an application installed on your device or that nobody declared. If you connect an AI assistant, the answers it asks Pedalons for go to its publisher: they may contain what you see in your teams, including the names of other members. An external application can never change your email address, export your data, delete your account, authorise another application in turn, see your passkeys and your devices, set up the synchronisation of your GPS services, permanently delete content, see a team's invitations, manage its invitation link, send or withdraw a request to join a team, see the requests received or answer them, read or write what is told after a ride, read or write in a group's discussion, see or make the roll call, see how many people get push notifications, or, in a team you administer, link or change its chat channel, invite someone, change a member's role or remove a member, change the team's address or delete the team. We do not vet these applications: their publisher is responsible for what it does with the data it receives, under its own rules. You can withdraw the access and your agreement at any time from your profile, under "Devices and services", "Authorized applications"; the access stops at once, but data already received stays with the publisher.
- **Reports**: see "Reports and Blocks" in section 1.
- **Platform administration**: a very small number of platform administrator accounts (currently the data controller himself) can technically access all accounts and all content across all sites, including team-only and draft content (for discussions, see "Messaging" in section 1), and can list email addresses, last-login dates and Android app test requests. This access is used only to operate, support and moderate the service, and only when necessary.

### Technical Service Providers

We use technical services to operate the platform:

- **Scaleway (Scaleway SAS, France)**
  - *Role*: Application, database, and file hosting; email delivery (Transactional Email SMTP relay)
  - *Data Involved*: For hosting, all data. For emails: the recipient's address and name, and the full content of each message — sign-in links and codes, invitations (valid 14 days), messages about classified ads (with the sender's address as the reply address), notifications and digests (which contain lasting links to the content concerned), and the link to your data export. Scaleway is contractually bound to use this data only to deliver the email on our behalf.
- **GitHub (GitHub, Inc., United States)**
  - *Role*: Tracking of problem reports and error reports, in a private repository only the Pedalons team can access
  - *Data Involved*: Report text, technical information, log of last actions, team viewed, technical account identifier and domain; without signing in, neither team nor identifier, and only the reduced information described in section 1
- **Google Firebase Cloud Messaging (Google Ireland Limited, Ireland)**
  - *Role*: Routing push notifications to the mobile app, through Apple Push Notification service for iPhones, and to your browser
  - *Data Involved*: The push token of your phone or browser, your device's IP address when the app or the browser contacts Firebase, and the content of each notification: title and text (which can include a team name, a ride, trip or post title and date, the name of a member or of a person asking to join a team, an extract of a comment or the text of a message to the people registered in a ride; for a discussion message, its author's name and that of the ride or group, never the text), plus technical data used to open the right page (notification type and identifier, team and page identifiers)
- **Apple Push Notification service (Apple Distribution International Ltd, Ireland)**
  - *Role*: Delivering push notifications to iPhones, relayed by Firebase Cloud Messaging
  - *Data Involved*: The same notification content and your device's Apple push token
- **Hammerhead, Garmin, Wahoo (United States)**
  - *Role*: Sending your routes to your GPS device, only if you connect the service: on request, or automatically if you turn it on
  - *Data Involved*: OAuth tokens, the routes you choose to send and, if you turn on automatic sending, those of the rides and trip stages you are signed up for within 7 days (track, name — for an automatic send, the date and the group name are added; for a stage, the name sent is made of the date, the trip's name and the stage's name; for Wahoo also start point, distance, climb and descent)
- **Stadia Maps (Stadia Maps, Inc., United States; EU endpoint api-eu.stadiamaps.com, servers in Frankfurt and Paris)**
  - *Role*: Route calculation for the planner and place search in forms, queried by our server; map search bar, queried by your device (see "Map Display and Address Search" below)
  - *Data Involved*: Server-side: coordinates of the points of the route you draw, chosen profile, text typed in a place search, display language, our server's IP address — never your IP address or your identity. From your device, only if you type in a map's search bar: IP address, text typed, centre of the map being viewed. Stadia Maps keeps its request logs (IP address, request parameters) for about 7 to 14 days

The website's audience measurement tool is hosted by us at Scaleway, like the rest of the platform: no other provider receives these statistics.

### Browser Push Services

On the website, a push notification is delivered to your browser by its vendor's push service (Google for Chrome, Mozilla for Firefox, Apple for Safari, Microsoft for Edge), chosen by your browser, not by us. The service receives the encrypted message, which it cannot read, your browser's subscription address and your device's IP address. It acts as an independent controller, under your browser vendor's policy, and is only involved if you turn notifications on for the website.

### Map Display and Address Search

Map images are downloaded by your device directly from the provider of the map background you selected. That provider receives your IP address, your browser or app version, and the map area you are viewing (which reveals, roughly, the area of the route you are looking at); we send them nothing about you. These providers act as independent controllers, under their own policies.

Place search in forms (team location, meeting places, classified ads; when signed in), by contrast, goes through our server, which queries Stadia Maps on your behalf: Stadia Maps receives only the search text, your display language and our server's IP address, never your IP address or your identity. Results are kept in our server's memory for up to 24 hours.

The search bar of the free-roaming maps (planner, routes map, GPX tool), on the other hand, queries Stadia Maps directly from your device, as a map-background provider does: Stadia Maps then receives your IP address, the text you type and the centre of the map being viewed (used to rank the results), and nothing as long as you type nothing in it; we send them nothing about you. Unlike the map-background providers, Stadia Maps acts here, as for place search in forms and route calculation, as a processor for Pedalons (Article 28 GDPR), under its data processing addendum: it processes this data only to provide the service to us, without selling it, combining it with other sources or using it to profile you, and your requests go to us (section 7). It remains a controller only for its own security, fraud-prevention and legal-compliance needs. Its request logs are kept for about 7 to 14 days.

Ride weather forecasts are requested from Open-Meteo by our server, in the background and never while you browse: Open-Meteo receives only the centre of a cell of about 5 km around the start and the route's points (never the exact meeting place), sometimes an altitude rounded to 100 m, and our server's IP address — never your identity, account or IP address.

Route calculation in the planner also goes through our server, which queries Stadia Maps on your behalf: Stadia Maps receives the coordinates of the points you place (and of those already calculated between them), the profile you chose (road bike, mountain bike, on foot…) and our server's IP address — never your identity, account or IP address. We keep nothing of that request beyond the answer; the resulting track is stored only if you save the route.

- **VersaTiles (tiles.versatiles.org)**
  - *Role*: Tiles of the "Vélo" and "Route" vector map backgrounds, map fonts and sprites
  - *Data Involved*: IP address, map area viewed
- **GitHub Pages (glandais.github.io, United States)**
  - *Role*: Styles and icons of the "Vélo" and "Route" map backgrounds
  - *Data Involved*: IP address
- **Mapterhorn (tiles.mapterhorn.com, served by Cloudflare, United States)**
  - *Role*: Terrain-elevation tiles for hillshade, contour lines and 3-D relief; also used by our server to correct the altitude of imported tracks
  - *Data Involved*: Your browser or app, only when you switch on relief shading, 3-D terrain or contour lines (all off by default): IP address, map area viewed. Server-side: coordinates of coarse map tiles (~10 km squares) covered by a track and our server's IP address — never your identity, account or IP address
- **IGN / Géoplateforme (data.geopf.fr, France)**
  - *Role*: French IGN map, satellite and SCAN 25 backgrounds; also used by our server (LiDAR HD) to correct the altitude of tracks imported in France
  - *Data Involved*: Your browser or app: IP address, map area viewed. Server-side: coordinates of the map tiles (~1 km squares) covered by a track and our server's IP address — never your identity, account or IP address
- **OpenStreetMap Foundation (tile.openstreetmap.org, United Kingdom)**
  - *Role*: OpenStreetMap map background
  - *Data Involved*: IP address, map area viewed
- **Open-Meteo (api.open-meteo.com)**
  - *Role*: Ride weather forecasts, queried by our server
  - *Data Involved*: Coordinates of the centre of cells of about 5 km, rounded altitude, our server's IP address; never your IP address or identity
- **Esri (server.arcgisonline.com, United States)**
  - *Role*: "Satellite (ESRI)" map background
  - *Data Involved*: IP address, map area viewed

The "Michelin" map background is served by us (tiles.pedalons.fr): choosing it involves no third party. The same goes for the contour lines on the mobile app's maps (except in the planner, whose lines come from Mapterhorn), which are off by default. Image processing and map rendering are also self-hosted, and the site's and the app's typefaces are bundled with them (except the map-label fonts, provided by VersaTiles).

### Authorities

We may be required to disclose your data if required by law (judicial request, legal obligation).

---

## 5. International Data Transfers

Our servers are hosted by **Scaleway** (Scaleway SAS, Vitry-sur-Seine, France) and are located in France. The data we store remains within the European Union.

Some processing you can trigger involves servers outside the European Union:

- **Third-party GPS services** (Hammerhead, Garmin, Wahoo, United States): only if you connect one, and only for the routes you send them or, if you turn on automatic sending, those of the rides and trip stages you are signed up for. This transfer is necessary for the service you request, putting the route on your account (Article 49(1)(b) GDPR); Garmin is also certified under the EU–US Data Privacy Framework.
- **Route calculation and place search**: the points you place in the planner and the chosen profile, as well as the text of place searches in forms and your display language, are sent by our server to Stadia Maps, without your identity or IP address, only while you draw a route or search for a place. The map search bar, for its part, is queried from your device, which then sends its IP address, the text typed and the centre of the map being viewed, as for a map background (see section 4). In both cases we use Stadia Maps' EU endpoint (api-eu.stadiamaps.com): requests reach its servers in Frankfurt and Paris. As Stadia Maps, Inc. is established in the United States and uses US sub-processors (technical monitoring, error tracking), a transfer to the United States remains possible; it is covered by the European Commission's standard contractual clauses (Module Two, controller to processor), incorporated into Stadia Maps' data processing addendum.
- **Map backgrounds and terrain**: your device sends your IP address and the area viewed to the provider of the background you choose (see section 4). The "Satellite (ESRI)" background comes from Esri (United States), which is certified under the Data Privacy Framework. Mapterhorn's terrain tiles, requested only if you switch on relief shading, 3-D terrain or contour lines, are served by Cloudflare (United States), which is certified too. The OpenStreetMap background is served from the United Kingdom, which benefits from a European Commission adequacy decision.
- **Google's Firebase messaging component**: the mobile app includes it, and it contacts Google's servers when the app starts, even before you sign in or allow notifications, which reveals your device's IP address and creates a Firebase installation identifier. The app and the website include only this messaging part of Firebase: no Firebase analytics, advertising or tracking component. On the website, this component is loaded only once you have turned on notifications.
- **Push notifications**: Google (Firebase Cloud Messaging) may process their title, their text and your device's push token in the United States; this transfer is covered by the European Commission's standard contractual clauses and by Google LLC's certification under the Data Privacy Framework. On iPhone, they are delivered by Apple (Apple Distribution International, Ireland), whose transfers to the United States are covered by the standard contractual clauses; in a browser, by its vendor's push service, which only receives the encrypted message (see section 4). This happens only while you allow notifications.
- **Android app testing**: if you ask to take part, your email address is added to a Google Groups group; Google covers its transfers to the United States with the standard contractual clauses and its certification under the Data Privacy Framework.
- **Problem reports and error reports**: sent to GitHub (United States), without your name or your e-mail address; this transfer is covered by the European Commission's standard contractual clauses and by GitHub, Inc.'s certification under the Data Privacy Framework.
- **Team chat channels**: the service chosen by the team's administrators (for example Slack or Discord, operated from the United States) receives the team's announcements and, where applicable, its comments. This transfer takes place on the administrators' instructions, who choose the service: Slack and Discord are certified under the Data Privacy Framework; any other service is governed by its own terms.

---

## 6. Data Retention

- **Account data (email address, display name, profile picture, preferences, password hash)**: For as long as your account exists; erased as soon as you delete it (see section 7)
- **Date of acceptance of the terms of service**: As long as your account exists
- **Login sessions (hashed token, IP address, browser or device, creation and last-use dates)**: 30 days from sign-in, not extended by use
- **Sessions of a paired GPS device (Karoo, Garmin)**: 90 days from pairing, not extended by use. "Sign out of every device" revokes it, and so does a password reset; signing out on the device itself does not
- **Access of an external application you authorised (identifier and name of the application, dates)**: 90 days from the authorisation, not extended by use, or until you withdraw it. The code exchanged when you authorise it is valid for 5 minutes, once, then erased
- **Applications you declare**: until you delete them, the platform's administrators delete them, or your account is deleted. Deleting one ends at once the accesses it had received.
- **Agreement given to an application**: until you withdraw it, you sign out of all devices or reset your password, the application is renamed, changes its return address or is deleted, or after 12 months without use.
- **Temporary sign-in codes (OTP)**: 5 minutes, or until 5 wrong attempts
- **Pending sign-up (verification link, display name, password hash, date of acceptance of the terms)**: 24 hours
- **Password reset link**: 1 hour
- **Email change verification link**: 24 hours
- **GPS device pairing codes**: 10 minutes at most
- **Passkey challenges**: 5 minutes at most
- **Failed sign-in and pairing attempts**: 24 hours
- **Calendar token (secret URL of your .ics feed)**: Until regenerated, or deleted after 90 days without the feed being fetched
- **Teams and content (rides, posts, routes, trips, pages)**: Deleting an item hides it from members and visitors, but it stays in our database: the team's administrators still see it in their lists, marked "Deleted", and can restore it. The record is kept until permanent erasure is requested
- **Comments**: Erased as soon as you or your team delete them, together with the replies they received; the extract copied into a notification remains until that notification expires (90 days)
- **Discussion messages**: 24 months. The text is erased as soon as you or the team's organizers delete the message; "Message deleted" stays in its place. Comments that became messages are also kept in their original form while messaging is on trial, so that we can go back; deleting the message erases the comment too
- **Photos, uploaded files, waypoints, places, sign-ups, passkeys, GPS-service connections**: Erased immediately and permanently when you or your team delete them
- **Roll call at the start**: 30 days after the group's start, whether or not the feature is still on
- **Record of routes sent to a GPS service**: Until the automatically sent route is removed, and at the latest until you disconnect the service, which erases it
- **Files attached to content (images, GPX, FIT, generated map images)**: As long as the associated record exists in our database. Files uploaded but never attached to any content are erased one day after upload
- **GPX analysis tool files**: 30 days from creation (deletable by you at any time)
- **Notifications (inbox, read status, copy of the content, record of email, push and chat-channel sends)**: 90 days. Messages already posted to a team's chat channel stay there under that service's rules
- **Notification settings (per-type settings, daily digest, muted teams)**: As long as your account exists
- **Push registration of a phone or browser (push token, platform, device or browser, app version, dates)**: Until you sign out on that device or turn notifications off there, another account signs in on it, Firebase Cloud Messaging rejects the token (for example after the app was uninstalled), or you delete your account. "Sign out of every device" removes only the registration of the device you use it from: your other devices keep receiving push notifications until you sign out on them
- **Team chat channel settings (address of each channel, language, last delivery status)**: Until the team's administrators remove that channel
- **Team invitations (invited email address, role offered, who sent it, status and dates)**: Valid for 14 days; the record, including the address of someone who never created an account, is kept for 1 year after it was accepted, revoked or expired, so the team can see who invited whom
- **Texts written after a ride**: As long as the ride and its group exist in our database. Emptying both fields erases them at once
- **Requests to join a team (team, status, message, dates)**: Unanswered, 90 days. Accepted: deleted at once. Declined: 30 days, without the message. Withdrawn: 1 day, without the message. Also deleted as soon as you join the team another way; a pending request is also deleted if the team becomes private. The copy kept by a report follows the retention of reports
- **Team invitation link (link, who created it, dates)**: Until it is revoked or replaced, and at the latest until its end date (90 days at most)
- **Record of messages sent about a classified ad (sender, ad, date; the message itself is not stored)**: Until the ad is permanently erased
- **Blocks**: Until you unblock the person, or until either of your accounts is deleted
- **Reports, copy of the reported text, and decision**: As long as the account of the person concerned exists, to keep a record of moderation decisions; when the reporter's account is deleted, kept with no link to them (see section 7)
- **Problem reports and suggestions**: 1 year on our servers, or until your account is deleted if they were sent while signed in; the matching GitHub ticket is kept as long as it is useful to track the bug
- **Automatic error reports**: 90 days on our servers, or until your account is deleted if they were sent while signed in; the matching GitHub ticket is kept as long as it is useful
- **Team transfer requests from Biketeam (account that confirmed, Biketeam team, dates, outcome)**: 1 year after the transfer ended or the request expired; after the account is deleted, the request is no longer linked to anything that identifies the person
- **Android app test request**: until the app is published on Google Play, or until your account is deleted; write to privacy@pedalons.fr to withdraw it sooner, or to have your address removed from the Google group
- **Data export archive (ZIP)**: 7 days
- **Data export request history (request date, status, archive size, expiry date)**: 90 days
- **Server access logs (date and time, IP address, browser or device, requested address without the coordinates or tokens, response code; excluding audience measurement requests, which are not written to them)**: 14 days
- **Website audience statistics (per-page counters, without IP address, identifier or session; aggregated statistics included)**: 24 months. For requests recognised as coming from bots, which are not counted, the requested page and the user agent: 30 days
- **Data after account deletion**: Erased immediately (see section 7)

Expired data is erased from the database by a clean-up that runs every night, so it may remain stored for up to 24 hours beyond the period shown.

**Backups.** Every night we take a complete copy of the database and of the uploaded files, stored on a separate server in France; the last 30 copies are kept, and older ones are deleted automatically. Data that is deleted or erased, including when you delete your account, can therefore remain in our backups for up to 30 days. Backups are encrypted (see section 9) and used only to restore the service after an incident. The website's audience statistics are not backed up.

---

## 7. Your Rights

Under the General Data Protection Regulation (GDPR), you have the following rights:

- **Right of access**: obtain a copy of your personal data.
- **Right to rectification**: correct inaccurate or incomplete data.
- **Right to erasure** ("right to be forgotten"): request deletion of your data.
- **Right to restriction of processing**: temporarily restrict the use of your data.
- **Right to data portability**: receive your data in a structured, machine-readable format.
- **Right to object**: object to processing based on legitimate interest. For the website's audience measurement: turn on Do Not Track or Global Privacy Control in your browser, which applies to all our sites; or, on the website, use the switch under **Profile → Privacy** or on the **Privacy** page (/privacy). That switch applies only to this browser and this site: repeat it on each club's site and in each browser. The app measures nothing.
- **Right to withdraw consent**: at any time, without affecting the lawfulness of prior processing.

### Export your data yourself

You can exercise the rights of access and portability yourself, without writing to us: under **Profile → Privacy → My data**, on the website or in the app, request an export. We prepare a ZIP archive and email you a download link, valid for **7 days**. One export per hour per account.

The archive contains, in JSON format, everything that concerns you: your profile, your teams, your requests to join one, your sign-ups, with your roll-call tick while it is kept, what you wrote after a ride (without the text, if someone else has rewritten it since), what you have published and your files, your notifications from the last 90 days and their settings, the messages you sent to the people registered in rides, the team invitation links you created (without the link itself), your devices registered for push, the applications you declared, those you authorised and your agreements, your blocks, the reports you made (without the copy of the reported text, which is someone else's content) and your problem reports. Authentication secrets (password hash, tokens, keys) are excluded for security reasons, but their metadata (dates, devices, services) is included. The archive does not yet include your time zone, your ad-contact setting, your team invitations, or the record of messages sent about classified ads; ask privacy@pedalons.fr for these.

### Delete your account

You can delete your account yourself, at any time, without writing to us:

- **on the website as in the mobile app**: **Profile → My account → Danger zone**, then "Delete the account".

If you are the only administrator of a team that has other members, you must first make another member an administrator: the app and the website name the teams concerned. A team of which you are the only member is deleted along with your account.

If you no longer have access to your account or to the app, write to **privacy@pedalons.fr** from your account's email address asking for its deletion.

Deletion is irreversible and immediate: all the data linked to your account is erased as soon as you confirm, with these exceptions:

- **What you published for a team** (rides, trips, routes, posts and their files) belongs to that team and stays online, credited to "Ancien membre" (French for "former member"), with no remaining link to you. Your registrations for past rides are kept in the same anonymous form, without being displayed. Your roll-call tick is erased.
- **Your messages** in discussions are emptied of their text; their place remains, without your name.
- **Your comments** are erased, except a comment other members replied to, which is kept empty, marked "Comment deleted".
- **Your classified ads** are withdrawn, stripped of their text, price and location, and their photos are deleted.
- **Reports you made** are kept with no link to you, so that the decisions taken can still be checked; GitHub tickets created from your problem reports remain, with an identifier that no longer leads to anyone. Reports about you are deleted.
- **Notifications you triggered** for other members keep your display name until they expire (90 days), and messages already posted to a team's chat channel stay there.
- **Your requests to join a team** are erased, including the notifications they created for the team's administrators.
- **The messages you sent to the people registered in rides** are erased, including from their inboxes.
- **Texts written after a ride** that you were the first or the last person to write are erased.
- **Our backups** still contain your data for up to 30 days (see section 6).

If you want content published for a team to disappear, delete it before deleting your account, or ask one of the team's organizers. Deleting your account removes the link to your GPS services on our side. For Garmin, we also ask the service to withdraw the authorisation you gave, as we do when you disconnect Garmin from your profile; if Garmin does not respond, the deletion goes ahead anyway, and you can check or revoke that authorisation from your Garmin account. For Hammerhead and Wahoo, the authorisation is not withdrawn: you can revoke it from your account on the service.

### Contact us

For the other rights, or if you would rather go through us, write to **privacy@pedalons.fr**. To protect your data, we may ask you to confirm a request from the email address attached to your account.

We will respond to any request within **30 days**. If we cannot comply, we will explain why.

You may also lodge a complaint with the **CNIL** (French Data Protection Authority): [www.cnil.fr](https://www.cnil.fr)

---

## 8. Cookies and Local Storage

Pedalons uses a minimal number of cookies and local storage items:

- **refresh_token**
  - *Type*: HttpOnly cookie (website)
  - *Purpose*: Maintain your authenticated session
  - *Duration*: 30 days after sign-in
- **refresh_token**
  - *Type*: Device secure storage (mobile app; not a cookie)
  - *Purpose*: Keep you signed in without re-entering your credentials
  - *Duration*: Until you sign out (server-side session validity: 30 days)
- **gps_oauth**
  - *Type*: HttpOnly cookie (website)
  - *Purpose*: When you connect a GPS service, check that the authorization comes back to the browser that asked for it
  - *Duration*: 10 minutes at most, deleted when you return from the service
- **__Host-central_signin**
  - *Type*: HttpOnly cookie (website of a team that has its own domain name)
  - *Purpose*: When you sign in from a team's site, check that the sign-in returns to the browser that asked for it
  - *Duration*: 10 minutes at most, deleted when the sign-in returns
- **lang**
  - *Type*: Cookie
  - *Purpose*: Remember the language you chose, so that pages are displayed in it
  - *Duration*: 1 year
- **pedalons-unit-system**
  - *Type*: localStorage
  - *Purpose*: Remember your unit system
  - *Duration*: Persistent
- **mantine-color-scheme-value**
  - *Type*: localStorage
  - *Purpose*: Remember your theme (light/dark)
  - *Duration*: Persistent
- **pedalons-map-style, pedalons-map-terrain3d, pedalons-map-hillshade, pedalons-map-contours**
  - *Type*: localStorage
  - *Purpose*: Remember your map display preferences
  - *Duration*: Persistent
- **pedalons-error-reports**
  - *Type*: localStorage
  - *Purpose*: Remember that you turned off automatic error reports
  - *Duration*: Persistent
- **pedalons.webPush.token**
  - *Type*: localStorage
  - *Purpose*: Unregister this browser from push notifications when you sign out or turn them off
  - *Duration*: Until you sign out or turn them off
- **Firebase messaging data**
  - *Type*: Browser storage (website)
  - *Purpose*: Registration of this browser for push notifications, only once you turn them on
  - *Duration*: Until you clear your browser data
- **pedalons.installBanner.dismissedAt**
  - *Type*: localStorage
  - *Purpose*: Remember that you dismissed the suggestion to install the website as an app
  - *Duration*: Persistent (the suggestion comes back after 90 days)
- **pendingInvitationToken, pendingBiketeamMigrationRequest**
  - *Type*: sessionStorage
  - *Purpose*: Keep a team invitation, or a team transfer request from Biketeam, while you sign in
  - *Duration*: Until the tab is closed
- **pendingTeamJoinLink**
  - *Type*: localStorage
  - *Purpose*: Keep a team invitation link while you create your account or sign in
  - *Duration*: Ignored after 24 hours; deleted when you come back to the link signed in, or once your account is created
- **pedalons-site-signed-out**
  - *Type*: sessionStorage (website of a team that has its own domain name)
  - *Purpose*: After signing out of a team's site, warn you that your main-site session stays open
  - *Duration*: Until the message is shown
- **pedalons-analytics-optout**
  - *Type*: localStorage
  - *Purpose*: Remember that you object to audience measurement, on this site and in this browser only
  - *Duration*: Until you withdraw your objection or clear the site's data in your browser
- **`pedalons.rollCall.<account>`**
  - *Type*: localStorage
  - *Purpose*: Keep the ticks made without a network until they are sent (identifiers, never names)
  - *Duration*: 30 days at most, even after you sign out; past that, they are erased as soon as you open the website again

When you are signed in, the language, units and theme saved in your account take precedence over the local copy. For the other data kept by the mobile app and by the Karoo and Garmin extensions, see "Data Stored Locally on Your Device" in section 1.

**We do not use any tracking, analytics, or advertising cookies.** The website's audience measurement uses no cookie and meets the CNIL's conditions for exemption from consent (see "Website Audience Measurement" in section 1); you can object to it at any time (see section 7). No consent is therefore required: the refresh_token, gps_oauth and __Host-central_signin cookies are strictly necessary for the service to function, and the lang cookie only remembers a choice you made. Note that displaying a map causes your browser to request map tiles directly from the provider of the style you selected — see "Map Display and Address Search" in section 4.

---

## 9. Security

We implement the following measures to protect your data:

- **Encryption in transit**: all communications use HTTPS (TLS).
- **Encryption at rest**: the access tokens of your GPS services are encrypted (AES-256-GCM).
- **Secret hashing**: passwords (bcrypt), session tokens, one-time codes and links sent by email are stored only as irreversible hashes. Two secrets are an exception, because our systems must look them up directly: the token in your calendar link and the short pairing code of a GPS device (valid for 10 minutes).
- **Session cookie**: unreadable by the page's scripts, sent over HTTPS only, and protected against use by another website to change your data.
- **Isolation between sites**: each site's data is isolated in the database; platform administrators are the only exception (see section 4).
- **Limits on sign-in codes**: the number of sign-in codes and links that can be requested for the same address is capped, and each one expires quickly.
- **Limits on guesses**: after several wrong passwords for the same address, password sign-in is suspended for a quarter of an hour (sign-in by email code and by passkey remain available); unknown GPS device pairing codes are limited likewise.
- **Backups**: encrypted in transit to a separate server. The database is encrypted before it leaves our servers, and only a key kept offline can decrypt it; everything is stored on an encrypted volume.

No system is infallible. If you notice suspicious activity on your account, contact us immediately.

**Data breach**: if a breach of your data poses a risk to your rights and freedoms, we notify the CNIL (the French data protection authority) within 72 hours of becoming aware of it; if the risk is high, we also inform you without undue delay, telling you what happened and what you can do.

---

## 10. Children's Privacy

Pedalons is not intended for children under 16, and we do not knowingly collect their data. When you create your account, you declare that you are at least 16, in the same checkbox as the acceptance of the terms, whose date we keep. We do not verify this declaration and do not ask for your date of birth. If you are a parent and believe your child has provided us with data, contact us so we can delete it.

---

## 11. Changes to This Policy

We may update this policy to reflect changes in our practices or in regulations; the date at the top of this page shows the latest version. In case of a significant change, we will inform you by email.

---

## 12. Data Controller

The data controller for your personal data is:

- **LANDAIS Gabriel** (sole proprietorship)
- **Address**: 29 rue Docteur Jean Rostand, 44800 Saint-Herblain, France
- **SIRET**: 897 872 958 00011

The same controller is responsible on every site Pedalons hosts, including a club's site under its own domain name: the clubs and teams that use the platform are not controllers of your data on Pedalons.

### Data Protection Officer (DPO)

The Data Protection Officer is **Gabriel Landais**, reachable at the contact address below.

## 13. Contact

For any questions about this policy or your personal data: **privacy@pedalons.fr** (response within 30 days maximum).

---
