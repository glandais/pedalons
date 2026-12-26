import { useTranslation } from 'react-i18next'
import { Checkbox } from '@mantine/core'
import type { UseFormReturnType } from '@mantine/form'
import type { TeamRequest } from '@/api/dto'

interface TeamFeatureFieldsProps {
  form: UseFormReturnType<TeamRequest>
  disabled: boolean
}

export function TeamFeatureFields({ form, disabled }: TeamFeatureFieldsProps) {
  const { t } = useTranslation()
  return (
    <>
      <Checkbox
        disabled={disabled}
        label={t('teams.create.form.enableRoutes.label')}
        description={t('teams.create.form.enableRoutes.hint')}
        {...form.getInputProps('enableRoutes', { type: 'checkbox' })}
        onChange={(e) => {
          form.getInputProps('enableRoutes', { type: 'checkbox' }).onChange(e)
          if (!e.currentTarget.checked) {
            form.setFieldValue('enableRides', false)
            form.setFieldValue('enableTrips', false)
          }
        }}
      />

      <Checkbox
        label={t('teams.create.form.enableRides.label')}
        description={t('teams.create.form.enableRides.hint')}
        {...form.getInputProps('enableRides', { type: 'checkbox' })}
        disabled={disabled || !form.values.enableRoutes}
      />

      <Checkbox
        label={t('teams.create.form.enableTrips.label')}
        description={t('teams.create.form.enableTrips.hint')}
        {...form.getInputProps('enableTrips', { type: 'checkbox' })}
        disabled={disabled || !form.values.enableRoutes}
      />

      <Checkbox
        disabled={disabled}
        label={t('teams.create.form.enablePosts.label')}
        description={t('teams.create.form.enablePosts.hint')}
        {...form.getInputProps('enablePosts', { type: 'checkbox' })}
      />

      <Checkbox
        disabled={disabled}
        label={t('teams.create.form.enableAds.label')}
        description={t('teams.create.form.enableAds.hint')}
        {...form.getInputProps('enableAds', { type: 'checkbox' })}
      />

      {/* Off by default, unlike every other enable_* flag: turning it on shows the whole roster
          to every member, so it is an act the team takes rather than one a migration takes for
          it. Organisers see the directory either way — they need it to pick a group leader. */}
      <Checkbox
        disabled={disabled}
        label={t('teams.create.form.enableMemberDirectory.label')}
        description={t('teams.create.form.enableMemberDirectory.hint')}
        {...form.getInputProps('enableMemberDirectory', { type: 'checkbox' })}
      />

      {/* Group sizes and capitaines: on by default (and for every existing team); off hides and
          ignores them everywhere, the stored values are kept (docs/LEDGER_*.md API-237). */}
      <Checkbox
        label={t('teams.create.form.enableGroupCapacity.label')}
        description={t('teams.create.form.enableGroupCapacity.hint')}
        {...form.getInputProps('enableGroupCapacity', { type: 'checkbox' })}
        disabled={disabled || !form.values.enableRides}
        data-testid="team-enable-group-capacity"
      />

      <Checkbox
        label={t('teams.create.form.enableGroupLeader.label')}
        description={t('teams.create.form.enableGroupLeader.hint')}
        {...form.getInputProps('enableGroupLeader', { type: 'checkbox' })}
        disabled={disabled || !form.values.enableRides}
        data-testid="team-enable-group-leader"
      />

      {/* Who was there when the group left; off by default, as it is personal data (docs/LEDGER_*.md
          API-348). */}
      <Checkbox
        label={t('teams.create.form.enableRollCall.label')}
        description={t('teams.create.form.enableRollCall.hint')}
        {...form.getInputProps('enableRollCall', { type: 'checkbox' })}
        disabled={disabled || !form.values.enableRides}
        data-testid="team-enable-roll-call"
      />

      {/* What captains and organizers write once a group has left; off hides the texts, which are
          kept (docs/LEDGER_*.md API-347). */}
      <Checkbox
        label={t('teams.create.form.enableRideStories.label')}
        description={t('teams.create.form.enableRideStories.hint')}
        {...form.getInputProps('enableRideStories', { type: 'checkbox' })}
        disabled={disabled || !form.values.enableRides}
        data-testid="team-enable-ride-stories"
      />

      {/* Where a new post's « on behalf of the team » box starts; each post keeps its own value
          (docs/LEDGER_*.md API-6). On unless the team chooses to show its authors. */}
      <Checkbox
        label={t('teams.create.form.postsAsTeamByDefault.label')}
        description={t('teams.create.form.postsAsTeamByDefault.hint')}
        {...form.getInputProps('postsAsTeamByDefault', { type: 'checkbox' })}
        disabled={disabled || !form.values.enablePosts}
      />
    </>
  )
}
