import { useTranslation } from 'react-i18next'
import { Box, Text } from '@mantine/core'
import type { RideStoryDto } from '@/api/dto'

/** The two texts as they are saved: plain text, never markup. */
export function SavedStory({ story }: { story: RideStoryDto }) {
  const { t } = useTranslation()
  return (
    <>
      {story.turnout && (
        <Box>
          <Text size="xs" c="dimmed" fw={500}>
            {t('rides.story.turnout')}
          </Text>
          <Text style={{ overflowWrap: 'anywhere' }}>{story.turnout}</Text>
        </Box>
      )}
      {story.text && (
        <Text style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{story.text}</Text>
      )}
    </>
  )
}
