You need the Administrator role. A webhook is an address that Slack, Discord or Mattermost gives you to receive messages in a channel: the team then posts its announcements there by itself. First create this address in your chat app (its help explains how) and keep it at hand.

What is announced: new rides, new trips and new posts, cancellations of rides and trips, and changes of a ride's date or start place. Nothing else is sent.

## Connect the webhook

On the site, tap **Manage** (the cog on a phone), then the **Settings** tab: the **Webhook** section follows the team's form. In the app, tap the cog (**Manage the team**), then **Settings**, and the **Webhook** row, which opens its own sheet.

1. Paste the address into **Webhook URL**. It must start with https and point to a public address.
2. Choose the **Language** of the messages sent.
3. Leave **Send announcements** on.
4. Tap **Save changes** (**Save** in the app).

<!-- capture: webhook-form — the Webhook section of the team's settings, with the masked address -->

The message format (Slack, Discord, Mattermost or JSON) is worked out from the address: it is shown next to the saved address.

## Check that it works

Tap **Send a test message**: a message goes to the channel right away, and the result is shown. The test uses the saved address: save first if you have just changed it.

<!-- capture: webhook-test — the result of a successful test message -->

The **Last attempt** line (**Last delivery:** on the site) tells you how the last announcement went: **Delivered**, **Failed**, **Pending**, **Sending** or **Skipped**. On a failure, the cause is shown below. A message refused with a service error (5xx), a timeout (a 408 answer included), a rate limit, a refused connection or a network error is sent again later, up to 5 attempts in all; other refusals are not retried.

## The address stays secret

Anyone who knows the address can write in your channel, so it is never shown in full. Only its start (the service) and its last four characters are, and the **Webhook URL** field stays empty. To keep the address, leave the field empty when you save; to replace it, paste the new one.

## Pause or delete

- To pause the announcements, turn off **Send announcements**, then save: the address is kept, but nothing is sent. The team's dashboard then shows **Disabled**, on the site and in the app.
- To remove it, tap **Remove webhook** (**Delete the webhook** in the app), then confirm. You will have to paste the address again to restore it.

## If the action is refused

### The URL must use https and point to a public address

The address must start with https, contain no username or password, and not aim at a local or private computer. Copy the whole address your chat app gave you.

### The test message was refused

The channel answered with an error, whose HTTP code is shown: the address may have been deleted in the chat app, or copied wrongly. Create a new address there and paste it.

### I do not see the Webhook section

Only the Administrator role sees it. See [manage roles](/help/manage-roles).
