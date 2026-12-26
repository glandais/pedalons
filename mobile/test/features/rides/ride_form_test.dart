import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:pedalons/api/generated/export.dart';
import 'package:pedalons/core/utils/formatters.dart';
import 'package:pedalons/features/rides/domain/ride_form.dart';

import '../../support/content_permissions.dart';
import 'ride_fixtures.dart';
import 'ride_template_fixtures.dart';

/// Le formulaire de l'éditeur de sortie (ledger `MOB-80`) : ce qu'il envoie
/// doit être ce que le site envoie (`rideToRequest`, `templateForNewRide`),
/// parce que le PUT applique **tous** les champs, absents compris.
void main() {
  setUpAll(() {
    // Charge la base des fuseaux : un fuseau inconnu retomberait sur celui
    // de la machine qui lance les tests.
    AppFormatters.timezoneNames();
  });

  TeamDetailDto team({
    String visibility = 'PUBLIC',
    PlaceDetailDto? defaultStart,
    PlaceDetailDto? defaultEnd,
  }) => TeamDetailDto(
    permissions: kNoTeamPermissions,
    defaultStartPlace: defaultStart,
    defaultEndPlace: defaultEnd,
    allowedContentVisibilities: contentVisibilitiesFor(visibility),
    defaultContentVisibility: visibility,
    publicContentAllowed: false,
    tier: 'FREE',
    timezone: 'Europe/Paris',
    id: 't1',
    slug: 'n-peloton',
    name: 'N-Peloton',
    about: const MediaDto(
      markdown: '',
      assets: AssetsDto(images: <AssetDto>[], attachments: <AssetDto>[]),
    ),
    visibility: visibility,
    enableTrips: true,
    enableAds: true,
    enablePosts: true,
    enableRides: true,
    enableRoutes: true,
    visibilityEditable: true,
    joinable: true,
    addMemberAllowed: true,
    enableMemberDirectory: false,
    enableGroupCapacity: true,
    enableGroupLeader: true,
    enableRideStories: true,
    enableRollCall: false,
    messagingEnabled: false,
    postsAsTeamByDefault: true,
    enableRoutePlanner: false,
    memberCount: 40,
    upcomingRideCount: 3,
    routeCount: 12,
    upcomingTripCount: 0,
    recentPostCount: 0,
    createdAt: '2024-01-01T00:00:00Z',
  );

  group('heures murales', () {
    test('un instant UTC se réécrit dans le fuseau de la sortie', () {
      // 06:00 Z en octobre : 08:00 à Paris (UTC+2).
      expect(
        instantToWallTime('2026-10-11T06:00:00Z', 'Europe/Paris'),
        '2026-10-11T08:00:00',
      );
      expect(
        instantToWallTime('2026-10-11T06:00:00Z', 'Asia/Tokyo'),
        '2026-10-11T15:00:00',
      );
    });

    test('dimanche prochain 8 h, J+7 un dimanche, sur les champs', () {
      // Mercredi 14 octobre 2026, 10:00 Z.
      expect(
        nextWeekdayWallTime(
          DateTime.sunday,
          8,
          'Europe/Paris',
          now: DateTime.utc(2026, 10, 14, 10),
        ),
        '2026-10-18T08:00:00',
      );
      // Un dimanche : celui de la semaine suivante, comme au site.
      expect(
        nextWeekdayWallTime(
          DateTime.sunday,
          8,
          'Europe/Paris',
          now: DateTime.utc(2026, 10, 18, 10),
        ),
        '2026-10-25T08:00:00',
      );
    });

    test('l\'aller-retour des champs ne bouge pas l\'heure', () {
      final DateTime wall = parseWallTime('2026-10-25T08:30:00')!;
      expect(wallTimeOf(wall), '2026-10-25T08:30:00');
    });
  });

  group('RideForm.fromRide', () {
    test('garde chaque id de groupe, son meneur et les deux lieux', () {
      final RideDto ride =
          fixtureRide(
            // En 2026 : la base de fuseaux embarquée ne porte pas les heures
            // d'été d'après 2037.
            dateTime: '2026-07-29T19:30:00Z',
            groups: <RideGroupDto>[
              fixtureGroup(
                id: 'g1',
                leader: const PublicUserDto(id: 'u9', displayName: 'Léa'),
                routeSlug: 'boucle',
              ),
              fixtureGroup(id: 'g2', name: 'B'),
            ],
          ).copyWith(
            startPlace: const PlaceDetailDto(
              id: 'p1',
              name: 'Fonderies',
              startPlace: true,
              endPlace: false,
            ),
            endPlace: const PlaceDetailDto(
              id: 'p2',
              name: 'Gare',
              startPlace: false,
              endPlace: true,
            ),
            tags: const <TagDto>[
              TagDto(id: 'tag1', label: 'Gravel', color: 'teal'),
            ],
          );

      final RideRequest request = RideForm.fromRide(ride).toRequest();

      expect(request.startPlaceId, 'p1');
      expect(request.endPlaceId, 'p2');
      expect(request.groups.map((GroupRequest g) => g.id), <String>[
        'g1',
        'g2',
      ]);
      expect(request.groups.first.leaderId, 'u9');
      expect(request.groups.first.routeSlug, 'boucle');
      // Le meneur est celui du groupe, jamais le créateur de la sortie.
      expect(request.groups.last.leaderId, isNull);
      expect(request.tagIds, <String>['tag1']);
      // 19:30 Z en juillet : 21:30 à Paris, sans offset.
      expect(request.dateTime, '2026-07-29T21:30:00');
    });
  });

  group('RideForm.initial', () {
    test('brouillon, visibilité de l\'équipe, un groupe', () {
      final RideForm form = RideForm.initial(
        team(visibility: 'TEAM'),
        firstGroupName: 'Groupe 1',
        now: DateTime.utc(2026, 10, 14, 10),
      );
      expect(form.status, Status.draft);
      expect(form.visibility, Visibility.team);
      expect(form.dateTime, '2026-10-18T08:00:00');
      expect(form.groups.single.name, 'Groupe 1');
      expect(form.groups.single.id, isNull);
    });
  });

  group("lieux par défaut de l'équipe", () {
    const PlaceDetailDto start = PlaceDetailDto(
      id: 'ds',
      name: 'Parking',
      startPlace: true,
      endPlace: false,
    );
    const PlaceDetailDto end = PlaceDetailDto(
      id: 'de',
      name: 'Café',
      startPlace: false,
      endPlace: true,
    );

    RideTemplateDto template({PlaceDetailDto? s, PlaceDetailDto? e}) =>
        RideTemplateDto(
          team: const TeamPublicationDto(
            enableRoutes: true,
            accessible: true,
            id: 't1',
            slug: 'n-peloton',
            name: 'N-Peloton',
            visibility: 'PUBLIC',
          ),
          id: 'tpl1',
          slug: 'dimanche',
          name: 'Sortie',
          markdown: '',
          visibility: 'PUBLIC',
          status: 'PUBLISHED',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          groupCount: 0,
          groups: const <RideTemplateGroupDto>[],
          tags: const <TagDto>[],
          nextNumber: 1,
          startPlace: s,
          endPlace: e,
        );

    test('une nouvelle sortie les reprend', () {
      final RideForm form = RideForm.initial(
        team(defaultStart: start, defaultEnd: end),
        firstGroupName: 'Groupe 1',
      );
      expect(form.startPlaceId, 'ds');
      expect(form.endPlaceId, 'de');
    });

    test('sans lieux par défaut, rien', () {
      final RideForm form = RideForm.initial(
        team(),
        firstGroupName: 'Groupe 1',
      );
      expect(form.startPlaceId, isNull);
      expect(form.endPlaceId, isNull);
    });

    test('depuis un modèle, seuls ses lieux comptent', () {
      const PlaceDetailDto other = PlaceDetailDto(
        id: 'tp',
        name: 'Gare',
        startPlace: true,
        endPlace: true,
      );
      final RideForm form =
          RideForm.initial(
            team(defaultStart: start, defaultEnd: end),
            firstGroupName: 'Groupe 1',
          ).applyTemplate(
            template(s: other),
            teamStartPlaceId: 'ds',
            teamEndPlaceId: 'de',
          );
      expect(form.startPlaceId, 'tp');
      expect(form.endPlaceId, isNull);
    });

    test('un lieu déjà choisi n\'est pas écrasé par un modèle sans lieu', () {
      final RideForm form =
          RideForm.initial(
                team(defaultStart: start),
                firstGroupName: 'Groupe 1',
              )
              .copyWith(startPlaceId: () => 'mine')
              .applyTemplate(template(), teamStartPlaceId: 'ds');
      expect(form.startPlaceId, 'mine');
    });
  });

  group('applyTemplate', () {
    test('numérote le nom, vide les parcours, garde date et lieux', () {
      final RideForm start = RideForm.initial(
        team(),
        firstGroupName: 'Groupe 1',
        now: DateTime.utc(2026, 10, 14, 10),
      ).copyWith(startPlaceId: () => 'p1');
      const RideTemplateDto template = RideTemplateDto(
        team: TeamPublicationDto(
          enableRoutes: true,
          accessible: true,
          id: 't1',
          slug: 'n-peloton',
          name: 'N-Peloton',
          visibility: 'PUBLIC',
        ),
        id: 'tpl1',
        slug: 'dimanche',
        name: 'Sortie du dimanche',
        markdown: 'Rendez-vous **8 h**',
        visibility: 'PUBLIC',
        status: 'PUBLISHED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        groupCount: 2,
        groups: <RideTemplateGroupDto>[
          RideTemplateGroupDto(
            routeUnavailable: false,
            leaderUnavailable: false,
            id: 'tg1',
            name: 'A',
            sortOrder: 0,
            time: '08:00',
            averageSpeed: 30,
          ),
          RideTemplateGroupDto(
            routeUnavailable: false,
            leaderUnavailable: false,
            id: 'tg2',
            name: 'B',
            sortOrder: 1,
          ),
        ],
        tags: <TagDto>[],
        nextNumber: 42,
      );

      final RideForm form = start.applyTemplate(template);
      final RideRequest request = form.toRequest();

      expect(request.name, 'Sortie du dimanche #42');
      expect(request.media.markdown, 'Rendez-vous **8 h**');
      expect(request.status, 'PUBLISHED');
      expect(request.templateId, 'tpl1');
      expect(request.startPlaceId, 'p1');
      expect(request.dateTime, start.dateTime);
      // Des groupes neufs : pas l'id du modèle, pas de parcours.
      expect(request.groups.map((GroupRequest g) => g.id), <String?>[
        null,
        null,
      ]);
      expect(request.groups.first.time, '08:00');
      expect(request.groups.first.averageSpeed, 30);
    });

    test('les lieux du modèle préremplissent la sortie', () {
      final RideForm start = RideForm.initial(
        team(),
        firstGroupName: 'Groupe 1',
        now: DateTime.utc(2026, 10, 14, 10),
      ).copyWith(startPlaceId: () => 'p0');
      final RideTemplateDto template = RideTemplateDto(
        team: const TeamPublicationDto(
          enableRoutes: true,
          accessible: true,
          id: 't1',
          slug: 'n-peloton',
          name: 'N-Peloton',
          visibility: 'PUBLIC',
        ),
        id: 'tpl1',
        slug: 'dimanche',
        name: 'Sortie du dimanche',
        markdown: '',
        visibility: 'PUBLIC',
        status: 'PUBLISHED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        groupCount: 0,
        groups: const <RideTemplateGroupDto>[],
        tags: const <TagDto>[],
        startPlace: const PlaceDetailDto(
          id: 'p1',
          name: 'Fonderies',
          startPlace: true,
          endPlace: false,
        ),
        endPlace: const PlaceDetailDto(
          id: 'p2',
          name: 'Gare',
          startPlace: false,
          endPlace: true,
        ),
      );

      final RideRequest request = start.applyTemplate(template).toRequest();

      expect(request.startPlaceId, 'p1');
      expect(request.endPlaceId, 'p2');
    });
  });

  group('toRequest et validation', () {
    RideForm valid() => RideForm.initial(
      team(),
      firstGroupName: 'Groupe 1',
      now: DateTime.utc(2026, 10, 14, 10),
    ).copyWith(name: 'Sortie du dimanche');

    test('écarte les groupes sans nom', () {
      final RideForm form = valid().copyWith(
        groups: const <RideGroupForm>[
          RideGroupForm(name: 'A'),
          RideGroupForm(name: '   '),
        ],
      );
      expect(form.toRequest().groups.map((GroupRequest g) => g.name), <String>[
        'A',
      ]);
    });

    test('publishAt ne part qu\'en brouillon', () {
      final RideForm form = valid().copyWith(
        publishAt: () => '2099-01-01T08:00:00',
      );
      expect(form.toRequest().publishAt, '2099-01-01T08:00:00');
      expect(
        form.copyWith(status: Status.published).toRequest().publishAt,
        isNull,
      );
    });

    test('tagIds vide part vide : « plus aucun tag »', () {
      expect(valid().toRequest().tagIds, isEmpty);
    });

    test('nom de 3 à 200 caractères', () {
      expect(valid().copyWith(name: 'ab').nameValid, isFalse);
      expect(valid().copyWith(name: 'abc').nameValid, isTrue);
      expect(valid().copyWith(name: 'x' * 201).nameValid, isFalse);
    });

    test('au moins un groupe nommé, vitesse et places positives', () {
      expect(
        valid().copyWith(groups: const <RideGroupForm>[]).groupsValid,
        isFalse,
      );
      expect(
        valid()
            .copyWith(
              groups: const <RideGroupForm>[
                RideGroupForm(name: 'A', averageSpeed: 0),
              ],
            )
            .groupsValid,
        isFalse,
      );
      expect(
        valid()
            .copyWith(
              groups: const <RideGroupForm>[
                RideGroupForm(name: 'A', maxParticipants: 0),
              ],
            )
            .groupsValid,
        isFalse,
      );
    });

    test('publication programmée à venir, dans le fuseau de la sortie', () {
      final DateTime now = DateTime.utc(2026, 10, 14, 10); // 12:00 à Paris
      final RideForm past = valid().copyWith(
        publishAt: () => '2026-10-14T11:30:00',
      );
      final RideForm future = valid().copyWith(
        publishAt: () => '2026-10-14T12:30:00',
      );
      expect(past.publishAtValid('Europe/Paris', now: now), isFalse);
      expect(future.publishAtValid('Europe/Paris', now: now), isTrue);
      // À Londres (UTC+1), 11:30 est encore à venir à 10:00 Z.
      expect(past.publishAtValid('Europe/London', now: now), isTrue);
      // Publiée : la date programmée n'est pas lue.
      expect(
        past
            .copyWith(status: Status.published)
            .publishAtValid('Europe/Paris', now: now),
        isTrue,
      );
    });

    test('au plus 10 tags', () {
      expect(
        valid()
            .copyWith(tagIds: List<String>.generate(11, (int i) => '$i'))
            .tagsValid,
        isFalse,
      );
    });
  });

  // La pratique d'un groupe (ledger `MOB-199`) : facultative, absente de la
  // requête quand elle est nulle — le PUT l'efface alors.
  group('pratique du groupe', () {
    test('practiceOf lit les trois valeurs, rien pour une absente ou une '
        'inconnue', () {
      expect(practiceOf('GRAVEL'), Practice.gravel);
      expect(practiceOf('ROAD'), Practice.road);
      expect(practiceOf('MTB'), Practice.mtb);
      expect(practiceOf(null), isNull);
      expect(practiceOf('BMX'), isNull);
    });

    test('une sortie relue la garde, et la renvoie telle quelle', () {
      final RideGroupForm g = RideGroupForm.fromDto(
        fixtureGroup(practice: 'GRAVEL'),
      );
      expect(g.practice, Practice.gravel);
      expect(g.toRequest().practice, 'GRAVEL');
    });

    test('retirée, elle part nulle', () {
      final RideGroupForm g = RideGroupForm.fromDto(
        fixtureGroup(practice: 'MTB'),
      ).copyWith(practice: () => null);
      expect(g.toRequest().practice, isNull);
    });

    test('un copyWith qui ne la nomme pas la garde', () {
      final RideGroupForm g = RideGroupForm.fromDto(
        fixtureGroup(practice: 'ROAD'),
      ).copyWith(name: 'Autre');
      expect(g.practice, Practice.road);
    });

    test('une sortie créée depuis un modèle reprend la pratique de chaque '
        'groupe', () {
      final RideForm start = RideForm.initial(
        team(),
        firstGroupName: 'Groupe 1',
        now: DateTime.utc(2026, 10, 14, 10),
      );
      const RideTemplateDto template = RideTemplateDto(
        team: TeamPublicationDto(
          enableRoutes: true,
          accessible: true,
          id: 't1',
          slug: 'n-peloton',
          name: 'N-Peloton',
          visibility: 'PUBLIC',
        ),
        id: 'tpl1',
        slug: 'dimanche',
        name: 'Sortie du dimanche',
        markdown: '',
        visibility: 'PUBLIC',
        status: 'PUBLISHED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        groupCount: 2,
        groups: <RideTemplateGroupDto>[
          RideTemplateGroupDto(
            routeUnavailable: false,
            leaderUnavailable: false,
            id: 'tg1',
            name: 'A',
            sortOrder: 0,
            practice: 'GRAVEL',
          ),
          RideTemplateGroupDto(
            routeUnavailable: false,
            leaderUnavailable: false,
            id: 'tg2',
            name: 'B',
            sortOrder: 1,
          ),
        ],
        tags: <TagDto>[],
      );

      final RideRequest request = start.applyTemplate(template).toRequest();

      expect(request.groups.map((GroupRequest g) => g.practice), <String?>[
        'GRAVEL',
        null,
      ]);
    });
  });

  group('départ proposé depuis un modèle (ledger `MOB-306`)', () {
    // Un mercredi.
    final DateTime now = DateTime.utc(2026, 10, 14, 10);
    RideTemplateDto template(List<String?> times) => fixtureTemplate(
      groups: <RideTemplateGroupDto>[
        for (int i = 0; i < times.length; i++)
          fixtureTemplateGroup(id: 'tg$i', sortOrder: i, time: times[i]),
      ],
    );
    PublicationDtoRide ride(String dateTime, {String templateId = 'tpl-1'}) {
      final RideDto r = fixtureRide(dateTime: dateTime);
      return PublicationDtoRide.fromJson(<String, dynamic>{
        ...jsonDecode(jsonEncode(r.toJson())) as Map<String, dynamic>,
        'templateId': templateId,
      });
    }

    String propose(
      RideTemplateDto t, [
      List<PublicationDtoRide> past = const <PublicationDtoRide>[],
    ]) => defaultDepartureFor(t, past, teamZone: 'Europe/Paris', now: now);

    test('le jour et l\'heure de la dernière sortie du modèle', () {
      expect(
        propose(template(<String?>['09:00']), <PublicationDtoRide>[
          // Samedi 3 octobre 14:00 à Paris.
          ride('2026-10-03T12:00:00Z'),
          ride('2026-09-01T06:00:00Z'),
          ride('2026-10-09T06:00:00Z', templateId: 'autre'),
        ]),
        '2026-10-17T14:00:00',
      );
    });

    test('sinon dimanche à l\'heure du groupe qui part le premier', () {
      expect(
        propose(template(<String?>['09:30', null, '08:45'])),
        '2026-10-18T08:45:00',
      );
    });

    test('sans aucune heure, dimanche 08:00', () {
      expect(propose(template(<String?>[null])), '2026-10-18T08:00:00');
    });
  });

  group('groupe parti avant la sortie (ledger `MOB-306`)', () {
    EarlyGroups? early(String rideTime, List<String?> times) =>
        RideForm.initial(team(), firstGroupName: 'G')
            .copyWith(
              dateTime: '2026-10-18T$rideTime:00',
              groups: <RideGroupForm>[
                for (final String? t in times)
                  RideGroupForm(name: 'G', time: t),
              ],
            )
            .earlyGroups;

    test('le plus tôt est proposé, les sans-heure suivent', () {
      final EarlyGroups e = early('09:00', <String?>['08:30', null, '08:00'])!;
      expect(e.early.map((g) => g.index), <int>[2, 0]);
      expect(e.following, <int>[1]);
      expect(e.proposedTime, '08:00');
    });

    test('à l\'heure ou après, rien', () {
      expect(early('09:00', <String?>['09:00', '10:00', null]), isNull);
    });

    test('au-delà de 12 h, le lendemain : rien à avancer', () {
      final EarlyGroups e = early('23:00', <String?>['00:30'])!;
      expect(e.early, isEmpty);
      expect(e.nextDay.map((g) => g.index), <int>[0]);
      expect(e.proposedTime, isNull);
    });

    test('un en avance et un le lendemain', () {
      final EarlyGroups e = early('23:00', <String?>['22:30', '00:30'])!;
      expect(e.proposedTime, '22:30');
      expect(e.nextDay.map((g) => g.index), <int>[1]);
    });
  });
}
