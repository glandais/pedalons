package fr.pedalons.domain.team;

import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.common.NotNullableDbValue;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.hibernate.annotations.Formula;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import org.hibernate.annotations.SQLRestriction;
import org.jspecify.annotations.Nullable;

@Setter
@Getter
@Entity
@Table(
    name = "teams",
    indexes = {@Index(columnList = "slug, deleted"), @Index(columnList = "domain_id, deleted")},
    uniqueConstraints = {
      @UniqueConstraint(
          name = "uk_teams_domain_slug",
          columnNames = {"domain_id", "slug"})
    })
@NoArgsConstructor
public class Team extends BaseEntity {

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "domain_id", nullable = false)
  private Domain domain;

  @Column(name = "name", nullable = false, length = 250)
  private String name;

  /** Optional default start place, prefilled on a new ride (V99). */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "default_start_place_id")
  // As in V99: the tests' schema is Hibernate's, not Flyway's.
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @Nullable
  private Place defaultStartPlace;

  /** Optional default end place, prefilled on a new ride (V99). */
  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "default_end_place_id")
  // As in V99: the tests' schema is Hibernate's, not Flyway's.
  @OnDelete(action = OnDeleteAction.SET_NULL)
  @Nullable
  private Place defaultEndPlace;

  @Column(name = "slug", nullable = false, length = 250)
  private String slug;

  @Enumerated(EnumType.STRING)
  @Column(name = "visibility", nullable = false, length = 20)
  private Visibility visibility = Visibility.TEAM;

  /**
   * LAZY on purpose: only {@code TeamDetailDto} renders the about page, but a Team is loaded by
   * every publication and route list row for its name and slug. EAGER made all of those pay for a
   * TeamPage — with its markdown and assets — that they never look at.
   */
  @ManyToOne(fetch = FetchType.LAZY, cascade = CascadeType.ALL)
  @JoinColumn(name = "description_id")
  @NotNullableDbValue
  private TeamPage aboutPage;

  /**
   * Id of the logo on the about page, read in the same SELECT as the team itself.
   *
   * <p>Every publication list row carries its team ({@code TeamPublicationDto}) and, since API
   * 5.8.0, the team's logo. Walking {@link #aboutPage} and its assets for that would undo why the
   * about page is LAZY; a lookup map would have to be threaded through a dozen DTO factories. A
   * formula costs no statement and no entity: it rides along whenever a Team is loaded, batched or
   * not (docs/LEDGER_*.md API-2). {@code min} rather than a {@code limit}: a team holds at most one
   * logo, and an aggregate keeps the subquery scalar.
   *
   * <p>Read-only and computed at load: an entity loaded before its logo changed keeps the old value
   * for the rest of that request.
   */
  @Formula(
      "(select min(a.id) from assets a where a.team_entity_id = description_id"
          + " and a.type = 'LOGO')")
  @Setter(AccessLevel.NONE)
  @Nullable
  private Long logoAssetId;

  /**
   * File id of the logo, the cache-buster of its image URL ({@code ?v=}); same row as {@link
   * #logoAssetId}. docs/LEDGER_*.md API-128.
   */
  @Formula(
      "(select a.file_id from assets a where a.id = (select min(l.id) from assets l"
          + " where l.team_entity_id = description_id and l.type = 'LOGO'))")
  @Setter(AccessLevel.NONE)
  @Nullable
  private Long logoFileId;

  /**
   * Visibility of the about page, which is what an image URL of one of its assets encodes (see
   * {@code AssetService.getImageUrl}). Loaded with {@link #logoAssetId}, for the same reason.
   */
  @Formula("(select te.visibility from team_entities te where te.id = description_id)")
  @Setter(AccessLevel.NONE)
  @Nullable
  private String aboutPageVisibility;

  @OneToMany(mappedBy = "team")
  @SQLRestriction("is_about_page = false AND deleted = false")
  @OrderBy("pageOrder ASC")
  private List<TeamPage> additionalPages = new ArrayList<>();

  @OneToMany(mappedBy = "team", cascade = CascadeType.ALL, orphanRemoval = true)
  private Set<UserTeam> members = new HashSet<>();

  @Column(name = "enable_trips", nullable = false)
  private boolean enableTrips = true;

  @Column(name = "enable_ads", nullable = false)
  private boolean enableAds = true;

  @Column(name = "enable_posts", nullable = false)
  private boolean enablePosts = true;

  @Column(name = "enable_rides", nullable = false)
  private boolean enableRides = true;

  @Column(name = "enable_routes", nullable = false)
  private boolean enableRoutes = true;

  /**
   * Whether the member directory is open beyond the team's administrators. Off by default, and the
   * only {@code enable*} flag that is: switching it on discloses the whole roster to every member,
   * so it has to be an explicit act rather than something a migration does on a team's behalf.
   *
   * <p>Organisers see the directory whatever its value — they need a member list to designate a ride
   * group's leader. What the flag withholds from them is {@code role} and {@code joinedAt}.
   */
  @Column(name = "enable_member_directory", nullable = false)
  private boolean enableMemberDirectory = false;

  /**
   * Whether ride groups (and template groups) carry a maximum size. Off: the size is hidden from
   * every DTO, ignored on write (the stored value is kept, so switching back on restores it) and
   * never enforced. On for every existing team. docs/LEDGER_*.md API-237.
   */
  @Column(name = "enable_group_capacity", nullable = false)
  private boolean enableGroupCapacity = true;

  /**
   * Whether a ride group may have a capitaine ({@code RideGroup.leader}). Off: hidden, ignored on
   * write (kept) and the capitaine is not notified of joins. On for every existing team. docs/LEDGER_*.md
   * API-237.
   */
  @Column(name = "enable_group_leader", nullable = false)
  private boolean enableGroupLeader = true;

  /**
   * Whether captains and organizers say, after a ride, who came and how it went. Off: the texts
   * already written are hidden but kept. On for every existing team. docs/LEDGER_*.md API-347.
   */
  @Column(name = "enable_ride_stories", nullable = false)
  private boolean enableRideStories = true;

  /**
   * Since when the team's rides have discussions instead of comments; null: they have comments.
   * Written by {@code MessagingActivation} alone, which moves the texts from one to the other:
   * setting it by hand would hide them (docs/LEDGER_*.md MSG-2).
   */
  @Column(name = "messaging_enabled_at")
  private @Nullable Instant messagingEnabledAt;

  /**
   * Whether capitaines and organizers tick who is there when a group leaves. Off: nothing shows, the
   * ticks already made are hidden but still erased in time. Off for every team until its
   * administrators turn it on. docs/LEDGER_*.md API-348.
   */
  @Column(name = "enable_roll_call", nullable = false)
  private boolean enableRollCall = false;

  /**
   * Whether a new post is signed by the team rather than by its author — the value the editor's
   * « Au nom de l'équipe » box starts from; each post then keeps its own {@link
   * fr.pedalons.domain.post.Post#isSignedAsTeam()}. On by default: posts were never signed before,
   * and a team starts showing names by choosing to. docs/LEDGER_*.md API-6.
   */
  @Column(name = "posts_as_team_by_default", nullable = false)
  private boolean postsAsTeamByDefault = true;

  @Column(name = "geometry", columnDefinition = "geometry(Point,4326)")
  @Nullable
  private Point<G2D> geometry;

  /**
   * Whether anyone of the domain may join the team freely. Set by the team's admins (and the
   * platform admin) through the team form; only means something for a {@code PUBLIC} or {@code
   * PUBLIC_UNLISTED} team (docs/LEDGER_*.md API-228).
   */
  @Column(name = "joinable", nullable = false)
  private boolean joinable = false;

  /**
   * The team's plan, platform-admin only (docs/LEDGER_*.md BILL-10). A new team is born {@code
   * FREE}; every team that existed before V89, and every team imported from biketeam, is {@code
   * UNLOCKED}. Only {@code PlanLimits} turns it into numbers.
   */
  @Enumerated(EnumType.STRING)
  @Column(name = "tier", nullable = false, length = 20)
  private TeamTier tier = TeamTier.FREE;

  /** Why the platform admin set the tier (« club pilote », « offert par … »), for them only. */
  @Column(name = "tier_note", length = 500)
  @Nullable
  private String tierNote;

  @Column(name = "deleted", nullable = false)
  private boolean deleted = false;

  /**
   * The team's IANA zone: the one its rides, trips and posts fall back on when no start place or
   * route locates them, and the zone of everything else it publishes (docs/LEDGER_*.md API-60).
   * Validated by {@code ZoneId.of} on the way in. The initializer matters: it runs before the
   * constructor builds the about page, which copies it.
   */
  @Column(name = "timezone", nullable = false, length = 64)
  private String timezone = DEFAULT_TIMEZONE;

  /** Every team that existed before docs/LEDGER_*.md API-60 is French. */
  public static final String DEFAULT_TIMEZONE = "Europe/Paris";

  public Team(Domain domain, User creator, String name, String slug, Visibility visibility) {
    super(creator);
    this.domain = domain;
    this.name = name;
    this.slug = slug;
    this.visibility = visibility;
    this.aboutPage = TeamPage.createAboutPage(creator, this, visibility);
  }

  public boolean isMessagingEnabled() {
    return messagingEnabledAt != null;
  }
}
