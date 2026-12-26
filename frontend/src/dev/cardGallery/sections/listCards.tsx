import { AdCard, RouteCard, TeamCard } from '@/components/card'
import { RouteRow } from '@/components/route/RouteRow'
import { RouteUsages } from '@/components/route/RouteUsages'
import { PendingInvitationsBanner } from '@/components/team/PendingInvitationsBanner'
import { TeamMemberList } from '@/components/team/TeamMemberList'
import { ParticipantsSection } from '@/components/publication/ParticipantsSection'
import type { GallerySection } from '../galleryLayout'
import {
  AD_DRAFT,
  AD_RENTAL,
  AD_SALE,
  AD_WANTED,
  CAMILLE,
  GRAVEL_TEAM,
  LEA,
  NOE,
  PEOPLE,
  RIDE_SLUG,
  ROUTE_SLUG,
  VCM_SLUG,
  VCM_TEAM,
  media,
  member,
  route,
} from '../fixtures'
import { PHOTO_URL } from '../images'

export const routesSection: GallerySection = {
  id: 'parcours',
  title: 'Parcours — RouteCard, RouteRow, RouteUsages',
  entries: [
    {
      id: 'parcours',
      label: 'vignette, tags',
      layout: 'grid',
      render: () => <RouteCard route={route()} showTeam={false} />,
    },
    {
      id: 'parcours-sans-vignette',
      label: 'pas encore de vignette',
      layout: 'grid',
      render: () => (
        <RouteCard route={route({ thumbnailUrl: undefined, media: media() })} showTeam={false} />
      ),
    },
    {
      id: 'parcours-supprime',
      label: 'supprimé (vue d’un administrateur)',
      layout: 'grid',
      render: () => <RouteCard route={route({ deleted: true })} showTeam={false} />,
    },
    {
      id: 'parcours-ligne',
      label: 'densité compacte : la ligne de la liste (vue « Lignes »)',
      layout: 'full',
      render: () => <RouteRow route={route()} />,
    },
    {
      id: 'usages',
      label: '« Utilisé dans » : une sortie, un voyage (via une étape)',
      layout: 'full',
      render: () => <RouteUsages teamSlug={VCM_SLUG} routeSlug={ROUTE_SLUG} />,
    },
  ],
}

export const adsSection: GallerySection = {
  id: 'annonces',
  title: 'Annonces — AdCard',
  entries: [
    {
      id: 'annonce-vente',
      label: 'vente, 1 200 €, Brest',
      layout: 'grid',
      render: () => <AdCard ad={AD_SALE} />,
    },
    {
      id: 'annonce-location',
      label: 'location, 15 € par jour',
      layout: 'grid',
      render: () => <AdCard ad={AD_RENTAL} />,
    },
    {
      id: 'annonce-recherche',
      label: 'recherche, prix à négocier',
      layout: 'grid',
      render: () => <AdCard ad={AD_WANTED} />,
    },
    {
      id: 'annonce-brouillon',
      label: 'la vente, en brouillon',
      layout: 'grid',
      render: () => <AdCard ad={AD_DRAFT} />,
    },
  ],
}

export const teamsSection: GallerySection = {
  id: 'equipes',
  title: 'Équipes et personnes — TeamCard, invitations, TeamMemberList, ParticipantsSection',
  entries: [
    {
      id: 'equipe',
      label: 'Vélo Club des Monts, Camille membre',
      layout: 'grid',
      render: () => <TeamCard team={VCM_TEAM} showRole />,
    },
    {
      id: 'equipe-admin',
      label: 'Vélo Club des Monts, Camille administratrice',
      layout: 'grid',
      render: () => <TeamCard team={{ ...VCM_TEAM, role: 'ADMIN' }} showRole />,
    },
    {
      id: 'equipe-decouverte',
      label:
        'Gravel Bretagne, ouverte à l’adhésion, vue d’une personne non membre : « Rejoindre l’équipe »',
      layout: 'grid',
      render: () => <TeamCard team={{ ...GRAVEL_TEAM, role: undefined }} showRole />,
    },
    {
      id: 'equipe-decouverte-membre',
      label: 'Gravel Bretagne, Camille organisatrice : son rôle, aucun bouton',
      layout: 'grid',
      render: () => <TeamCard team={GRAVEL_TEAM} showRole />,
    },
    {
      id: 'equipe-sur-invitation',
      label: 'Gravel Bretagne privée, personne non membre : « Sur invitation »',
      layout: 'grid',
      render: () => (
        <TeamCard
          team={{ ...GRAVEL_TEAM, role: undefined, visibility: 'TEAM', joinable: false }}
          showRole
        />
      ),
    },
    {
      id: 'equipe-sur-demande',
      label: 'Gravel Bretagne sur demande, personne non membre : « Demander à rejoindre »',
      layout: 'grid',
      render: () => (
        <TeamCard team={{ ...GRAVEL_TEAM, role: undefined, joinable: false }} showRole />
      ),
    },
    {
      id: 'equipe-photo',
      label: 'Gravel Bretagne avec sa photo en bandeau',
      layout: 'grid',
      render: () => (
        <TeamCard
          team={{
            ...GRAVEL_TEAM,
            role: undefined,
            about: media({
              images: [
                {
                  id: 'as-gravel-photo',
                  fileName: 'photo.png',
                  contentType: 'image/svg+xml',
                  url: PHOTO_URL,
                  imageUrl: PHOTO_URL,
                },
              ],
            }),
          }}
          showRole
        />
      ),
    },
    {
      id: 'invitations',
      label: 'une invitation en attente (bandeau de la liste des équipes)',
      layout: 'full',
      render: () => <PendingInvitationsBanner />,
    },
    {
      id: 'membre',
      label: 'annuaire vu d’un membre : Noé Perrin, membre',
      layout: 'full',
      render: () => (
        <TeamMemberList
          members={[member(NOE, 'MEMBER', '2024-03-03T10:00:00Z')]}
          currentUserRole={null}
          currentUserId={CAMILLE.id}
        />
      ),
    },
    {
      id: 'membre-admin',
      label: 'annuaire vu d’un membre : Léa Martin, administratrice',
      layout: 'full',
      render: () => (
        <TeamMemberList
          members={[member(LEA, 'ADMIN', '2021-03-01T10:00:00Z')]}
          currentUserRole={null}
          currentUserId={CAMILLE.id}
        />
      ),
    },
    {
      id: 'inscrits',
      label: `${PEOPLE.length} personnes du groupe A, Léa Martin capitaine`,
      layout: 'side',
      render: () => (
        <ParticipantsSection
          source={{
            kind: 'ride',
            teamSlug: VCM_SLUG,
            rideSlug: RIDE_SLUG,
            groupId: 'g-a',
            teamName: VCM_TEAM.name,
          }}
          count={PEOPLE.length}
          leaderId={LEA.id}
          titleId="gallery-participants"
        />
      ),
    },
  ],
}
