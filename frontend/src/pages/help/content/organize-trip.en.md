You need the Organizer (or Administrator) role in the team, and the team must have trips and routes turned on (**Enable trips** and **Enable routes**, in the team's settings): without routes, there are no trips.

## Create a trip

1. Open the team's **Agenda**. On the website, the create button shows **Create a trip** when the team has not turned rides on; otherwise it shows **Create a ride**: tap its arrow, then **Create a trip**. In the app, tap the arrow beside **Create**, then **Create a trip** (without rides, **Create** opens the trip directly).
2. Give it a title (**Trip title** on the website, **Name** in the app) and a description.
3. Choose the start date and time, then the **Visibility**.
4. Add the stages (see below).
5. On the website, the draft saves itself as soon as the trip has a title: close the page and come back later, or tap **Publish**. In the app, choose the **Status**, then tap **Create trip**.

![the trip sheet: the title, the start and the dates](organize-trip-form)

By default, a trip is created as a **Draft**: members cannot see it. It starts with one stage, which you can rename or remove. **Add stage** (**Add a stage** in the app) adds one after the others; on the website, it starts where the previous one ends.

## Set up a stage

On the website, the whole trip is on one page: each stage has its block, with its route beside it, and **Edit the stage** opens its fields.

Each stage has a name, a date and a time, and optional fields:

- **Average speed**: it is used to estimate the weather's passage times; without it, the estimate uses 25 km/h.
- **Start location** and **End location** (**Start place** and **Finish place** in the app): places of the team; the picker also offers **Create a place**. See [Manage places, tags and pages](/help/manage-places-tags-and-pages). On the website, a line between two stages says when the next one starts from somewhere else: a transfer, nothing to fix.
- The stage's route (**Stage route** in the app): a route of the team. On the website, **Choose a route** (**Change** when a route is already chosen) opens a panel showing those that start at the stage's start, or else where the previous stage ends. It can also suggest some (**Suggest 3 routes**), **Draw on the map** or **Import a GPX file**: the route made takes the name of the trip and of the stage. When a route ends elsewhere than the **End location**, **Realign the finish** suggests another ending, when the route allows it; the original does not change. Without a route, the stage has no weather.
- The stage's description. On the website, it shows when the stage is chosen in the trip's bar; the trip's own stays under **All**.

The **Trip start** is the earliest stage's: changing its day moves every stage by the same number of days, each at its own time, and **Cancel** puts them back. Changing its time only changes the first stage.

Between two stages, a line says when the second one's date does not follow the first one's; if it starts before it, **Put the stages back in date order** sorts them. None of this prevents saving or publishing.

A new stage takes the previous one's time, on the next day. Stages are reordered with the arrows (**Move stage up** and **Move stage down** in the app): they swap their dates, so that the days stay in order. The trip can also have an overall route, which is optional: **Overall route**. On the trip's page, it is only used when the trip has no stage: the trip's map and **GPS** button then take that route.

![an open stage with its date, its places and the choice of its route](organize-trip-stage)

## Publish, cancel, edit

On the website, the foot of the form says when the draft was saved, publishes it, or deletes it (**Delete draft**). If someone else edits the trip at the same time, it says so and offers to **Reload**: nothing is overwritten. For a trip already published, **Publish changes** sends them and **Discard changes** drops them. Closing the page with unsaved work asks first. In the app, if someone changed the trip while you were typing, the save is refused and nothing is overwritten: **Reload the trip** starts again from the up-to-date version, without what you had typed. Still in the app, the **Status** is set in the form: **Draft**, **Published** or **Cancelled**. For a draft, **Schedule publication** (**Scheduled publication** in the app) publishes it by itself at a future date; in the app, the row shows **Publish manually** until a date is chosen. On the trip's page, **Publish**, **Unpublish**, **Cancel trip** and **Reinstate** change the status; a reinstated trip goes back to draft, to be published again. In the app, these actions are under **Manage trip** (the ⋯ button); the pencil opens the editing. A cancelled trip stays visible, marked as cancelled, and no longer takes registrations.

The **Visibility** is **Public**, **Unlisted** or **Team only**. See [Join a trip](/help/join-a-trip) for what members see.

The team is told when the trip is published for the first time, and the people signed up when it is cancelled. A change of date or stage sends no notification: tell the people signed up yourself.

## If saving is refused

### Open the routes too?

A public or unlisted trip cannot use a route reserved for the team. A window lists those routes: **Open the routes and save** makes them unlisted along with the trip. Otherwise, choose **Team only**.

### The publication date must be in the future

Pick an upcoming date, or publish manually.

### Create a trip is missing

You do not have the Organizer role, or the team has not turned trips or routes on.
