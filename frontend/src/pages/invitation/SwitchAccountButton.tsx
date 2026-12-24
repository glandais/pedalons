import { useTranslation } from 'react-i18next'
import { Button } from '@mantine/core'

/** « Se déconnecter et utiliser un autre compte »: on two lines where the card is too narrow (390 px). */
export function SwitchAccountButton({
  variant,
  onClick,
}: {
  variant?: 'subtle'
  onClick: () => void
}) {
  const { t } = useTranslation()
  return (
    <Button
      variant={variant}
      onClick={onClick}
      fullWidth
      h="auto"
      mih="var(--button-height)"
      py={6}
      styles={{ label: { whiteSpace: 'normal', textAlign: 'center', lineHeight: 1.3 } }}
    >
      {t('invitations.accept.switchAccount')}
    </Button>
  )
}
