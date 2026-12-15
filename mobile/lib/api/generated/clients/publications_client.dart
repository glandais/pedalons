// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/count_response.dart';
import '../models/list_view_mode.dart';
import '../models/min_role.dart';
import '../models/publication_list_response.dart';
import '../models/publication_type.dart';
import '../models/publication_when.dart';
import '../models/sort_direction.dart';
import '../models/status.dart';

part 'publications_client.g.dart';

@RestApi()
abstract class PublicationsClient {
  factory PublicationsClient(Dio dio, {String? baseUrl}) = _PublicationsClient;

  /// List all publications.
  ///
  /// Get publications from all accessible teams (user's teams + public teams).
  ///
  /// [dated] - Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [minRole] - Only publications from teams where the user has at least this role. Yields nothing for an anonymous visitor.
  ///
  /// [page] - Page number.
  ///
  /// [participating] - Only publications the current user is registered to (rides and trips). Yields nothing for an anonymous visitor.
  ///
  /// [search] - Search by name/markdown.
  ///
  /// [size] - Page size.
  ///
  /// [sortDir] - Order of the publication date. Omitted, or DESC, is newest first (the feed); ASC is soonest first — what a window of upcoming outings needs, so a page keeps the nearest ones. Given, it overrides the order set by when, except with when=UPCOMING_FIRST or EARLIER, which ignore it.
  ///
  /// [status] - Only publications with this status. Narrows the visibility rules, never widens them.
  ///
  /// [to] - End date filter (ISO format).
  ///
  /// [type] - Types.
  ///
  /// [updatedSince] - Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless.
  ///
  /// [view] - How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte.
  ///
  /// [when] - Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first.
  @GET('/api/publications')
  Future<PublicationListResponse> listAllPublications({
    @Query('from') String? from,
    @Query('minRole') MinRole? minRole,
    @Query('search') String? search,
    @Query('sortDir') SortDirection? sortDir,
    @Query('status') Status? status,
    @Query('to') String? to,
    @Query('type') PublicationType? type,
    @Query('updatedSince') String? updatedSince,
    @Query('view') ListViewMode? view,
    @Query('when') PublicationWhen? whenField,
    @Query('dated') bool? dated = false,
    @Query('page') int? page = 0,
    @Query('participating') bool? participating = false,
    @Query('size') int? size = 20,
  });

  /// Count all publications.
  ///
  /// How many publications match the filters, with none of them read. Accepts exactly the same filters as the listing, minus pagination, so a count and the list it opens can never disagree.
  ///
  /// [dated] - Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [minRole] - Only publications from teams where the user has at least this role. Yields zero for an anonymous visitor.
  ///
  /// [participating] - Only publications the current user is registered to (rides and trips). Yields zero for an anonymous visitor.
  ///
  /// [search] - Search by name/markdown.
  ///
  /// [status] - Only publications with this status. Narrows the visibility rules, never widens them.
  ///
  /// [to] - End date filter (ISO format).
  ///
  /// [type] - Types.
  ///
  /// [when] - Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first.
  @GET('/api/publications/count')
  Future<CountResponse> countAllPublications({
    @Query('from') String? from,
    @Query('minRole') MinRole? minRole,
    @Query('search') String? search,
    @Query('status') Status? status,
    @Query('to') String? to,
    @Query('type') PublicationType? type,
    @Query('when') PublicationWhen? whenField,
    @Query('dated') bool? dated = false,
    @Query('participating') bool? participating = false,
  });

  /// List publications.
  ///
  /// Get paginated list of publications for a team with optional filtering.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [dated] - Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [page] - Page number.
  ///
  /// [participating] - Only publications the current user is registered to (rides and trips). Yields nothing for an anonymous visitor.
  ///
  /// [search] - Search by name/markdown.
  ///
  /// [size] - Page size.
  ///
  /// [sortDir] - Order of the publication date. Omitted, or DESC, is newest first (the feed); ASC is soonest first — what a window of upcoming outings needs, so a page keeps the nearest ones. Given, it overrides the order set by when, except with when=UPCOMING_FIRST or EARLIER, which ignore it.
  ///
  /// [status] - Only publications with this status. Narrows the visibility rules, never widens them.
  ///
  /// [tags] - Only the publications carrying at least one of these tags — ids (TSID) of the team's tags of kind 'type', comma-separated or repeated. Honoured with a 'type' only: the mixed feed has no tag filter and ignores it. Unknown ids are ignored; a filter left with no known id filters nothing.
  ///
  /// [template] - Only the rides created from this ride template — its id (TSID), RideDto.templateId: a team's programme of rides. Every other type of publication is left out, and so are the rides created before templates were remembered. An unknown id yields nothing.
  ///
  /// [to] - End date filter (ISO format).
  ///
  /// [type] - Type.
  ///
  /// [updatedSince] - Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless.
  ///
  /// [view] - How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt' and 'thumbnailUrl' instead, both of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte.
  ///
  /// [when] - Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first.
  ///
  /// [withFullGroup] - Only the rides with at least one group at capacity (maxParticipants reached), never a ride of a team that does not manage group sizes. Every other type of publication is left out.
  ///
  /// [withoutRoute] - Only the rides with at least one group still without a route (a route to come). Every other type of publication is left out.
  @GET('/api/teams/{teamSlug}/publications')
  Future<PublicationListResponse> listPublications({
    @Path('teamSlug') required String teamSlug,
    @Query('from') String? from,
    @Query('search') String? search,
    @Query('sortDir') SortDirection? sortDir,
    @Query('status') Status? status,
    @Query('tags') List<String>? tags,
    @Query('template') String? template,
    @Query('to') String? to,
    @Query('type') PublicationType? type,
    @Query('updatedSince') String? updatedSince,
    @Query('view') ListViewMode? view,
    @Query('when') PublicationWhen? whenField,
    @Query('dated') bool? dated = false,
    @Query('page') int? page = 0,
    @Query('participating') bool? participating = false,
    @Query('size') int? size = 20,
    @Query('withFullGroup') bool? withFullGroup = false,
    @Query('withoutRoute') bool? withoutRoute = false,
  });

  /// Count publications.
  ///
  /// How many of the team's publications match the filters, with none of them read. Accepts exactly the same filters as the listing, minus pagination, so a count and the list it opens can never disagree.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [dated] - Only the rides and trips — the publications that have a departure; posts are left out. Whatever when says: with when=UPCOMING_FIRST it is an agenda, both sections free of posts, total and upcomingTotal counting rides and trips only. Combines with type: type=POST then yields an empty list (zero on a count endpoint), as when=UPCOMING does, rather than an error. Omitted or false: no such filter.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [participating] - Only publications the current user is registered to (rides and trips). Yields zero for an anonymous visitor.
  ///
  /// [search] - Search by name/markdown.
  ///
  /// [status] - Only publications with this status. Narrows the visibility rules, never widens them.
  ///
  /// [tags] - Only the publications carrying at least one of these tags — ids (TSID) of the team's tags of kind 'type', comma-separated or repeated. Honoured with a 'type' only: the mixed feed has no tag filter and ignores it. Unknown ids are ignored; a filter left with no known id filters nothing.
  ///
  /// [template] - Only the rides created from this ride template — its id (TSID), RideDto.templateId: a team's programme of rides. Every other type of publication is left out, and so are the rides created before templates were remembered. An unknown id yields nothing.
  ///
  /// [to] - End date filter (ISO format).
  ///
  /// [type] - Type.
  ///
  /// [when] - Which side of now, judged by the end of a ride or a trip rather than its start: UPCOMING is what is not over yet (end >= now — an outing under way included), PAST what is over (end < now). Keeps rides and trips only: a post has no end. Sets the order too — UPCOMING soonest departure first, PAST latest first — unless sortDir is given. With participating=true, UPCOMING is « Je participe ». UPCOMING_FIRST filters nothing and orders the list in two sections (rule RL15): first what UPCOMING keeps, soonest departure first, then everything else — the rides and trips over and, unless dated=true, the posts — latest first; the id ends each section's key, so the order is total. The listing then fills upcomingTotal, the size of the first section; sortDir is ignored. On a count endpoint UPCOMING_FIRST counts the whole list, as omitting when does. EARLIER (« Plus tôt ») is exactly the second section of UPCOMING_FIRST: everything UPCOMING leaves out — the rides and trips over and, unless dated=true, the posts — in that section's order, latest first, the id ending the key; with dated=true it lists what PAST lists. No upcomingTotal, sortDir ignored; on a count endpoint it counts that section. Omitted: no such filter, newest first.
  ///
  /// [withFullGroup] - Only the rides with at least one group at capacity (maxParticipants reached), never a ride of a team that does not manage group sizes. Every other type of publication is left out.
  ///
  /// [withoutRoute] - Only the rides with at least one group still without a route (a route to come). Every other type of publication is left out.
  @GET('/api/teams/{teamSlug}/publications/count')
  Future<CountResponse> countPublications({
    @Path('teamSlug') required String teamSlug,
    @Query('from') String? from,
    @Query('search') String? search,
    @Query('status') Status? status,
    @Query('tags') List<String>? tags,
    @Query('template') String? template,
    @Query('to') String? to,
    @Query('type') PublicationType? type,
    @Query('when') PublicationWhen? whenField,
    @Query('dated') bool? dated = false,
    @Query('participating') bool? participating = false,
    @Query('withFullGroup') bool? withFullGroup = false,
    @Query('withoutRoute') bool? withoutRoute = false,
  });
}
