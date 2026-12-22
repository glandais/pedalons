You need the Organizer or Administrator role in the team, and the team must have rides and routes turned on. The actions that change a ride's state (publish, cancel, delete) are in a menu; editing goes through the ride sheet described in [Create a ride](/help/create-a-ride).

## Edit a ride

1. Open the ride and tap **Edit**. In the app, tap the pencil (**Edit the ride**) at the top of the ride.
2. Change what needs changing: date, places, groups, routes, text, visibility.
3. On the website, a ride that is already published is not saved as you go: the foot of the sheet says **Unpublished changes**. Tap **Publish changes** to save, or **Discard changes** to drop everything. A cancelled ride offers **Save changes**. A draft, on the other hand, saves by itself. In the app, tap **Save**.

![The sheet of a published ride, with Unpublished changes in its foot](edit-ride-sheet)

Removing a group that has people signed up deletes their registrations: a confirmation says so, and those people are told (see below).

## Cancel a ride

1. On the website, tap the arrow next to **Edit**, then **Cancel ride**, and confirm. In the app, tap ⋯ at the top of the ride: the **Manage the ride** sheet offers **Cancel the ride**; confirm. The app's editor also lets you set the **Status** to **Cancelled**.
2. The ride takes the **Cancelled** status: it stays visible, marked cancelled, and no longer accepts registrations.

![The management menu of a published ride](edit-ride-menu)

To reopen it, tap **Reinstate**: it goes back to draft, to be published again. The team is not told a second time: let the people signed up know yourself.

## Unpublish or delete

- **Unpublish** puts a published ride back to draft: members no longer see it. Nobody is told.
- **Delete** (in the app, **Delete the ride**) removes it from the lists, after confirmation. Nobody is told: if people are signed up, cancel the ride instead.
- A deleted ride is only visible to the Administrator role, who can **Restore** it (**Restore the ride** in the app) or **Delete permanently**. The latter erases its groups, registrations, comments and files, with no way back.

## Who is told

Only the people signed up to the ride, and still members of the team, are told of a change. Each gets the start time of their own group. The notification arrives in the inbox and, if the type is turned on, as a push. Each person sets this in [Set up notifications](/help/set-up-notifications).

| What you do                                                                                                                                                 | Who is told                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Cancel a published ride                                                                                                                                     | Everyone signed up                                                      |
| Change the start place                                                                                                                                      | Everyone signed up                                                      |
| Change the ride's time                                                                                                                                      | People signed up to a group that now leaves at another time than before |
| Change the time of one group only                                                                                                                           | People signed up to that group                                          |
| Give a route to a group that had none                                                                                                                       | People signed up to that group                                          |
| Remove a group                                                                                                                                              | The people who were signed up to it                                     |
| Publish an upcoming ride for the first time (or let it publish at the scheduled time)                                                                       | The whole team, not only people signed up                               |
| Unpublish, delete, change the name, text, tags, end place, a route already chosen, the speed, the capacity or the captain, edit a draft or a cancelled ride | Nobody                                                                  |

A change of time, place or route is only sent after 5 minutes: several edits in a row make one notification, and a change undone in the meantime makes none, except for someone who joined between the two. The person who made the last change receives nothing. Once the ride has left, nobody is told any more, even of a change saved just before the start. If the team announces in a chat app ([Announce in a chat app](/help/announce-in-a-chat-app)), the publication, the cancellation and a change of the ride's own time or start place are relayed there too; the time of one group only or the arrival of a route is not.

## If the change is refused

### There is no Edit button

Only people with the Organizer or Administrator role see it. The ride does not open either if rides or routes are turned off for the team.

### This ride was changed elsewhere

Someone else saved the ride while you were editing. Nothing was overwritten: tap **Reload** (in the app, **Reload the ride**) to start again from the current version. What you had entered is lost.

### Some routes are reserved for the team

A ride visible outside the team cannot keep routes reserved for the team. The website and the app list those routes and offer **Open the routes and save**: once you confirm, their visibility changes, then the ride is saved.

### Cannot restore for now

A ride visible outside the team cannot be restored while its routes are reserved for the team. First set those routes to **Unlisted** or **Public**, then restore the ride.
