You need the Administrator role. A webhook is an address that Slack, Discord or Mattermost gives you to receive messages in a channel: the team then posts its announcements there by itself. First create this address in your chat app (its help explains how) and keep it at hand.

What is announced: new rides, new trips and new posts, cancellations of rides and trips, and changes of a ride's date or start place. Nothing else is sent. Comments have their own optional webhook: see below.

## Connect the webhook

On the site, tap **Manage** (the cog on a phone), then the **Settings** tab, and open **Webhooks**. In the app, tap the cog (**Manage the team**), then **Settings**, and the **Webhook** row, which opens its own sheet.

1. Paste the address into **Webhook URL**. It must start with https and point to a public address.
2. Choose the **Language** of the messages sent.
3. Leave **Send announcements** on.
4. Tap **Save the webhook** (in the app, **Save**).

![the Webhook section of the team's settings, with the masked address](webhook-form)

The message format (Slack, Discord, Mattermost or JSON) is worked out from the address: it is shown next to the saved address.

## Check that it works

Tap **Send a test message**: a message goes to the channel right away, and the result is shown. The test uses the saved address: save first if you have just changed it.

![the result of a successful test message](webhook-test)

The **Last delivery** line tells you how the last message sent by this webhook went: **Delivered**, **Failed** or **Pending** (another attempt is planned). On a failure, the cause is shown below. On the site, the **Webhooks** row of **Settings** shows this too. A message refused with a service error (5xx), a timeout (a 408 answer included), a rate limit, a refused connection or a network error is sent again later, up to 5 attempts in all; other refusals are not retried.

## Relay comments to another channel

A second, optional webhook posts the comments to a separate channel. It is set up like the first: on the site, the **Comments webhook** section follows the **Webhook** section; in the app, it is the **Comments webhook** row. The settings are the same: **Webhook URL**, **Language**, **Send comments**, **Save the webhook** (**Save** in the app) and **Send a test message**.

- Comments on rides, trips and their stages are relayed, replies included. Posts, routes and drafts are not.
- If messaging is on in the team, [ride discussions](/help/discuss-a-ride) are not relayed; comments on trips still are.
- Each message gives the ride or trip (with its date), the comment's text and a link to reply. The name of whoever wrote it is never sent: the channel may be read outside the team.
- The text is sent as is, even for a private team, cut at 1,500 characters at most; in the JSON format, it is sent in full.
- The message goes out about two minutes after it is written: a comment deleted before then is not sent. Once sent, it stays in the channel, even if it is deleted or hidden by moderation afterwards.

![The Comments webhook section, with the address masked](webhook-comments-form)

## The address stays secret

Anyone who knows the address can write in your channel, so it is never shown in full. Only its start (the service) and its last four characters are, and the **Webhook URL** field stays empty. To keep the address, leave the field empty when you save; to replace it, paste the new one.

## Pause or delete

- To pause a webhook, turn off **Send announcements** or **Send comments**, then save: the address is kept, but nothing is sent. The team's dashboard then shows **Disabled**, on the site and in the app.
- Each webhook is deleted on its own: tap **Delete the webhook**, then confirm. You will have to paste the address again to restore it.

## If the action is refused

### The URL must use https and point to a public address

The address must start with https, contain no username or password, and not aim at a local or private computer. Copy the whole address your chat app gave you.

### The test message was refused

The channel answered with an error, whose HTTP code is shown: the address may have been deleted in the chat app, or copied wrongly. Create a new address there and paste it.

### I do not see the Webhook section

Only the Administrator role sees the **Webhook** and **Comments webhook** sections. See [manage roles](/help/manage-roles).
