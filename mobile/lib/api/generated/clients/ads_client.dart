// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:dio/dio.dart' hide Headers;
import 'package:retrofit/retrofit.dart';
import 'package:retrofit/error_logger.dart';

import '../models/ad_contact_request.dart';
import '../models/ad_dto.dart';
import '../models/ad_edit_dto.dart';
import '../models/ad_list_response.dart';
import '../models/ad_request.dart';
import '../models/ad_sort_by.dart';
import '../models/ad_type.dart';
import '../models/count_response.dart';
import '../models/list_view_mode.dart';
import '../models/slug_change_request.dart';
import '../models/sort_direction.dart';
import '../models/status_change_request.dart';

part 'ads_client.g.dart';

@RestApi()
abstract class AdsClient {
  factory AdsClient(Dio dio, {String? baseUrl}) = _AdsClient;

  /// List ads.
  ///
  /// Get paginated list of ads for a team with optional filtering. A team admin also gets the soft-deleted ads, flagged 'deleted'.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [adType] - Filter by ad type.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [maxPrice] - Highest asking price to include.
  ///
  /// [minPrice] - Lowest asking price to include. Ads with no price ('à négocier') are excluded by either price bound.
  ///
  /// [nearLat] - Latitude for proximity search.
  ///
  /// [nearLon] - Longitude for proximity search.
  ///
  /// [nearRadius] - Search radius in metres around nearLat/nearLon (default 25000, capped at 500000). Ads with no location are excluded when a centre is given.
  ///
  /// [page] - Page number.
  ///
  /// [search] - Search by name/description.
  ///
  /// [size] - Page size.
  ///
  /// [sortBy] - Sort column (default: publication date).
  ///
  /// [sortDir] - Sort direction (default: DESC).
  ///
  /// [tags] - Only the ads carrying at least one of these tags — ids (TSID) of the team's AD tags, comma-separated or repeated. Unknown ids are ignored; a filter left with no known id filters nothing.
  ///
  /// [to] - End date filter (ISO format).
  ///
  /// [updatedSince] - Only the items whose own content was last written at or after this instant (inclusive: updatedAt >= updatedSince), compared with each item's updatedAt. An ISO-8601 instant with 'Z' or an offset, e.g. 2026-12-14T10:00:00Z; encode '+' as %2B. A date alone or a time without an offset is a 400; an empty value counts as omitted; a future instant is no error and usually yields an empty list. Narrows the list, never widens it: order and pagination are unchanged. Deleted items are not reported, except to whom the list already shows them (a team administrator, with deleted: true), and an item that leaves the caller's view is never reported: a client keeping a copy must re-read the full list from time to time. Counters, weather, thumbnails and the caller's own fields can change without updatedAt. For the next call, take the response's Date header (or the largest updatedAt received) minus a few minutes: a slow write can commit with an earlier updatedAt, and duplicates are harmless.
  ///
  /// [view] - How much of each row to send. COMPACT (case-insensitive) returns media.markdown empty and media.assets trimmed to the logo, the first image and the themed thumbnails — read 'excerpt', 'thumbnailUrl' and 'images' instead, all of which are present either way. The markdown body, the attachments, the GPX and FIT files and every image past the first are dropped. Omitted, or FULL, is the previous behaviour, byte for byte.
  @GET('/api/teams/{teamSlug}/classifieds')
  Future<AdListResponse> listAds({
    @Path('teamSlug') required String teamSlug,
    @Query('page') int? page = 0,
    @Query('size') int? size = 20,
    @Query('adType') AdType? adType,
    @Query('from') String? from,
    @Query('maxPrice') num? maxPrice,
    @Query('minPrice') num? minPrice,
    @Query('nearLat') double? nearLat,
    @Query('nearLon') double? nearLon,
    @Query('nearRadius') double? nearRadius,
    @Query('search') String? search,
    @Query('sortBy') AdSortBy? sortBy,
    @Query('sortDir') SortDirection? sortDir,
    @Query('tags') List<String>? tags,
    @Query('to') String? to,
    @Query('updatedSince') String? updatedSince,
    @Query('view') ListViewMode? view,
  });

  /// Create ad.
  ///
  /// Create a new ad. Any team member can create ads.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/classifieds')
  Future<AdDto> createAd({
    @Path('teamSlug') required String teamSlug,
    @Body() required AdRequest body,
  });

  /// Count ads.
  ///
  /// How many of the team's classifieds match the filters, with none of them read. Accepts exactly the same filters as the classifieds list, minus sorting and pagination, so the figure and the list it opens can never disagree. Meant for a filter sheet that wants to announce its result count before the user commits to it.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [adType] - Filter by ad type.
  ///
  /// [from] - Start date filter (ISO format).
  ///
  /// [maxPrice] - Highest asking price to include.
  ///
  /// [minPrice] - Lowest asking price to include. Ads with no price ('à négocier') are excluded by either price bound.
  ///
  /// [nearLat] - Latitude for proximity search.
  ///
  /// [nearLon] - Longitude for proximity search.
  ///
  /// [nearRadius] - Search radius in metres around nearLat/nearLon (default 25000, capped at 500000). Ads with no location are excluded when a centre is given.
  ///
  /// [search] - Search by name/description.
  ///
  /// [tags] - Only the ads carrying at least one of these tags — ids (TSID) of the team's AD tags, comma-separated or repeated. Unknown ids are ignored; a filter left with no known id filters nothing.
  ///
  /// [to] - End date filter (ISO format).
  @GET('/api/teams/{teamSlug}/classifieds/count')
  Future<CountResponse> countAds({
    @Path('teamSlug') required String teamSlug,
    @Query('adType') AdType? adType,
    @Query('from') String? from,
    @Query('maxPrice') num? maxPrice,
    @Query('minPrice') num? minPrice,
    @Query('nearLat') double? nearLat,
    @Query('nearLon') double? nearLon,
    @Query('nearRadius') double? nearRadius,
    @Query('search') String? search,
    @Query('tags') List<String>? tags,
    @Query('to') String? to,
  });

  /// Update ad.
  ///
  /// Update ad information. Only the creator or an admin can update.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PUT('/api/teams/{teamSlug}/classifieds/{slug}')
  Future<AdDto> updateAd({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
    @Body() required AdRequest body,
  });

  /// Get ad details.
  ///
  /// Get detailed ad information.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/classifieds/{slug}')
  Future<AdDto> getAd({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Delete ad.
  ///
  /// Soft delete an ad. Only the creator or an admin can delete.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @DELETE('/api/teams/{teamSlug}/classifieds/{slug}')
  Future<void> deleteAd({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Contact an ad's author.
  ///
  /// Relays a message to the author of an ad. Neither party's address appears anywhere in this API: the server sends the email and sets Reply-To to the caller, so the author can answer directly. Writing therefore discloses the caller's address to the author — a one-way disclosure the caller chose — while the author's address is never disclosed at all. Requires the same access as reading the ad.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @POST('/api/teams/{teamSlug}/classifieds/{slug}/contact')
  Future<void> contactAdAuthor({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
    @Body() required AdContactRequest body,
  });

  /// Get ad details for edit.
  ///
  /// Get detailed ad information.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @GET('/api/teams/{teamSlug}/classifieds/{slug}/edit')
  Future<AdEditDto> getAdEdit({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Permanently delete ad.
  ///
  /// Erase a soft-deleted ad and everything that hangs off it (contacts, photos). Same rights as restoring it. Irreversible. The plain delete stays a soft delete.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @DELETE('/api/teams/{teamSlug}/classifieds/{slug}/permanent')
  Future<void> purgeAd({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
  });

  /// Change ad slug.
  ///
  /// Change ad URL slug. Requires admin permissions.
  ///
  /// [slug] - Current ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PATCH('/api/teams/{teamSlug}/classifieds/{slug}/slug')
  Future<AdDto> changeAdSlug({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
    @Body() required SlugChangeRequest body,
  });

  /// Change ad status.
  ///
  /// Change the ad's status and nothing else — what a list row can do without the full ad. Same side effects as a status change through the update. Requires the team admin or the ad's author; only the author may take a published ad back to DRAFT.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  ///
  /// [body] - Name not received - field will be skipped.
  @PATCH('/api/teams/{teamSlug}/classifieds/{slug}/status')
  Future<AdDto> changeAdStatus({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
    @Body() required StatusChangeRequest body,
  });

  /// Restore ad.
  ///
  /// Restore a soft-deleted ad. Only the creator or an admin can restore.
  ///
  /// [slug] - Ad URL slug.
  ///
  /// [teamSlug] - Team URL slug.
  @POST('/api/teams/{teamSlug}/classifieds/{slug}/undelete')
  Future<AdEditDto> undeleteAd({
    @Path('slug') required String slug,
    @Path('teamSlug') required String teamSlug,
  });
}
